"""Real audio -> the music tokens Flash's language model writes (25 per second, 32,768 values)."""
import hashlib, sys
from pathlib import Path

import numpy as np

from .paths import CODE_DIR, TOKEN_CACHE, TOKENIZERS, tokenizer_weights

FRAME = 1920      # samples per token at 48 kHz


def load_audio(path):
    """[channels, samples] float32 at 48 kHz."""
    import soundfile as sf
    import torch
    import torchaudio
    data, rate = sf.read(str(path), dtype='float32', always_2d=True)
    wave = torch.from_numpy(data.T.copy())
    if rate != 48000:
        wave = torchaudio.functional.resample(wave, rate, 48000)
    return wave


def load_tokenizer(kind, device='cuda'):
    if str(CODE_DIR) not in sys.path:
        sys.path.insert(0, str(CODE_DIR))
    from wannabe_tokenizer.quantizer import WannabeTokenizer
    return WannabeTokenizer(tokenizer_weights(kind), device=device)


def _cache_file(path, kind):
    """One cache entry per song and per tokenizer: the two write different tokens for the same audio."""
    p = Path(path); st = p.stat(); spec = TOKENIZERS[kind]
    key = f"{p.resolve()}|{st.st_size}|{int(st.st_mtime)}|{spec['revision']}|band|shift{spec['shift']}"
    return TOKEN_CACHE / (hashlib.sha1(key.encode('utf-8')).hexdigest() + '.npz')


def cached(path, kind):
    f = _cache_file(path, kind)
    return f if f.is_file() else None


def song_tokens(tokenizer, path, kind):
    """Tokens of one song on Flash's clock, with long silences at the ends removed. Cached per file."""
    import torch
    f = _cache_file(path, kind)
    shift = TOKENIZERS[kind]['shift']
    if f.is_file():
        with np.load(f) as d:
            return d['codes'], int(d['head']), int(d['tail'])
    wave = load_audio(path)
    raw = tokenizer.tokenize(wave, level='band')
    codes = np.concatenate([raw[shift:], raw[-1:].repeat(shift)]) if shift else raw
    mono = wave.mean(0)
    n = min(len(mono) // FRAME, len(codes))
    codes = codes[:n]
    level = 10 * torch.log10(mono[:n * FRAME].view(n, FRAME).pow(2).mean(1) + 1e-12).numpy()
    loud = np.nonzero(level > -55)[0]
    head, tail = (int(loud[0]), int(n - 1 - loud[-1])) if len(loud) else (0, 0)
    # a model trained on long silent endings learns not to stop
    if tail > 12:
        codes = codes[:len(codes) - (tail - 12)]
    if head > 50:
        codes = codes[head - 5:]
    TOKEN_CACHE.mkdir(parents=True, exist_ok=True)
    np.savez(f, codes=codes.astype(np.int32), head=head, tail=tail)
    return codes.astype(np.int32), head, tail
