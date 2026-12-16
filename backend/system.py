"""What is installed, and the downloads. Runs small helper processes so the server never imports torch."""
import json, os, shutil, subprocess, sys, threading, time
from pathlib import Path

from . import captioner, paths, scores

_torch = None
NO_WINDOW = getattr(subprocess, 'CREATE_NO_WINDOW', 0)
# On Linux a helper gets a session of its own, so that Ctrl+C in the terminal does not end it (see jobs.py).
DETACHED = {} if os.name == 'nt' else dict(start_new_session=True, stdin=subprocess.DEVNULL)


def torch_info(refresh=False):
    """PyTorch version and whether it sees the graphics card, asked once from a helper process."""
    global _torch
    if _torch is None or refresh:
        code = ('import json,torch;ok=torch.cuda.is_available();'
                'print(json.dumps(dict(version=torch.__version__,cuda=ok,gpu=torch.cuda.get_device_name(0) if ok else None,'
                'vram_gb=round(torch.cuda.get_device_properties(0).total_memory/2**30,1) if ok else None)))')
        try:
            out = subprocess.run([sys.executable, '-c', code], capture_output=True, text=True, timeout=120, creationflags=NO_WINDOW)
            _torch = json.loads(out.stdout.strip().splitlines()[-1])
        except Exception as error:
            _torch = dict(version=None, cuda=False, gpu=None, vram_gb=None, error=str(error)[:300])
    return _torch


def gpu_now():
    try:
        out = subprocess.run(['nvidia-smi', '--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu', '--format=csv,noheader,nounits'],
                             capture_output=True, text=True, timeout=5, creationflags=NO_WINDOW).stdout
        u, m, t, c = [float(x) for x in out.strip().splitlines()[0].split(',')]
        return dict(util=u, used_gb=round(m / 1024, 1), total_gb=round(t / 1024, 1), temp=c)
    except Exception:
        return None


def suggested_max_tokens(vram_gb):
    """Longest example the card holds. 24 GB was measured (8,750 tokens peak at 18 GB); the smaller sizes are estimates."""
    for size, tokens in ((23, 8750), (19, 7500), (15, 6000), (11, 4500), (7, 2500)):
        if vram_gb and vram_gb >= size:
            return tokens
    return 2000


# ---------------------------------------------------------------- downloads
_download = None        # (helper process, tokenizer id, whether the audio encoder comes with it): one download at a time
_lock = threading.RLock()
_auto_tried = set()     # what was fetched without being asked since the program started: never twice by itself


def _folder_bytes(folder):
    return sum(f.stat().st_size for f in Path(folder).rglob('*') if f.is_file()) if Path(folder).exists() else 0


def _download_log(kind):
    return paths.DATA / f'tokenizer-download-{kind}.log'


def tokenizer_state():
    """Every tokenizer the program knows, which one new trainings use, and the download in progress if any."""
    busy = _download[1] if _download is not None and _download[0].poll() is None else None
    failed = _download[1] if _download is not None and _download[0].poll() not in (None, 0) else None
    busy, failed = (None if kind in ('encoder', 'captioner', 'transcriber', 'scorer') else kind for kind in (busy, failed))
    chosen = paths.selected_tokenizer()
    items = []
    for kind, spec in paths.TOKENIZERS.items():
        log = _download_log(kind)
        # the 'lm' tokenizer reads the audio encoder's latent: where the encoder is missing it is fetched with it
        encoder = spec.get('engine') == 'lm' and (_download[2] if busy == kind else not paths.encoder_ready())
        counted = [(spec['folder'], p) for p in (spec['weights'], spec.get('projector'), '.cache/huggingface/download/*.incomplete') if p]
        if encoder:
            counted += [(paths.ENCODER['folder'], p) for p in (paths.ENCODER['weights'], '.cache/huggingface/download/*.incomplete')]
        items.append(dict(
            id=kind, label=spec['label'], repo=spec['repo'], folder=str(spec['folder']),
            total=spec['bytes'] + (paths.ENCODER['bytes'] if encoder else 0),
            ready=paths.tokenizer_ready(kind) and busy != kind, downloading=busy == kind,
            # only the big files are counted, so the bar does not start half full when the code is already there
            bytes=sum(f.stat().st_size for folder, pattern in counted for f in folder.glob(pattern)) if busy == kind else None,
            error=log.read_text(encoding='utf-8', errors='replace')[-600:] if failed == kind and log.is_file() else None))
    return dict(selected=chosen, ready=next(i['ready'] for i in items if i['id'] == chosen), auto=auto_enabled(),
                busy=busy or (_download[1] if _download is not None and _download[0].poll() is None else None), items=items)


def _busy():
    return _download is not None and _download[0].poll() is None


def _start_download(kind, code, with_encoder=False):
    global _download
    paths.DATA.mkdir(parents=True, exist_ok=True)
    proc = subprocess.Popen([sys.executable, '-c', code], stdout=open(_download_log(kind), 'w', encoding='utf-8'),
                            stderr=subprocess.STDOUT, creationflags=NO_WINDOW, env=dict(os.environ, HF_HUB_DISABLE_TELEMETRY='1'),
                            **DETACHED)
    _download = (proc, kind, with_encoder)


def download_tokenizer(kind):
    """Fetch one tokenizer in a helper process: the shared inference code first, then its weights."""
    if kind not in paths.TOKENIZERS:
        raise ValueError('Unknown tokenizer')
    with _lock:
        if _busy():
            return
        spec = paths.TOKENIZERS[kind]
        if spec.get('engine') == 'lm':      # two model files, no code; and the audio encoder, if it is not there yet
            encoder = not paths.encoder_ready()
            return _start_download(kind, 'from huggingface_hub import snapshot_download;'
                                   f'snapshot_download({spec["repo"]!r}, revision={spec["revision"]!r}, local_dir={str(spec["folder"])!r},'
                                   f'allow_patterns={[spec["weights"], spec["projector"]] + spec["extra"]!r})'
                                   + (';' + _encoder_fetch() if encoder else ''), encoder)
        _start_download(kind, 'from huggingface_hub import snapshot_download;'
                        f'snapshot_download({paths.CODE_REPO!r}, revision={paths.CODE_REVISION!r}, local_dir={str(paths.CODE_DIR)!r},'
                        "allow_patterns=['wannabe_tokenizer/*','wannabe_tokenizer/**/*','README.md']);"
                        f'snapshot_download({spec["repo"]!r}, revision={spec["revision"]!r}, local_dir={str(spec["folder"])!r},'
                        f'allow_patterns={[spec["weights"]] + spec["extra"]!r})')


def encoder_state():
    """The audio encoder used to train the DiT: there or not, and its download if one is running."""
    spec = paths.ENCODER
    busy = _download is not None and _download[1] == 'encoder' and _download[0].poll() is None
    failed = _download is not None and _download[1] == 'encoder' and _download[0].poll() not in (None, 0)
    log = _download_log('encoder')
    return dict(label=spec['label'], repo=spec['repo'], folder=str(spec['folder']), total=spec['bytes'],
                ready=paths.encoder_ready() and not busy, downloading=busy,
                bytes=sum(f.stat().st_size for pattern in (spec['weights'], '.cache/huggingface/download/*.incomplete')
                          for f in spec['folder'].glob(pattern)) if busy else None,
                error=log.read_text(encoding='utf-8', errors='replace')[-600:] if failed and log.is_file() else None)


def _encoder_fetch():
    spec = paths.ENCODER
    return (f'snapshot_download({spec["repo"]!r}, revision={spec["revision"]!r}, local_dir={str(spec["folder"])!r},'
            f'allow_patterns={[spec["code"], spec["weights"]] + spec["extra"]!r})')


def download_encoder():
    """Fetch the audio encoder (one model file and its Python file) in a helper process, at the reviewed revision."""
    with _lock:
        if not _busy():
            _start_download('encoder', 'from huggingface_hub import snapshot_download;' + _encoder_fetch())


def captioner_state():
    """The captioner (the model that writes the missing captions): there or not, its download, and what it is doing."""
    spec = paths.CAPTIONER
    busy = _download is not None and _download[1] == 'captioner' and _download[0].poll() is None
    failed = _download is not None and _download[1] == 'captioner' and _download[0].poll() not in (None, 0)
    log = _download_log('captioner')
    return dict(label=spec['label'], repo=spec['repo'], engine_repo=spec['engine_repo'], folder=str(spec['folder']),
                available=captioner.available(), total=captioner.total_bytes(),
                ready=captioner.installed() and not busy, downloading=busy,
                bytes=captioner.fetched_bytes() if busy else None,
                error=log.read_text(encoding='utf-8', errors='replace')[-600:] if failed and log.is_file() else None,
                job=captioner.job())


def download_captioner():
    """Fetch the captioner in a helper process: two model files, llama.cpp's two archives and the corrected audio
    library, each checked against its SHA-256 (captioner.fetch)."""
    if not captioner.available():
        raise ValueError('The captioner is available on Windows only')
    with _lock:
        if not _busy():
            _start_download('captioner', f'import sys; sys.path.insert(0, {str(paths.ROOT)!r}); '
                                         'from backend import captioner; captioner.fetch()')


def transcriber_state():
    """The transcriber (the model that writes the missing lyrics). `offered` is false where it cannot be had: not on
    Windows, or its files are neither here nor published anywhere yet; the interface then does not show it."""
    spec = paths.TRANSCRIBER
    busy = _download is not None and _download[1] == 'transcriber' and _download[0].poll() is None
    failed = _download is not None and _download[1] == 'transcriber' and _download[0].poll() not in (None, 0)
    log = _download_log('transcriber')
    present, downloadable = captioner.transcriber_present(), captioner.transcriber_downloadable()
    return dict(label=spec['label'], repo=spec['repo'], gguf_repo=spec['gguf_repo'], offered=captioner.available() and (present or downloadable or busy),
                downloadable=downloadable, total=sum(item['bytes'] for item in spec['files']),
                ready=present and captioner.installed() and not busy, present=present, downloading=busy,
                bytes=captioner.fetched_bytes(spec) if busy else None,
                error=log.read_text(encoding='utf-8', errors='replace')[-600:] if failed and log.is_file() else None)


def download_transcriber():
    """Fetch the transcriber's two files in a helper process, each checked against its SHA-256."""
    if not captioner.available():
        raise ValueError('The captioner is available on Windows only')
    if not captioner.transcriber_downloadable():
        raise ValueError('The transcriber is not published yet: there is no address to download it from')
    with _lock:
        if not _busy():
            _start_download('transcriber', f'import sys; sys.path.insert(0, {str(paths.ROOT)!r}); '
                                           'from backend import captioner; captioner.fetch_transcriber()')


def scorer_state():
    """The score writer: there or not, its download, and what it is doing."""
    spec = paths.SCORER
    busy = _download is not None and _download[1] == 'scorer' and _download[0].poll() is None
    failed = _download is not None and _download[1] == 'scorer' and _download[0].poll() not in (None, 0)
    log = _download_log('scorer')
    return dict(label=spec['label'], repo=spec['repo'], folder=str(spec['folder']), total=scores.total_bytes(),
                ready=scores.installed() and not busy, downloading=busy,
                bytes=captioner.fetched_bytes(spec) if busy else None,
                error=log.read_text(encoding='utf-8', errors='replace')[-600:] if failed and log.is_file() else None,
                job=scores.job())


def download_scorer():
    """Fetch the score writer in a helper process, each file checked against its SHA-256. Only when asked: its weights
    are for non-commercial use, so whoever uses the program decides (auto_download leaves it out)."""
    with _lock:
        if not _busy():
            _start_download('scorer', f'import sys; sys.path.insert(0, {str(paths.ROOT)!r}); '
                                      'from backend import scores; scores.fetch()')


# ---------------------------------------------------------------- downloads that start by themselves
def auto_enabled():
    """On unless it was switched off in Setup."""
    return paths.load_settings().get('auto_download') is not False


def auto_download():
    """Start the next download that is missing: the selected tokenizer, then the audio encoder, then the captioner
    and the transcriber (where they can run, and the transcriber once it is published).

    One at a time, and each thing only once by itself since the program started: after a failure (no network,
    a full disk) its button in Setup is what tries again. Returns what it started, if anything.
    """
    if not auto_enabled():
        return None
    with _lock:
        if _busy():
            return None
        kind = paths.selected_tokenizer()
        for name, missing, start in ((kind, not paths.tokenizer_ready(kind), lambda: download_tokenizer(kind)),
                                     ('encoder', not paths.encoder_ready(), download_encoder),
                                     ('captioner', captioner.available() and not captioner.installed(), download_captioner),
                                     ('transcriber', captioner.available() and captioner.transcriber_downloadable()
                                      and not captioner.transcriber_present(), download_transcriber)):
            if missing and name not in _auto_tried:
                _auto_tried.add(name)
                start()
                return name
    return None


def watch_downloads(every=3.0):
    """Keep asking, in a background thread, whether something is missing: after one download ends the next begins,
    and a tokenizer selected later is fetched too."""
    def loop():
        while True:
            try:
                auto_download()
            except Exception:
                pass            # a download that cannot start is shown by Setup, where its button is
            time.sleep(every)
    threading.Thread(target=loop, name='downloads', daemon=True).start()


# ---------------------------------------------------------------- native dialogs
def _screen():
    """Whether this program can show a window. Always on Windows; on Linux only inside a desktop session."""
    return os.name == 'nt' or bool(os.environ.get('DISPLAY') or os.environ.get('WAYLAND_DISPLAY'))


def _folder_dialog():
    """The Linux program that shows a folder dialog, if one is installed: zenity (GNOME and most others) or kdialog (KDE)."""
    return next((tool for tool in ('zenity', 'kdialog') if shutil.which(tool)), None) if _screen() else None


def can_pick():
    """Whether "Browse" can work here. Without it (a server reached from another computer, or a desktop with
    neither zenity nor kdialog) the folder's path is written by hand."""
    return os.name == 'nt' or _folder_dialog() is not None


def can_open():
    """Whether "Open folder" can work here."""
    return os.name == 'nt' or (_screen() and shutil.which('xdg-open') is not None)


def pick_folder(title):
    """A folder chosen in the system's dialog (a browser page cannot give real paths). '' if cancelled."""
    if os.name != 'nt':
        tool = _folder_dialog()
        if not tool:
            raise ValueError('No folder dialog is available here: write the path of the folder')
        command = ['zenity', '--file-selection', '--directory', f'--title={title}'] if tool == 'zenity' \
            else ['kdialog', '--title', title, '--getexistingdirectory', str(Path.home())]
        out = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=600)
        return out.stdout.decode('utf-8', 'replace').strip() if out.returncode == 0 else ''
    script = ("Add-Type -AssemblyName System.Windows.Forms;"
              "$owner = New-Object System.Windows.Forms.Form -Property @{TopMost=$true; ShowInTaskbar=$false; Opacity=0};"
              "$owner.Show(); $d = New-Object System.Windows.Forms.FolderBrowserDialog;"
              f"$d.Description = '{title.replace(chr(39), chr(39) * 2)}'; $d.ShowNewFolderButton = $false;"
              "[Console]::OutputEncoding = [Text.Encoding]::UTF8;"
              "if ($d.ShowDialog($owner) -eq 'OK') { Write-Output $d.SelectedPath }; $owner.Close()")
    out = subprocess.run(['powershell', '-NoProfile', '-STA', '-Command', script], capture_output=True, timeout=600, creationflags=NO_WINDOW)
    return out.stdout.decode('utf-8', 'replace').strip()


def open_folder(path):
    path = Path(path)
    if not path.exists():
        return
    target = str(path if path.is_dir() else path.parent)
    if os.name == 'nt':
        os.startfile(target)
    elif can_open():
        subprocess.Popen(['xdg-open', target], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **DETACHED)
    else:
        raise ValueError(f'No file manager can be opened here. The folder is {target}')
