"""What is installed, and the tokenizer download. Runs small helper processes so the server never imports torch."""
import json, os, subprocess, sys, time
from pathlib import Path

from . import paths

_torch = None
NO_WINDOW = getattr(subprocess, 'CREATE_NO_WINDOW', 0)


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
_download = None


def _folder_bytes(folder):
    return sum(f.stat().st_size for f in Path(folder).rglob('*') if f.is_file()) if Path(folder).exists() else 0


def tokenizer_state():
    running = _download is not None and _download.poll() is None
    failed = _download is not None and _download.poll() not in (None, 0)
    log = paths.DATA / 'tokenizer-download.log'
    return dict(ready=paths.tokenizer_ready() and not running, downloading=running,
                bytes=_folder_bytes(paths.TOKENIZER_DIR) if running else None, total=paths.TOKENIZER_BYTES,
                error=(log.read_text(encoding='utf-8', errors='replace')[-600:] if failed and log.is_file() else None),
                repo=paths.TOKENIZER_REPO, folder=str(paths.TOKENIZER_DIR))


def download_tokenizer():
    global _download
    if _download is not None and _download.poll() is None:
        return
    paths.DATA.mkdir(parents=True, exist_ok=True)
    code = ('from huggingface_hub import snapshot_download;'
            f'snapshot_download({paths.TOKENIZER_REPO!r}, revision={paths.TOKENIZER_REVISION!r}, local_dir={str(paths.TOKENIZER_DIR)!r},'
            "allow_patterns=['WannabeTokenizerV3.safetensors','wannabe_tokenizer/*','wannabe_tokenizer/**/*','README.md'])")
    _download = subprocess.Popen([sys.executable, '-c', code], stdout=open(paths.DATA / 'tokenizer-download.log', 'w', encoding='utf-8'),
                                 stderr=subprocess.STDOUT, creationflags=NO_WINDOW, env=dict(os.environ, HF_HUB_DISABLE_TELEMETRY='1'))


# ---------------------------------------------------------------- native dialogs
def pick_folder(title):
    """A folder chosen in the Windows dialog (a browser page cannot give real paths). '' if cancelled."""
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
    if path.exists():
        os.startfile(str(path if path.is_dir() else path.parent))
