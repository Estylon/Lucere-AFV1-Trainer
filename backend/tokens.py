"""Real audio -> the music tokens Flash's language model writes (25 per second, 32,768 values)."""
import hashlib, sys
from pathlib import Path

import numpy as np

from .paths import TOKEN_CACHE, TOKENIZER_DIR, TOKENIZER_REVISION, TOKENIZER_WEIGHTS

FRAME = 1920      # samples per token at 48 kHz
SHIFT = 1         # Flash's token clock runs one frame ahead of this tokenizer's output: flash[i] == tokenizer[i + 1]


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


def load_tokenizer(device='cuda'):
    if str(TOKENIZER_DIR) not in sys.path:
        sys.path.insert(0, str(TOKENIZER_DIR))
    from wannabe_tokenizer.quantizer import WannabeTokenizer
    return WannabeTokenizer(TOKENIZER_WEIGHTS, device=device)


def _cache_file(path):
    p = Path(path); st = p.stat()
    key = f'{p.resolve()}|{st.st_size}|{int(st.st_mtime)}|{TOKENIZER_REVISION}|band|shift{SHIFT}'
    return TOKEN_CACHE / (hashlib.sha1(key.encode('utf-8')).hexdigest() + '.npz')


def cached(path):
    f = _cache_file(path)
    return f if f.is_file() else None


def song_tokens(tokenizer, path):
    """Tokens of one song on Flash's clock, with long silences at the ends removed. Cached per file."""
    import torch
    f = _cache_file(path)
    if f.is_file():
        with np.load(f) as d:
            return d['codes'], int(d['head']), int(d['tail'])
    wave = load_audio(path)
    raw = tokenizer.tokenize(wave, level='band')
    codes = np.concatenate([raw[SHIFT:], raw[-1:].repeat(SHIFT)]) if SHIFT else raw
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
