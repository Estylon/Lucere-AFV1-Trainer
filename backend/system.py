"""What is installed, and the tokenizer download. Runs small helper processes so the server never imports torch."""
import json, os, shutil, subprocess, sys, time
from pathlib import Path

from . import paths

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


# ---------------------------------------------------------------- tokenizer download
_download = None        # (helper process, tokenizer id): one download at a time


def _folder_bytes(folder):
    return sum(f.stat().st_size for f in Path(folder).rglob('*') if f.is_file()) if Path(folder).exists() else 0


def _download_log(kind):
    return paths.DATA / f'tokenizer-download-{kind}.log'


def tokenizer_state():
    """Every tokenizer the program knows, which one new trainings use, and the download in progress if any."""
    busy = _download[1] if _download is not None and _download[0].poll() is None else None
    failed = _download[1] if _download is not None and _download[0].poll() not in (None, 0) else None
    busy, failed = (None if kind == 'encoder' else kind for kind in (busy, failed))
    chosen = paths.selected_tokenizer()
    items = []
    for kind, spec in paths.TOKENIZERS.items():
        log = _download_log(kind)
        items.append(dict(
            id=kind, label=spec['label'], repo=spec['repo'], folder=str(spec['folder']), total=spec['bytes'],
            ready=paths.tokenizer_ready(kind) and busy != kind, downloading=busy == kind,
            # only the big file is counted, so the bar does not start half full when the code is already there
            bytes=sum(f.stat().st_size for pattern in (spec['weights'], '.cache/huggingface/download/*.incomplete')
                      for f in spec['folder'].glob(pattern)) if busy == kind else None,
            error=log.read_text(encoding='utf-8', errors='replace')[-600:] if failed == kind and log.is_file() else None))
    return dict(selected=chosen, ready=next(i['ready'] for i in items if i['id'] == chosen),
                busy=busy or (_download[1] if _download is not None and _download[0].poll() is None else None), items=items)


def _start_download(kind, code):
    global _download
    paths.DATA.mkdir(parents=True, exist_ok=True)
    proc = subprocess.Popen([sys.executable, '-c', code], stdout=open(_download_log(kind), 'w', encoding='utf-8'),
                            stderr=subprocess.STDOUT, creationflags=NO_WINDOW, env=dict(os.environ, HF_HUB_DISABLE_TELEMETRY='1'),
                            **DETACHED)
    _download = (proc, kind)


def download_tokenizer(kind):
    """Fetch one tokenizer in a helper process: the shared inference code first, then its weights."""
    if kind not in paths.TOKENIZERS:
        raise ValueError('Unknown tokenizer')
    if _download is not None and _download[0].poll() is None:
        return
    spec = paths.TOKENIZERS[kind]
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


def download_encoder():
    """Fetch the audio encoder (one model file and its Python file) in a helper process, at the reviewed revision."""
    if _download is not None and _download[0].poll() is None:
        return
    spec = paths.ENCODER
    _start_download('encoder', 'from huggingface_hub import snapshot_download;'
                    f'snapshot_download({spec["repo"]!r}, revision={spec["revision"]!r}, local_dir={str(spec["folder"])!r},'
                    f'allow_patterns={[spec["code"], spec["weights"]] + spec["extra"]!r})')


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
