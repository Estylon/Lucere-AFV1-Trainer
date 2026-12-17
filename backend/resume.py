"""A training's state on disk, so that it can go on after the program or the computer was turned off.

<run folder>/resume.pt holds everything a training needs to go on as if it had never stopped: the LoRA, the
optimizer's memory, the learning rate's place in its schedule, the random numbers' place in their sequences and the
point reached in the round of songs. It is written every few minutes, at a pause and at a stop, always as a new file that
then takes the place of the old one, so that a computer turned off meanwhile leaves the old one whole. It is deleted
when the training is completed.
"""
import hashlib, os, time

import numpy as np
import torch

FILE = 'resume.pt'
FORMAT = 1
EVERY = 300                 # seconds of training between two states: what a sudden end can cost


def fingerprint(songs):
    """What the songs sound like to the training, in order. songs: (role, tokens) of each one used."""
    digest = hashlib.sha256()
    for role, codes in songs:
        digest.update(f'{role}|{len(codes)}|'.encode()); digest.update(np.asarray(codes).astype(np.int64).tobytes())
    return digest.hexdigest()


class Keeper:
    """mark() after every step, cheap: it only notes where the training is. write() puts the last mark on disk.

    Between two steps the LoRA and the optimizer do not change, so a mark stays true until the next step is taken."""

    def __init__(self, run, params, opt, sched, songs):
        self.run, self.params, self.opt, self.sched, self.songs = run, params, opt, sched, songs
        self.file = run.folder / FILE
        self.point, self.saved, self.when = None, None, time.time()

    def load(self, rng):
        """Take up the state left by an earlier session. Returns the point it was at, or None if there is no state."""
        if not self.file.is_file():
            return None
        try:
            state = torch.load(self.file, map_location='cpu', weights_only=True)
        except Exception:
            raise RuntimeError('The state of this training cannot be read: the file is damaged. Delete the state; the saved LoRAs stay')
        if state['format'] != FORMAT:
            raise RuntimeError('The state of this training was saved by another version of the program')
        if state['songs'] != self.songs:
            raise RuntimeError('The songs have changed since this training was stopped: it can only go on with the same ones')
        with torch.no_grad():
            if set(state['params']) != set(self.params.keys()):
                raise RuntimeError('The state of this training was saved by another version of the program')
            for key, value in state['params'].items():
                self.params[key].copy_(value)
        self.opt.load_state_dict(state['opt']); self.sched.load_state_dict(state['sched'])
        rng.setstate(state['rng']); torch.set_rng_state(state['cpu']); torch.cuda.set_rng_state(state['cuda'])
        self.point, self.saved, self.when = None, state['point']['step'], time.time()
        return state['point']

    def mark(self, rng, **point):
        self.point = dict(point=point, rng=rng.getstate(), cpu=torch.get_rng_state(), cuda=torch.cuda.get_rng_state())

    def due(self):
        return time.time() - self.when >= EVERY

    def write(self):
        """The state on disk is now the one of the last mark. A full disk is told, and does not end the training."""
        if self.point is None or self.point['point']['step'] == self.saved:
            return
        new = self.file.with_suffix('.tmp')
        step, epoch = self.point['point']['step'], self.point['point']['epoch']
        try:
            with open(new, 'wb') as out:
                torch.save(dict(self.point, format=FORMAT, songs=self.songs, params={k: v.detach() for k, v in self.params.items()},
                                opt=self.opt.state_dict(), sched=self.sched.state_dict()), out)
                out.flush(); os.fsync(out.fileno())     # on the disk for real before it takes the old one's place
            for attempt in range(5):
                try:
                    os.replace(new, self.file)
                    break
                except PermissionError:                  # Windows: an antivirus or a backup is reading it just now
                    if attempt == 4:
                        raise
                    time.sleep(1)
            self.saved = step
            self.run.emit('kept', step=step, epoch=round(epoch, 2))
        except (OSError, RuntimeError) as error:
            self.run.emit('unkept', step=step, message=f'The state to resume from could not be saved: {error}')
            try:
                new.unlink(missing_ok=True)
            except OSError:
                pass
        self.when = time.time()

    def clear(self):
        """The training is completed: there is nothing to go on with."""
        for file in (self.file, self.file.with_suffix('.tmp')):
            try:
                file.unlink(missing_ok=True)
            except OSError:
                pass
