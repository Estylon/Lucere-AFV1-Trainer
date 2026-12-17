"""Real audio -> the latent Flash's DiT paints (25 frames per second, 128 channels). Only DiT training needs it, and
the 'lm' tokenizer, which reads it.

Flash's own audio encoder was not released. The community encoders below are trained to give, for a recording, the
latent Flash's decoder would turn back into that recording (paths.ENCODERS says what each is). Their code is
downloaded with their weights at a pinned revision and loaded from that folder by path.
"""
import hashlib, importlib.util, os, sys
from pathlib import Path

import numpy as np

from .paths import DEFAULT_ENCODER, ENCODERS, LATENT_CACHE
from .tokens import load_audio


def _package(name, init):
    """Import a downloaded package (a folder with __init__.py) from its path, under a name of our own."""
    if name in sys.modules:
        return sys.modules[name]
    spec = importlib.util.spec_from_file_location(name, init, submodule_search_locations=[str(Path(init).parent)])
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


def ms2_package():
    spec = ENCODERS['ms2']
    return _package('lucere_ms2_latent_encoder', spec['folder'] / spec['code'])


class Encoder:
    """One encoder, loaded: encode(wave) gives the latent of a whole song as a numpy array [frames, 128]."""

    def __init__(self, kind, device='cuda', model_dir=None):
        import torch
        self.kind, self.device = kind, torch.device(device)
        spec = ENCODERS[kind]
        if kind == 'ms2':
            if not model_dir or not (Path(model_dir) / 'decoder' / 'weights.safetensors').is_file():
                raise RuntimeError('The MS2 encoder needs the decoder folder of the Flash model')
            self.net = ms2_package().load(str(spec['folder'] / spec['weights']), str(Path(model_dir) / 'decoder'), device)
        else:
            file = spec['folder'] / spec['code']
            module_spec = importlib.util.spec_from_file_location('lucere_ace_spec_encoder', file)
            module = importlib.util.module_from_spec(module_spec)
            sys.modules[module_spec.name] = module
            module_spec.loader.exec_module(module)
            self.net = module.AceSpecEncoderV2.from_pretrained(str(spec['folder'] / spec['weights']), device=device)

    def encode(self, wave):
        """wave: [channels, samples] float32 at 48 kHz, on the CPU."""
        wave = wave[:2] if wave.shape[0] >= 2 else wave.repeat(2, 1)          # both encoders read stereo
        if self.kind == 'ms2':
            return self.net.encode(wave.to(self.device)).float().cpu().numpy()
        return self.net.encode_track(wave, spec_decoder=None, device=self.device).numpy()

    def close(self):
        """Give the card back: the encoder (and MS2's decoder) leave it."""
        net = self.__dict__.pop('net', None)
        if net is not None and self.kind == 'ms2':
            net.set_decoder(None)
        del net


def load_encoder(device='cuda', kind=DEFAULT_ENCODER, model_dir=None):
    """model_dir: the Flash model folder, for the encoder that runs part of its decoder (MS2)."""
    return Encoder(kind, device, model_dir)


def _cache_file(path, kind=DEFAULT_ENCODER):
    p = Path(path); st = p.stat()
    key = f"{p.resolve()}|{st.st_size}|{int(st.st_mtime)}|{ENCODERS[kind]['revision']}"
    if kind != DEFAULT_ENCODER:            # the first encoder keeps the names it had before there was a choice
        key += f'|{kind}'
    return LATENT_CACHE / (hashlib.sha1(key.encode('utf-8')).hexdigest() + '.npy')


def cached(path, kind=DEFAULT_ENCODER):
    f = _cache_file(path, kind)
    return f if f.is_file() else None


def song_latent(encoder, path):
    """The latent of a whole song, [frames, 128], float16 on disk. Cached per file and per encoder."""
    f = _cache_file(path, encoder.kind)
    if f.is_file():
        return np.load(f)
    z = encoder.encode(load_audio(path))
    if not np.isfinite(z).all():
        raise ValueError('the encoder returned values that are not numbers')
    LATENT_CACHE.mkdir(parents=True, exist_ok=True)
    part = f.with_name(f'{f.stem}.{os.getpid()}.part.npy')       # whole before it has its name: another training may be reading
    np.save(part, z.astype(np.float16))
    os.replace(part, f)
    return z.astype(np.float16)


def aligned(z, codes, head):
    """The stretch of a song's latent that goes with its tokens.

    tokens.song_tokens drops a long silence at the start (all but 5 frames of it, when it is over 50 frames) and
    cuts the end; the same frames are taken here, so that frame i of the latent is the sound of token i.
    """
    start = head - 5 if head > 50 else 0
    return z[start:start + len(codes)]
