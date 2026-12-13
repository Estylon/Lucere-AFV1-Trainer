"""A dataset is a folder of songs. Each song is an audio file plus a .json with the same name:

  {"caption": "how the song sounds", "lyrics": "[Verse]\\n...", "bpm": 117, "keyscale": "A minor",
   "timesignature": "4", "language": "en"}

Only "caption" is required. Without lyrics the song is treated as instrumental.
"""
import json
from pathlib import Path

AUDIO = ('.mp3', '.wav', '.flac', '.ogg')
NAMES = dict(caption=('caption', 'prompt', 'description', 'tags'), lyrics=('lyrics', 'lyric'), bpm=('bpm',),
             keyscale=('keyscale', 'key'), timesignature=('timesignature', 'time_signature'),
             language=('language', 'vocal_language'))


def read_song(audio):
    """The fields the trainer uses for one audio file, and what is wrong with it (if anything)."""
    audio = Path(audio)
    song = dict(name=audio.stem, path=str(audio), caption='', lyrics='', bpm=None, keyscale='', timesignature='', language='',
                seconds=None, problems=[], warnings=[])
    side = audio.with_suffix('.json')
    if side.is_file():
        try:
            meta = json.loads(side.read_text(encoding='utf-8-sig'))
            for field, keys in NAMES.items():
                for key in keys:
                    if meta.get(key) not in (None, ''):
                        song[field] = meta[key]
                        break
            if meta.get('is_instrumental'):
                song['lyrics'] = ''
        except Exception as error:
            song['problems'].append(f'The .json file cannot be read: {error}')
    else:
        song['problems'].append('No .json file with caption and lyrics')
    song['caption'] = str(song['caption'] or '').strip()
    song['lyrics'] = str(song['lyrics'] or '')
    song['timesignature'] = str(song['timesignature'] or '')
    try:
        song['bpm'] = float(song['bpm']) if song['bpm'] not in (None, '') else None
    except (TypeError, ValueError):
        song['bpm'] = None
    try:
        import soundfile as sf
        info = sf.info(str(audio))
        song['seconds'] = round(info.frames / info.samplerate, 1)
    except Exception as error:
        song['problems'].append(f'The audio cannot be read: {error}')
    if side.is_file() and not song['caption'] and not any('json' in p for p in song['problems']):
        song['problems'].append('The .json has no caption')
    if not song['lyrics'].strip():
        song['warnings'].append('No lyrics: treated as instrumental')
    if song['seconds'] is not None and song['seconds'] < 20:
        song['problems'].append('Too short (under 20 seconds)')
    return song


def scan(folder):
    folder = Path(folder)
    if not folder.is_dir():
        raise ValueError('The folder does not exist')
    files = sorted(p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in AUDIO)
    songs = [read_song(p) for p in files]
    other = sorted(p.name for p in folder.iterdir() if p.is_file() and p.suffix.lower() in ('.m4a', '.aac', '.wma', '.opus'))
    return dict(folder=str(folder), songs=songs, unsupported=other,
                usable=sum(not s['problems'] for s in songs), seconds=sum(s['seconds'] or 0 for s in songs if not s['problems']))
