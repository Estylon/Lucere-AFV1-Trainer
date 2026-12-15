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

# The audio tokenizers. Flash's own was not released; these community ones give tokens Flash's renderer treats
# almost like its own. Revisions are pinned so that what is downloaded is what was reviewed.
# The first two are MERT features and a quantizer on the same 32,768-entry codebook, and run on the same inference
# code, taken from the WannabeTokenizer repository. The third (engine 'lm') is Flash's own language model with a
# LoRA and a small projector: it reads the audio encoder's latent of a song and writes the tokens (lm_tokenizer.py).
# It has no code of its own to download, but needs the audio encoder below.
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
    'flash-audiotok-lm': dict(
        label='Flash LM Audio Tokenizer', repo='HoppouAI/ACE-Music-v1-Flash-LM-Audio-Tokenizer',
        revision='4bf3f89aedf20ee4bda487e56814e7dfa730dc02', folder=VENDOR / 'FlashLMAudioTokenizer', engine='lm',
        weights='flash-audiotok-lm-lora.safetensors', projector='flash-audiotok-lm-projector.safetensors',
        extra=['LICENSE', 'NOTICE', 'README.md'], shift=0, bytes=284_751_136),
}
# The audio encoder: it turns a recording into the 128-channel latent the DiT paints (Flash's own encoder was not
# released either). Needed to train the DiT, and by the 'lm' tokenizer, which reads that latent.
# One model file and one Python file, Apache-2.0.
ENCODER = dict(
    label='AceSpecEncoder V2', repo='romananderson/ACE-Music-V1-Flash-utils', revision='489cf0671de7b5d0bf0d070ae833e470e87baee7',
    folder=VENDOR / 'AceSpecEncoder', code='ace_spec_encoder_v2.py', weights='ace_spec_encoder_v2.safetensors',
    extra=['README.md'], bytes=168_874_368)
# The captioner: it listens to a song and writes its caption, for the songs that have none (captioner.py).
# ACE-Step Captioner by the ACE-Step team (MIT), in the GGUF conversion by dernet, run by llama.cpp b10796 with the
# audio library ("mtmd") built from the three patches of koda-dernet/acestep-captioner: without them llama.cpp
# hears silence that is not in the song. The library is built by us and published in this repository's releases;
# the release holds the patches and says how it was built. Every file comes from a fixed address and is used only
# if its SHA-256 is the one written here. Windows with an NVIDIA card only: no other build has been tried.
#   kind: model = kept as it is; archive = unpacked into the engine folder, then deleted;
#         overlay = copied over the file of the same name in the engine folder.
_GGUF = 'https://huggingface.co/dernet/acestep-captioner-GGUF/resolve/732354f20c9dd5fa1c037d0e301e8bf837c1cf8e/'
_LLAMA = 'https://github.com/ggml-org/llama.cpp/releases/download/b10796/'
_MTMD = 'https://github.com/Estylon/Lucere-AFV1-Trainer/releases/download/captioner-engine-b10796-1/'
CAPTIONER = dict(
    label='ACE-Step Captioner', repo='dernet/acestep-captioner-GGUF', engine_repo='koda-dernet/acestep-captioner',
    folder=VENDOR / 'captioner', model='acestep-captioner-Q4_K_M.gguf', projector='acestep-captioner-mmproj-Q8_0.gguf',
    files=[
        dict(kind='model', name='acestep-captioner-Q4_K_M.gguf', url=_GGUF + 'acestep-captioner-Q4_K_M.gguf', bytes=4_683_072_224,
             sha256='1c6fb97c2599dc259af70bbfc89a65da24360ba55d7b982366ca32f7e2ae8786'),
        dict(kind='model', name='acestep-captioner-mmproj-Q8_0.gguf', url=_GGUF + 'acestep-captioner-mmproj-Q8_0.gguf', bytes=1_546_983_040,
             sha256='77f15ee6e123a85deb2e853ef08d791613e2350c3cd24e033e99e6bad027a8b8'),
        dict(kind='model', name='LICENSE', url=_GGUF + 'LICENSE', bytes=1087,
             sha256='c715522cdd716fdf2f8e72b238bde20398a1d66e1606cb545bb45ec6ddb42dd7'),
        dict(kind='model', name='NOTICE', url=_GGUF + 'NOTICE', bytes=1444,
             sha256='fa28108bede353faaf439c879b5b562205e515344ee1ad5a7ef64c68e021e62c'),
        dict(kind='archive', name='llama-b10796-bin-win-cuda-13.3-x64.zip', url=_LLAMA + 'llama-b10796-bin-win-cuda-13.3-x64.zip',
             bytes=149_559_405, sha256='433b6d15595e1bad8bba550461f9765e8bb1c33d2d53977dd0e33a29138c1dbf'),
        dict(kind='archive', name='cudart-llama-bin-win-cuda-13.3-x64.zip', url=_LLAMA + 'cudart-llama-bin-win-cuda-13.3-x64.zip',
             bytes=390_970_417, sha256='1462a050eb4c684921ba51dcc4cc488a036674c3e73e9945ee705b854808d03e'),
        dict(kind='overlay', name='mtmd.dll', url=_MTMD + 'mtmd.dll', bytes=2_406_400,
             sha256='eccebed36057f0f7fe265793a3c7ad0677245c4465c5ca4ad45855e645c26082'),
        dict(kind='overlay', name='LICENSE.llama.cpp', url=_MTMD + 'LICENSE.llama.cpp', bytes=1078,
             sha256='94f29bbed6a22c35b992c5c6ebf0e7c92f13b836b90f36f461c9cf2f0f1d010d'),
        dict(kind='overlay', name='LICENSE.acestep-captioner-patches', url=_MTMD + 'LICENSE.acestep-captioner-patches',
             bytes=1108, sha256='297a169347dcb836c4aa0953e191eabe60733ab986dfe099f2291208069732a0'),
    ])
DEFAULT_TOKENIZER = 'flash-audiotok-v1'
OLD_RUNS_TOKENIZER = 'wannabe-v3'      # trainings made before there was a choice


def tokenizer_weights(kind):
    spec = TOKENIZERS[kind]
    return spec['folder'] / spec['weights']


def tokenizer_ready(kind):
    spec = TOKENIZERS[kind]
    if not tokenizer_weights(kind).is_file() or list(spec['folder'].glob('.cache/huggingface/download/*.incomplete')):
        return False
    if spec.get('engine') == 'lm':
        return (spec['folder'] / spec['projector']).is_file() and encoder_ready()
    return (CODE_DIR / 'wannabe_tokenizer' / 'quantizer.py').is_file()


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
