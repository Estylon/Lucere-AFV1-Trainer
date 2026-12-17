"""The local server behind the interface: JSON API on 127.0.0.1 plus the built React page."""
import hmac, json, mimetypes, sys, time
from http.cookies import SimpleCookie
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse, urlsplit, parse_qs, unquote

from . import captioner, dataset, flash_dit, flash_lm, jobs, listen, paths, scores, system, tokens

# Remote access (start with --remote): the key every request must then carry. None = this machine only.
ACCESS = dict(key=None)
COOKIE = 'lucere_key'

DEFAULTS = dict(rank=32, alpha=32, dropout=0.05, lr=1e-4, epochs=20, epochs_auto=True, accum=1, save_every=2, val_every=2, seed=7,
                keep_best=True, patience=6, min_delta=0.01, score_share=50)
# For a LoRA on the DiT: an epoch is one pass over every song in excerpts of `window` seconds, and the numbers move less.
DIT_DEFAULTS = dict(rank=16, alpha=16, lr=1e-4, epochs=4, epochs_auto=True, save_every=1, val_every=1, seed=7, keep_best=True, patience=2,
                    min_delta=0.002, window=12.8)


def model_state():
    folder = paths.load_settings().get('model_dir') or ''
    return dict(path=folder, problems=flash_lm.check_model_dir(folder) if folder else ['Choose the model folder'],
                usable=bool(folder) and not [p for p in flash_lm.check_model_dir(folder) if not p.startswith('Missing folder')],
                dit_usable=bool(folder) and not flash_dit.check_model_dir(folder))


def cards():
    """The graphics cards, each with what this program is doing on it: busy = None, 'training', 'captions', 'lyrics',
    'scores' or 'listen'."""
    out = [dict(card, busy=None, run=None, suggested_max_tokens=system.suggested_max_tokens(card.get('vram_gb') or card['total_gb']))
           for card in system.gpus()]
    if not out:
        return out
    by_id = {card['uuid']: card for card in out}
    for run in jobs.running():                          # a run from before the choice of the card is on the first one
        by_id.get(run['gpu'], out[0]).update(busy='training', run=run['name'])
    for helper, what in ((captioner, captioner.job().get('what')), (scores, 'scores'), (listen, 'listen')):
        if helper.busy():
            by_id.get(helper.job().get('gpu'), out[0]).update(busy=what)
    return out


def free_card():
    """A card nothing of this program is using, or None. Where no card can be listed, one without a name is given."""
    found = cards()
    if not found:
        return None if jobs.running() else dict(uuid=None, vram_gb=system.torch_info().get('vram_gb'), used_gb=None, total_gb=None)
    return next((card for card in found if not card['busy']), None)


def free_gb(card):
    return None if card['used_gb'] is None or card['total_gb'] is None else card['total_gb'] - card['used_gb']


def state():
    torch, gpus, active = system.torch_info(), cards(), jobs.running()
    return dict(system=dict(python=sys.version.split()[0], torch=torch, gpus=gpus,
                            suggested_max_tokens=system.suggested_max_tokens(torch.get('vram_gb')),
                            # what the page needs to name the right files and to know which buttons can work here
                            platform=sys.platform, picker=system.can_pick(), opener=system.can_open()),
                tokenizer=system.tokenizer_state(), encoder=system.encoder_state(), captioner=system.captioner_state(), transcriber=system.transcriber_state(),
                scorer=system.scorer_state(),
                model=model_state(),
                settings=paths.load_settings(), defaults=DEFAULTS, dit_defaults=DIT_DEFAULTS,
                running=active, runs=jobs.all_runs(), root=str(paths.ROOT), now=time.time())


def scan(folder):
    result = dataset.scan(folder)
    kind = paths.selected_tokenizer()
    for song in result['songs']:
        try:
            song['tokens_ready'] = tokens.cached(song['path'], kind, song) is not None
        except OSError:
            song['tokens_ready'] = False
        song['lyrics_chars'] = len(song['lyrics'])
        song['needs_caption'] = captioner.needs_caption(song)      # the captioner can write one for it
        song['needs_lyrics'] = captioner.needs_lyrics(song)        # and the transcriber its lyrics
        song['needs_score'] = scores.needs_score(song)             # and SheetSage2-Refined its score
    return result


def start_captions(body):
    """Have the captioner write the missing captions of a folder, or (what='lyrics') the transcriber its missing
    lyrics. On a card no training is using."""
    what = 'lyrics' if body.get('what') == 'lyrics' else 'captions'
    card = free_card()
    if not card and not scores.busy() and not captioner.busy():
        raise ValueError('A training is running: captions and lyrics can be written when it has finished')
    if scores.busy():
        raise ValueError('Scores are being written: wait for them to finish, or stop')
    if listen.busy():
        raise ValueError('A listening check is running: wait for it to finish')
    if system.captioner_state()['downloading']:
        raise ValueError('The captioner is still being downloaded: wait for it to finish')
    if what == 'lyrics' and system.transcriber_state()['downloading']:
        raise ValueError('The transcriber is still being downloaded: wait for it to finish')
    if captioner.busy():
        raise ValueError('Captions or lyrics are already being written')
    return captioner.start(str(body.get('folder') or ''), what, card['vram_gb'], free_gb(card), card['uuid'], system.on_card(card['uuid']))


def start_scores(body):
    """Have SheetSage2-Refined write the missing scores of a folder, on a card no training is using."""
    card = free_card()
    if not card and not scores.busy() and not captioner.busy():
        raise ValueError('A training is running: scores can be written when it has finished')
    if captioner.busy():
        raise ValueError('Captions or lyrics are being written: wait for them to finish, or stop')
    if listen.busy():
        raise ValueError('A listening check is running: wait for it to finish')
    if system.scorer_state()['downloading']:
        raise ValueError('SheetSage2-Refined is still being downloaded: wait for it to finish')
    if scores.busy():
        raise ValueError('Scores are already being written')
    return scores.start(str(body.get('folder') or ''), free_gb(card), card['uuid'], system.on_card(card['uuid']))


def training_card(wanted):
    """The card a new training goes on: the one asked for by its uuid, or the first free one."""
    found = cards()
    if not found:
        if jobs.running():
            raise ValueError('A training is already running')
        return free_card()
    card = next((c for c in found if c['uuid'] == wanted), None) if wanted else free_card() or found[0]
    if not card:
        raise ValueError('The chosen graphics card is not there any more: choose another')
    if card['busy'] in ('captions', 'lyrics'):
        raise ValueError('Captions or lyrics are being written: wait for them to finish, or stop')
    if card['busy'] == 'scores':
        raise ValueError('Scores are being written: wait for them to finish, or stop')
    if card['busy'] == 'listen':
        raise ValueError('A listening check is running: wait for it to finish')
    if card['busy']:
        raise ValueError('A training is already running' if len(found) == 1 else 'This graphics card is already in use by a training')
    return card


def start_training(body):
    card = training_card(body.get('gpu'))

    def launch(config):
        """Start it, unless the card was taken while the songs were being read."""
        config.update(gpu=dict(uuid=card['uuid'], name=card.get('name')),
                      checkpointing='full' if body.get('checkpointing') == 'full' else 'auto', comfyui=bool(body.get('comfyui')))
        free = lambda: not next((c['busy'] for c in cards() if c['uuid'] == card['uuid']), None) if card['uuid'] else not jobs.running()
        return jobs.start(config, system.on_card(card['uuid']), free)
    model = model_state()
    if not model['usable']:
        raise ValueError('The Flash model folder is not valid')
    kind = paths.selected_tokenizer()
    if not paths.tokenizer_ready(kind):
        if next(item for item in system.tokenizer_state()['items'] if item['id'] == kind)['downloading']:
            raise ValueError('The audio tokenizer is still being downloaded: wait for it to finish')
        raise ValueError('The audio tokenizer is not installed yet')
    if not system.torch_info().get('cuda'):
        raise ValueError('PyTorch cannot see an NVIDIA graphics card')
    songs, sheets = [], {}
    for item in body.get('songs', []):
        song = dataset.read_song(item['path'])       # read again here: the page only says which files and which role
        if song['problems']:
            continue
        songs.append(dict({k: song[k] for k in ('name', 'path', 'caption', 'lyrics', 'bpm', 'keyscale', 'timesignature', 'language')},
                          role='held' if item.get('role') == 'held' else 'train'))
        sheets[song['path']] = song['score']
    if not any(s['role'] == 'train' for s in songs):
        raise ValueError('No usable song to train on')
    name = body.get('name') or Path(body.get('dataset_dir') or 'training').name
    if body.get('target') == 'dit':
        if not model['dit_usable']:
            raise ValueError('The dit folder of the Flash model is not complete')
        encoder = paths.selected_encoder()
        if not paths.encoder_ready(encoder):
            if system.encoder_state()['downloading']:
                raise ValueError('The audio encoder is still being downloaded: wait for it to finish')
            raise ValueError('The audio encoder is not installed yet')
        if paths.ENCODERS[encoder].get('decoder') and not (Path(model['path']) / 'decoder' / 'weights.safetensors').is_file():
            raise ValueError('The MS2 encoder needs the decoder folder of the Flash model')
        form = body.get('dit') or {}
        number = lambda key, kind, low, high: min(high, max(low, kind(DIT_DEFAULTS[key] if form.get(key) in (None, '') else form[key])))
        rank = number('rank', int, 1, 128)
        return launch(dict(
            name=name, target='dit', model_dir=model['path'], dataset_dir=body.get('dataset_dir'), songs=songs, tokenizer=kind, encoder=encoder,
            rank=rank, alpha=number('alpha', float, 0.1, 512) if form.get('alpha_custom') and form.get('alpha') else float(rank),
            lr=number('lr', float, 1e-6, 1e-2), epochs=number('epochs', float, 0.25, 200), save_every=number('save_every', float, 0.25, 200),
            val_every=number('val_every', float, 0.25, 200), window=round(number('window', float, 4, 40) * 25), seed=number('seed', int, 0, 999999),
            keep_best=bool(DIT_DEFAULTS['keep_best'] if form.get('keep_best') is None else form['keep_best']),
            patience=0.0 if form.get('patience') == 0 else number('patience', float, 0.25, 200), min_delta=number('min_delta', float, 0.0, 1.0)))
    # a field left empty in the form falls back to the suggested value
    number = lambda key, kind, low, high: min(high, max(low, kind(DEFAULTS[key] if body.get(key) in (None, '') else body[key])))
    rank = number('rank', int, 1, 256)
    share = number('score_share', float, 0, 100)
    if share:
        for song in songs:
            song['score'] = sheets.get(song['path'], '')
    config = dict(name=name, model_dir=model['path'],
                  dataset_dir=body.get('dataset_dir'), songs=songs, tokenizer=kind, trigger=str(body.get('trigger') or '').strip()[:40],
                  rank=rank, alpha=number('alpha', float, 0.1, 512) if body.get('alpha') else float(rank),
                  dropout=number('dropout', float, 0.0, 0.5), lr=number('lr', float, 1e-6, 1e-2), epochs=number('epochs', float, 1, 500),
                  accum=number('accum', int, 1, 16), save_every=number('save_every', float, 1, 500), val_every=number('val_every', float, 1, 500),
                  max_tokens=min(24000, max(1500, int(body.get('max_tokens') or system.suggested_max_tokens(card['vram_gb'])))),
                  seed=number('seed', int, 0, 999999),
                  keep_best=bool(DEFAULTS['keep_best'] if body.get('keep_best') is None else body['keep_best']),
                  patience=0.0 if body.get('patience') == 0 else number('patience', float, 1, 500),
                  min_delta=number('min_delta', float, 0.0, 1.0), score_share=share)
    return launch(config)


def start_listen(body):
    """The listening check of one song (listen.py), on a card nothing of this program is using."""
    model = model_state()
    if not model['path']:
        raise ValueError('Choose the model folder')
    if captioner.busy():
        raise ValueError('Captions or lyrics are being written: wait for them to finish, or stop')
    if scores.busy():
        raise ValueError('Scores are being written: wait for them to finish, or stop')
    if listen.busy():
        raise ValueError('A listening check is already running')
    if not system.torch_info().get('cuda'):
        raise ValueError('PyTorch cannot see an NVIDIA graphics card')
    card = free_card()
    if not card:
        raise ValueError('A training is running: the listening check can be made when it has finished')
    start = body.get('start')
    listen.start(str(body.get('path') or '').strip().strip('"'), None if start in (None, '') else float(start),
                 model['path'], free_gb(card), card['uuid'], system.on_card(card['uuid']))
    return system.encoder_state()


def resume_training(body):
    """Go on with a training that was stopped or interrupted: on its own card if that is free, or on another that is."""
    folder, config = jobs.settings(body.get('name') or '')
    if not jobs.resumable(folder):
        raise ValueError('There is nothing to resume this training from')
    if [p for p in flash_lm.check_model_dir(config['model_dir']) if not p.startswith('Missing folder')]:
        raise ValueError('The Flash model folder this training was started with is not there any more')
    if config.get('target') == 'dit' and not paths.encoder_ready(config.get('encoder') if config.get('encoder') in paths.ENCODERS else paths.DEFAULT_ENCODER):
        raise ValueError('The audio encoder this training was started with is not installed')
    if not system.torch_info().get('cuda'):
        raise ValueError('PyTorch cannot see an NVIDIA graphics card')
    own = (config.get('gpu') or {}).get('uuid')
    card = training_card(own if any(c['uuid'] == own and not c['busy'] for c in cards()) else None)
    free = lambda: not next((c['busy'] for c in cards() if c['uuid'] == card['uuid']), None) if card['uuid'] else not jobs.running()
    return jobs.resume(folder.name, dict(uuid=card['uuid'], name=card.get('name')), system.on_card(card['uuid']), free)


class Handler(BaseHTTPRequestHandler):
    server_version = 'LucereTrainer'

    def log_message(self, *a):
        pass

    def reply(self, code, body, kind='application/json'):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def local(self):
        """Only this machine's own page may talk to the server (a web site open in the browser may not)."""
        try:
            host = urlsplit('//' + (self.headers.get('Host') or '')).hostname
        except ValueError:
            return False
        return host in ('127.0.0.1', 'localhost', '::1')

    def allowed(self):
        """Without remote access, the address asked for decides (see local). With it, the address says nothing
        about who is asking, so every request must carry the key, in the cookie the first page sets."""
        if ACCESS['key'] is None:
            return self.local()
        try:
            cookie = SimpleCookie(self.headers.get('Cookie') or '')
        except Exception:
            return False
        given = cookie[COOKIE].value if COOKIE in cookie else ''
        return hmac.compare_digest(given.encode(), ACCESS['key'].encode())

    def refuse(self):
        """Say why, in words someone looking at the answer in a browser can act on."""
        if ACCESS['key'] is None:
            why = ('forbidden: this program answers only on its own computer, at http://127.0.0.1:%d . To reach it '
                   'from another computer or through a cloud address, start it with --remote '
                   '(Linux: bash start.sh --remote) and open the address it prints.' % self.server.server_address[1])
        else:
            why = ('forbidden: this address needs the access key. Open the full address printed in the terminal '
                   'where the program was started: it ends with ?key=...')
        return self.reply(403, dict(error=why))

    def do_GET(self):
        url = urlparse(self.path); path = unquote(url.path)
        if ACCESS['key'] is not None:
            given = parse_qs(url.query).get('key', [''])[0]
            if given and hmac.compare_digest(given.encode(), ACCESS['key'].encode()):
                # the address with the key: keep it in a cookie and show the same page without it in the address
                self.send_response(303)
                self.send_header('Location', './' + path.rsplit('/', 1)[1])
                self.send_header('Set-Cookie', f'{COOKIE}={ACCESS["key"]}; Path=/; HttpOnly; SameSite=Lax')
                self.send_header('Cache-Control', 'no-store')
                self.send_header('Content-Length', '0')
                return self.end_headers()
        if not self.allowed():
            return self.refuse()
        try:
            if path == '/api/state':
                return self.reply(200, state())
            if path == '/api/run':
                name = jobs.safe_name(parse_qs(url.query).get('name', [''])[0])
                run = jobs.summary(paths.RUNS / name, detail=True)
                if not run:
                    return self.reply(404, dict(error='Training not found'))
                run['merges'] = jobs.merge_state(name)
                return self.reply(200, run)
            if path.startswith('/api/listen/'):
                found = listen.file(path.rsplit('/', 1)[1])        # a sound of the last listening check
                if not found:
                    return self.reply(404, dict(error='not found'))
                return self.reply(200, found.read_bytes(), 'audio/wav')
            if path.startswith('/api/'):
                return self.reply(404, dict(error='not found'))
        except Exception as error:
            return self.reply(500, dict(error=str(error)))
        target = (paths.FRONTEND / path.lstrip('/')).resolve()
        if paths.FRONTEND.resolve() not in target.parents or not target.is_file():
            target = paths.FRONTEND / 'index.html'
        if not target.is_file():
            return self.reply(200, '<h1>Interface not built</h1><p>frontend/dist is missing. Run npm install and npm run build in the frontend folder.</p>'.encode(), 'text/html; charset=utf-8')
        kind = mimetypes.guess_type(target.name)[0] or 'application/octet-stream'
        if target.suffix == '.js':
            kind = 'text/javascript'
        self.reply(200, target.read_bytes(), kind + ('; charset=utf-8' if kind.startswith('text/') else ''))

    def do_POST(self):
        if not self.allowed():
            return self.refuse()
        if self.headers.get('X-Lucere-Trainer') != '1':
            return self.reply(403, dict(error='forbidden'))
        path = urlparse(self.path).path
        try:
            body = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
            if path == '/api/settings':
                allowed = {k: body[k] for k in ('model_dir', 'dataset_dir', 'trigger', 'form') if k in body}
                if 'auto_download' in body:
                    allowed['auto_download'] = bool(body['auto_download'])
                if 'encoder' in body:
                    if body['encoder'] not in paths.ENCODERS:
                        raise ValueError('Unknown encoder')
                    allowed['encoder'] = body['encoder']        # a training keeps the one it was started with
                if 'tokenizer' in body:
                    if body['tokenizer'] not in paths.TOKENIZERS:
                        raise ValueError('Unknown tokenizer')
                    if jobs.running():
                        raise ValueError('A training is already running')
                    allowed['tokenizer'] = body['tokenizer']
                paths.save_settings(allowed)
                if 'tokenizer' in allowed or 'encoder' in allowed or allowed.get('auto_download'):
                    system.auto_download()         # what was just chosen starts now, not at the watcher's next look
                return self.reply(200, dict(settings=paths.load_settings(), model=model_state(), tokenizer=system.tokenizer_state()))
            if path == '/api/pick-folder':
                return self.reply(200, dict(path=system.pick_folder(str(body.get('title') or 'Choose a folder'))))
            if path == '/api/scan':
                return self.reply(200, scan(body['folder']))
            if path == '/api/tokenizer/download':
                system.download_tokenizer(str(body.get('id') or paths.selected_tokenizer()))
                return self.reply(200, system.tokenizer_state())
            if path == '/api/encoder/download':
                system.download_encoder(str(body.get('id') or paths.DEFAULT_ENCODER))
                return self.reply(200, system.encoder_state())
            if path == '/api/listen/start':
                return self.reply(200, start_listen(body))
            if path == '/api/hissyfilter/download':
                system.download_hissyfilter()
                return self.reply(200, system.encoder_state())
            if path == '/api/captioner/download':
                system.download_captioner()
                return self.reply(200, system.captioner_state())
            if path == '/api/transcriber/download':
                system.download_transcriber()
                return self.reply(200, system.transcriber_state())
            if path == '/api/scorer/download':
                system.download_scorer()
                return self.reply(200, system.scorer_state())
            if path == '/api/scorer/start':
                return self.reply(200, dict(songs=start_scores(body)))
            if path == '/api/scorer/stop':
                scores.stop()
                return self.reply(200, dict(ok=True))
            if path == '/api/captioner/start':
                return self.reply(200, dict(songs=start_captions(body)))
            if path == '/api/captioner/stop':
                captioner.stop()
                return self.reply(200, dict(ok=True))
            if path == '/api/system/refresh':
                return self.reply(200, system.torch_info(refresh=True))
            if path == '/api/train/start':
                return self.reply(200, dict(name=start_training(body)))
            if path == '/api/train/resume':
                return self.reply(200, dict(name=resume_training(body)))
            if path == '/api/train/forget':
                jobs.forget(body.get('name') or '')
                return self.reply(200, dict(ok=True))
            if path == '/api/train/stop':
                jobs.stop(body.get('name'), force=bool(body.get('force')))
                return self.reply(200, dict(ok=True))
            if path == '/api/train/pause':
                jobs.pause(body.get('name'), bool(body.get('on', True)))
                return self.reply(200, dict(ok=True))
            if path == '/api/merge':
                model = model_state()
                if not model['path'] or [p for p in model['problems'] if not p.startswith('Missing folder')]:
                    raise ValueError('The Flash model folder is not valid')
                jobs.merge(body['run'], body['checkpoint'], body.get('strength', 1.0), model['path'])
                return self.reply(200, dict(ok=True))
            if path == '/api/checkpoint/delete':
                jobs.delete_checkpoint(body['run'], body['file'])
                return self.reply(200, dict(ok=True))
            if path == '/api/model/delete':
                jobs.delete_model(body['run'], body['name'])
                return self.reply(200, dict(ok=True))
            if path == '/api/open':
                system.open_folder(body['path'])
                return self.reply(200, dict(ok=True))
            self.reply(404, dict(error='not found'))
        except ValueError as error:
            self.reply(400, dict(error=str(error)))
        except Exception as error:
            self.reply(500, dict(error=f'{type(error).__name__}: {error}'))


def serve(port, host='127.0.0.1', key=None):
    """key: with remote access, what every request must carry (see Handler.allowed)."""
    ACCESS['key'] = key
    system.watch_downloads()
    return ThreadingHTTPServer((host, port), Handler)
