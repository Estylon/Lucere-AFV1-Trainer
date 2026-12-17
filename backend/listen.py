"""The listening check: how a stretch of a song sounds once an encoder has turned it into a latent and Flash's
decoder has turned that latent back into sound. That sound is what a LoRA on the DiT learns to make, so this is how
to hear, before training, what each encoder keeps of a song and what it loses.

Every installed encoder is heard, each also through Hissyfilter when that is installed (paths.py says what they
are). The decoder is Flash's own, from the model folder, run by the code that comes with the MS2 encoder: the check
needs that one installed. The files are written in data/listen, replaced at every check, all with the same gain, so
that none clips and none sounds louder than it is.

  start(path, start, ..)      run the check on a free card, in the background
  python -m backend.listen    the worker: the request on standard input, one JSON line of progress at a time out
"""
import json, os, re, subprocess, sys, threading, time
from pathlib import Path

from . import captioner, paths

NO_WINDOW = getattr(subprocess, 'CREATE_NO_WINDOW', 0)
DETACHED = {} if os.name == 'nt' else dict(start_new_session=True)
FOLDER = paths.DATA / 'listen'
SECONDS = 20                # the stretch that is heard
MARGIN = 2.0                # seconds of song given to the encoders on each side of it, and then cut off
PEAK = 0.89                 # the loudest of the versions peaks here (-1 dB); the others get the same gain
NEEDED_GB = 3.5             # free graphics memory to start with: the encoders one at a time, then the decoder
FILE = re.compile(r'[a-z0-9-]+\.wav')


def ready():
    """The check can run: the MS2 encoder is there (its package holds the decoder's code)."""
    return paths.encoder_ready('ms2')


# ---------------------------------------------------------------- the job (in the program)
_job = dict(state='idle')
_lock = threading.Lock()
_worker = None


def busy():
    return _job['state'] == 'running'


def job():
    return dict(_job, files=list(_job.get('files', [])))


def file(name):
    """The path of one file of the last check, or None."""
    if not FILE.fullmatch(name) or name not in [f['file'] for f in _job.get('files', [])]:
        return None
    path = FOLDER / name
    return path if path.is_file() else None


def start(path, start_s, model_dir, free_gb=None, card=None, env=None):
    if not ready():
        raise ValueError('The listening check needs the MS2 encoder: download it in Setup')
    if not Path(path).is_file():
        raise ValueError('This song file is not there')
    if not (Path(model_dir) / 'decoder' / 'weights.safetensors').is_file():
        raise ValueError('The listening check needs the decoder folder of the Flash model')
    with _lock:
        if busy():
            raise ValueError('A listening check is already running')
        if free_gb is not None and free_gb < NEEDED_GB:
            raise ValueError(f'Not enough free graphics memory for the listening check: {NEEDED_GB} GB are needed, '
                             f'{round(free_gb, 1)} GB are free. Close the programs that are using the graphics card')
        _job.clear()
        _job.update(state='running', song=Path(path).name, path=str(path), start=None, seconds=SECONDS, files=[], step='loading',
                    error=None, gpu=card, stamp=int(time.time()))
        request = dict(path=str(path), start=start_s, model_dir=str(model_dir))
        threading.Thread(target=_follow, args=(request, env or {}), name='listen', daemon=True).start()


def _follow(request, extra):
    global _worker
    paths.DATA.mkdir(parents=True, exist_ok=True)
    finished = False
    try:
        with open(paths.DATA / 'listen.log', 'w', encoding='utf-8', errors='replace') as log:
            env = dict(os.environ, PYTHONUTF8='1', PYTHONIOENCODING='utf-8', HF_HUB_OFFLINE='1', **extra)
            _worker = subprocess.Popen([sys.executable, '-u', '-m', 'backend.listen'], cwd=str(paths.ROOT), env=env, text=True,
                                       encoding='utf-8', stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=log,
                                       creationflags=NO_WINDOW, **DETACHED)
            if os.name == 'nt':
                captioner._tie_to_me(_worker)
            _worker.stdin.write(json.dumps(request) + '\n')
            _worker.stdin.flush()
            if os.name == 'nt':
                _worker.stdin.close()
            for line in _worker.stdout:
                try:
                    said = json.loads(line)
                except ValueError:
                    continue
                kind = said.get('t')
                if kind == 'step':
                    _job.update(step=said['what'], start=said.get('start', _job['start']))
                elif kind == 'files':
                    _job['files'] = said['files']
                elif kind == 'error':
                    _job['error'] = said['error']
                elif kind == 'end':
                    finished = True
            _worker.wait()
            if not finished and not _job['error']:
                _job['error'] = 'The listening check stopped while working: see listen.log in the data folder'
    except Exception as error:
        _job['error'] = str(error)[:300]
    _job.update(state='error' if _job['error'] else 'done', step='')


# ---------------------------------------------------------------- the worker (a process of its own: it loads torch)
def say(**what):
    print(json.dumps(what), flush=True)


def work():
    import gc
    import numpy as np
    import soundfile as sf
    import torch
    from . import latents, tokens

    request = json.loads(sys.stdin.readline())
    try:
        device = 'cuda' if torch.cuda.is_available() else 'cpu'      # the program starts it on a card; the CPU is for trying it out
        wave = tokens.load_audio(request['path'])
        wave = wave[:2] if wave.shape[0] >= 2 else wave.repeat(2, 1)
        rate, frame = 48000, tokens.FRAME
        total = wave.shape[1] / rate
        if total < SECONDS + 1:
            raise ValueError(f'The song is too short for the check: at least {SECONDS + 1} seconds are needed')
        begin = request.get('start')
        begin = total / 3 if begin in (None, '') else float(begin)
        begin = max(0.0, min(begin, total - SECONDS))
        # the stretch, with some song on each side for the encoders, cut on the latent's frames counted from the
        # start of the song: a song made by Flash sits on that grid, and the decoder rebuilds the high frequencies
        # well only on it
        lead = int(min(MARGIN, begin) * rate) // frame * frame
        first = int(begin * rate) // frame * frame - lead
        frames = (lead + SECONDS * rate) // frame + int(MARGIN * rate) // frame
        clip = wave[:, first:first + frames * frame]
        if clip.shape[1] % frame:
            clip = clip[:, :clip.shape[1] // frame * frame]
        keep = slice(lead, lead + SECONDS * rate)
        original = clip[:, keep].numpy()
        say(t='step', what='encoders', start=round(first / rate + lead / rate, 1))

        def free():
            gc.collect()
            if device == 'cuda':
                torch.cuda.empty_cache()

        found = {}
        for kind in paths.ENCODERS:
            if not paths.encoder_ready(kind):
                continue
            say(t='step', what=kind)
            encoder = latents.load_encoder(device, kind, request['model_dir'])
            found[kind] = encoder.encode(clip)
            encoder.close()
            del encoder
            free()

        say(t='step', what='decoder')
        ms2 = latents.ms2_package()
        decoder = ms2.load_decoder(str(Path(request['model_dir']) / 'decoder'), device)
        heard = {}
        for kind, z in found.items():
            y = ms2.decode(decoder, torch.from_numpy(np.asarray(z, dtype=np.float32)).to(device))
            heard[kind] = y[:, keep]
        del decoder
        free()

        versions = [dict(file='original.wav', encoder=None, filtered=False, audio=original)]
        if paths.hissyfilter_ready():
            say(t='step', what='hissyfilter')
            spec = paths.HISSYFILTER
            hissy = latents._package('lucere_hissyfilter', spec['folder'] / spec['code']).load(str(spec['folder'] / spec['weights']), device)
        else:
            hissy = None
        for kind, y in heard.items():
            versions.append(dict(file=f'{kind}.wav', encoder=kind, filtered=False, audio=y.cpu().numpy()))
            if hissy is not None:
                versions.append(dict(file=f'{kind}-hissyfilter.wav', encoder=kind, filtered=True,
                                     audio=hissy.apply(y, 1.0).float().cpu().numpy()))

        rms = lambda a: float(np.sqrt(np.mean(np.square(a, dtype=np.float64))) + 1e-12)
        peak = max(float(np.abs(v['audio']).max()) for v in versions)
        gain = min(1.0, PEAK / peak) if peak > 0 else 1.0
        FOLDER.mkdir(parents=True, exist_ok=True)
        for old in FOLDER.glob('*.wav'):            # only the files of the last check live here
            old.unlink()
        files = []
        for v in versions:
            sf.write(str(FOLDER / v['file']), (v['audio'] * gain).T, rate, subtype='PCM_16')
            files.append(dict(file=v['file'], encoder=v['encoder'], filtered=v['filtered'],
                              level_db=round(20 * np.log10(rms(v['audio']) / rms(original)), 1)))
        say(t='files', files=files)
    except Exception as error:
        import traceback
        traceback.print_exc()                       # into listen.log
        say(t='error', error=str(error)[:300])
    say(t='end')


if __name__ == '__main__':
    work()
