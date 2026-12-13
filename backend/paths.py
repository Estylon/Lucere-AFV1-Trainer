"""Where things live. Everything the program writes stays inside its own folder."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'
RUNS = DATA / 'runs'
TOKEN_CACHE = DATA / 'cache' / 'tokens'
SETTINGS = DATA / 'settings.json'
VENDOR = ROOT / 'vendor'
FRONTEND = ROOT / 'frontend' / 'dist'

# The audio tokenizer. Flash's own was not released; this community one (MERT features and a quantizer on the
# same 32,768-entry codebook) was measured to give tokens Flash's renderer treats almost like its own.
# The revision is pinned so that the code downloaded is the code that was reviewed.
TOKENIZER_REPO = 'ManyOtherFunctions/Yue2-WannabeTokenizer'
TOKENIZER_REVISION = '093dc3d008601abc2c3ae51eceebf61329805a40'
TOKENIZER_DIR = VENDOR / 'WannabeTokenizer'
TOKENIZER_WEIGHTS = TOKENIZER_DIR / 'WannabeTokenizerV3.safetensors'
TOKENIZER_BYTES = 1_700_000_000        # rough size, for the progress bar only


def tokenizer_ready():
    return TOKENIZER_WEIGHTS.is_file() and (TOKENIZER_DIR / 'wannabe_tokenizer' / 'quantizer.py').is_file() \
        and not list(TOKENIZER_DIR.glob('.cache/huggingface/download/*.incomplete'))


def load_settings():
    try:
        return json.loads(SETTINGS.read_text(encoding='utf-8'))
    except Exception:
        return {}


def save_settings(values):
    current = load_settings()
    current.update(values)
    DATA.mkdir(parents=True, exist_ok=True)
    SETTINGS.write_text(json.dumps(current, indent=1, ensure_ascii=False), encoding='utf-8')
    return current
