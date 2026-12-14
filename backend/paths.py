"""Where things live. Everything the program writes stays inside its own folder."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'
RUNS = DATA / 'runs'
TOKEN_CACHE = DATA / 'cache' / 'tokens'
LATENT_CACHE = DATA / 'cache' / 'latents'
SETTINGS = DATA / 'settings.json'
VENDOR = ROOT / 'vendor'
FRONTEND = ROOT / 'frontend' / 'dist'

# The audio tokenizers. Flash's own was not released; these community ones (MERT features and a quantizer on the
# same 32,768-entry codebook) give tokens Flash's renderer treats almost like its own. Both run on the same
# inference code, taken from the first repository. Revisions are pinned so that what is downloaded is what was reviewed.
#   shift: frames the output is moved forward to land on Flash's clock (flash[i] == tokenizer[i + shift]), as measured.
CODE_REPO = 'ManyOtherFunctions/Yue2-WannabeTokenizer'
CODE_REVISION = '093dc3d008601abc2c3ae51eceebf61329805a40'
CODE_DIR = VENDOR / 'WannabeTokenizer'
TOKENIZERS = {
    'flash-audiotok-v1': dict(
        label='Flash Audio Tokenizer v1', repo='HoppouAI/ACE-Music-v1-Flash-Audio-Tokenizer',
        revision='d189e3634208cdcb0cee6cdfbb458543e5130f43', folder=VENDOR / 'FlashAudioTokenizer',
        weights='flash-audiotok-v1.safetensors', extra=['LICENSE', 'NOTICE', 'README.md'], shift=0, bytes=1_698_037_984),
    'wannabe-v3': dict(
        label='WannabeTokenizer V3', repo=CODE_REPO, revision=CODE_REVISION, folder=CODE_DIR,
        weights='WannabeTokenizerV3.safetensors', extra=[], shift=1, bytes=1_700_000_000),
}
# The audio encoder, needed only to train the DiT: it turns a recording into the 128-channel latent the DiT paints
# (Flash's own encoder was not released either). One model file and one Python file, Apache-2.0.
ENCODER = dict(
    label='AceSpecEncoder V2', repo='romananderson/ACE-Music-V1-Flash-utils', revision='489cf0671de7b5d0bf0d070ae833e470e87baee7',
    folder=VENDOR / 'AceSpecEncoder', code='ace_spec_encoder_v2.py', weights='ace_spec_encoder_v2.safetensors',
    extra=['README.md'], bytes=168_874_368)
DEFAULT_TOKENIZER = 'flash-audiotok-v1'
OLD_RUNS_TOKENIZER = 'wannabe-v3'      # trainings made before there was a choice


def tokenizer_weights(kind):
    spec = TOKENIZERS[kind]
    return spec['folder'] / spec['weights']


def tokenizer_ready(kind):
    spec = TOKENIZERS[kind]
    return tokenizer_weights(kind).is_file() and (CODE_DIR / 'wannabe_tokenizer' / 'quantizer.py').is_file() \
        and not list(spec['folder'].glob('.cache/huggingface/download/*.incomplete'))


def encoder_ready():
    folder = ENCODER['folder']
    return (folder / ENCODER['weights']).is_file() and (folder / ENCODER['code']).is_file() \
        and not list(folder.glob('.cache/huggingface/download/*.incomplete'))


def selected_tokenizer():
    """The tokenizer new trainings use: the one chosen in Setup, else one that is installed, else the suggested one."""
    chosen = load_settings().get('tokenizer')
    if chosen in TOKENIZERS:
        return chosen
    return next((kind for kind in TOKENIZERS if tokenizer_ready(kind)), DEFAULT_TOKENIZER)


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
