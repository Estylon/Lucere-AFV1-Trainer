# Changelog

All notable changes to Lucere AFV1 Trainer. Dates are YYYY-MM-DD.

## Unreleased

### Added
- **A second audio encoder, MS2 Latent Encoder** by mcnameface (`backend/latents.py`, `backend/paths.py`): Setup now
  lists two encoders for DiT training, *AceSpecEncoder V2* (still the default) and *MS2 Latent Encoder*
  (`mcnameface/ACE-Music-v1-Flash-MS2-Latent-Encoder`, pinned at revision `7c1a07ce`, 164 MB), each with its own
  download button; the selected one is downloaded by itself. MS2 runs the low part of Flash's own decoder while it
  encodes, so it needs the model's `decoder` folder and about 1 GB more graphics memory. A DiT training records the
  encoder in its `config.json` and keeps it when resumed (a resume whose encoder is missing is refused with a reason);
  older runs, and the third tokenizer, always use AceSpecEncoder V2. Latents are cached per encoder (MS2 adds `|ms2`
  to the cache key; AceSpecEncoder V2's keys are unchanged, so its cache stays valid). The LoRA's `encoder` metadata
  names the repository and revision. `encoder` in `POST /api/settings`; `id` in `POST /api/encoder/download`;
  `selected`, `items`, `hissyfilter` and `listen` in the state's `encoder`. Measured on 6 songs made by Flash, whose
  real latents are known: R² 0.972 for MS2 against 0.938 for AceSpecEncoder V2. A two-epoch DiT training with MS2
  on 4 songs ran on an RTX 4090 at 5.8 GB peak.
- **Listen before training** (Setup, `backend/listen.py`): 20 seconds of any song, encoded by every installed encoder
  and played back through Flash's decoder, side by side with the original at one shared gain, with each version's
  loudness against the original. Cut on the song's 1920-sample frame grid (off the grid the decoder rebuilds the high
  frequencies badly). Runs as a helper process on a free card, refused while a training, the captioner or the score
  writer uses it; the WAV files stay in `data/listen` until the next check. `POST /api/listen/start` (`path`, `start`),
  `GET /api/listen/<file>.wav`. Needs MS2, whose package holds the decoder code.
- **Hissyfilter** by mcnameface (`mcnameface/ACE-Music-v1-Flash-hissyfilter`, pinned at `5172166a`, about 1 MB),
  downloaded only with its button in Setup (`POST /api/hissyfilter/download`): a filter for the high-frequency hiss of
  Flash's decoder. Used only in the listening check, as one more version of each encoder; it changes nothing in a
  training or a LoRA. MS2's and Hissyfilter's code is Apache-2.0, their weights are under the ACE Music v1 Flash
  Community License (research, learning and personal projects only).
- **Resume an interrupted training** (`backend/resume.py`): every five minutes, at a pause and at **Stop and save**, a
  training writes `resume.pt` into its run folder (LoRA, optimizer and scheduler state, the Python, CPU and CUDA random
  states, the place in the round of songs, best and patience marks), written to a new file and then moved over the old
  one, so that a computer turned off meanwhile leaves the old one whole. A run left `interrupted` or `stopped` with that
  file shows **Resume training** (Training tab and Results), which starts the worker again on the same folder; the
  check at step 0 is not repeated, events after the step resumed from are left out of the summary, and a LoRA that a
  better one replaced is deleted only once the state on disk no longer names it. The file is deleted when the training
  completes; **Delete the state** removes it by hand. A changed set of songs (checked on their tokens or latents), a
  damaged file or a full disk are told in words. About three times the size of a LoRA. `POST /api/train/resume` and
  `POST /api/train/forget` (`name`); `resumable` (`step`, `epoch`, `mb`), `kept` and `unkept` in a run's summary.
  Tried on an RTX 4090 with six 45-second songs: a DiT training killed twice and resumed, or stopped and resumed, ended
  with a LoRA identical to the uninterrupted one; for the language model the difference (about 0.03 relative on the
  LoRA, under 0.003 on the losses) is the same as between two uninterrupted trainings.
- **Also save for ComfyUI** (advanced settings, off by default): every LoRA a training saves is also written, under
  the same name, into the run's `comfyui/` folder, in the layout ComfyUI's LoRA loaders read (`backend/comfyui.py`):
  a language-model LoRA as `text_encoders.lm.layers.*` (the CLIP side, `strength_clip`), a DiT LoRA as
  `diffusion_model.layers.*` and `diffusion_model.flow_head` (the MODEL side), each matrix as `lora_down`, `lora_up`
  and `alpha`. The same matrices, only renamed; the trainer's own file does not change, and keeping only the best
  and **Delete** remove the copy with it. `comfyui` in `POST /api/train/start`; `comfyui_mb` for each checkpoint and
  `comfyui_folder` in a run's summary. Tried with ComfyUI v0.49.1 and `ace_music_v1_flash_int8_convrot.safetensors`:
  every matrix of both kinds matched (no "lora key not loaded"), each patched weight moved by B·A·alpha/rank, and
  songs rendered with both loaded.
- **More than one graphics card**: Training asks which card to use, and a training can run on each card at the same
  time, each with its own progress, pause and stop. The worker sees only its card (`CUDA_VISIBLE_DEVICES`, by the
  card's uuid). Captions, lyrics and scores go to the first free card. `gpu` (uuid) in `POST /api/train/start`; `name`
  in `/api/train/stop` and `/api/train/pause`, needed only when several are running; `system.gpus` in `GET /api/state`
  replaces `system.gpu`, and `running` is now a list of `{name, gpu}`. Tried with one real card and a simulated second.
- **Gradient checkpointing chosen from the free memory** (`backend/memory.py`): before every song (every 10 seconds for
  the DiT) as many layers as fit in the free graphics memory keep their results instead of computing them twice.
  What a layer takes is measured while it runs; on Windows the memory of other programs is read from `nvidia-smi`,
  because PyTorch does not see it there. 2.5 GB are left free; running out of memory tries the song again with every layer
  checkpointed, and a step over twice as slow as usual makes the next ones use as little as they can. Same losses. On an
  RTX 4090 the DiT goes from 487 to 727 frames/s; the language model gains about 4%. `checkpointing`: `auto` or `full`
  ("Least memory").
- **Captions for the songs that have none** (Windows): in Songs, a box counts the songs without a caption and one
  button has the ACE-Step Captioner listen to each and write `Song.caption.txt` next to the audio. A file that is
  already there is never replaced. The model (GGUF conversion `dernet/acestep-captioner-GGUF`, MIT) is run by
  llama.cpp `b10796` with an audio library built from it and the three patches of `koda-dernet/acestep-captioner`,
  published in this repository's releases (`captioner-engine-b10796-1`, with the patches and the build commands); the
  server is started for the run, on `127.0.0.1` only, and stopped at the end, and on Windows it is tied to the
  program so that it cannot be left running. Downloaded by itself after the audio encoder (6.8 GB), or with its
  button in Setup; every file is checked against a SHA-256 written in `backend/paths.py`. Refused while a training
  runs, and a training is refused while it writes. On an RTX 4090: about 5 seconds to load, about 2 seconds for a
  song of nearly 4 minutes, about 8 GB of graphics memory. The settings for cards under 11 GB are the ones the
  conversion's authors measured and were not tried here. `POST /api/captioner/download`, `/start` (`folder`),
  `/stop`; `captioner` in `GET /api/state`. Not on Linux yet.
- **Lyrics for the songs that have none** (Windows): in Songs, a second box counts the songs without lyrics and one
  button has the ACE-Step Transcriber listen to each and write `Song.lyrics.txt`, with the language, next to the
  audio. A file that is already there is never replaced, and a song where no words are heard gets `[Instrumental]`.
  The model (MIT) was converted by us to GGUF with llama.cpp `b10796` (`backend/convert_transcriber.py`), published
  as `Esty/acestep-transcriber-GGUF` on Hugging Face, and runs on the captioner's engine. Downloaded by itself after
  the captioner (6.2 GB), or with its button in Setup; every file is checked against a SHA-256 written in
  `backend/paths.py`. When the model gets stuck repeating a passage it is asked again with freer settings, up to
  three times, then cut where the repetition starts; those songs are listed at the end. On an RTX 4090: about 7
  seconds to load, 4 to 6 seconds a song, about 8 GB of graphics memory. `POST /api/transcriber/download`;
  `POST /api/captioner/start` takes `what: "lyrics"`; `transcriber` in `GET /api/state`; `needs_lyrics` on each song
  of `/api/scan`.
- **Scores (optional)**: a song can have a score next to it, `Song.abc`, in the ABC layout Flash itself writes. In a
  training of the language model, a share of the examples of those songs (`score_share`, 50% in a new training, 0 =
  off) then carries the score between the plan and the music and says `use_abc: true`, as when Flash is asked for a
  score; checked against the official engine's own prompt on 70 scores written by Flash. Without scores the examples
  are the same as before, token for token. The held-out loss that picks the best LoRA is still measured without scores;
  `held_given_score` and `held_score` are logged next to it.
  One button in Songs has *SheetSage2-Refined* (anime-song) write the missing scores: code MIT, weights **CC BY-NC
  4.0, non-commercial**, so it is downloaded only with its button in Setup (3 GB; every file is checked against a
  SHA-256 written in `backend/paths.py`). On 8 songs made by Flash it matched the key in 8, 95% of the chords and, in
  7, 97% or more of the sung notes; when it does not tell the voice from the instruments no score is written. 5 to 10
  seconds a song and about 5 GB of graphics memory on an RTX 4090. Whether a LoRA trained with scores is better has
  not been measured. `POST /api/scorer/download`, `/start` (`folder`), `/stop`; `scorer` in `GET /api/state`;
  `needs_score` and `score` on each song of `/api/scan`. Not tried on Linux.
- **Linux**: `install.sh` and `start.sh` do what `Install.bat` and `Start.bat` do. On Linux a training runs in a
  session of its own, so Ctrl+C in the terminal, or closing it, stops the program and not the training; a training
  left running is recognised by its start time, read from `/proc`. "Browse…" uses `zenity` or `kdialog` and is left
  out where neither is installed (the path is written by hand); "Open folder" uses `xdg-open`. The window opens in
  Edge, Chrome or Chromium when one is installed; on a machine without a screen the program prints its address and
  how to reach it over SSH. Not yet run through a complete installation and a training on Linux.
- **Remote access** for a cloud machine or another computer of yours: `bash start.sh --remote` (or `Start.bat
  --remote`, or `LUCERE_REMOTE=1`) makes the program listen on every network address and prints an address with a
  random key (`/?key=...`). Only requests that carry the key are let in; the first page stores it in a cookie and
  takes it out of the address. Without `--remote` nothing changes: only the program's own computer gets in.
- **Pause and free VRAM / Reload and continue**: a running training can give the graphics memory back and wait,
  then go on from the same step. The model, the LoRA and the optimizer's state move to main memory during the
  pause; if the card is still full at the reload, the training stays paused and says so. For both kinds of
  training. `POST /api/train/pause` with `on: true` or `false`.
- **LoRA for the DiT (experimental)**: the Training page now asks what to train, the language model (as before)
  or the DiT, the part of Flash that turns the written song into sound. A DiT training converts each song to
  tokens and to a latent, then trains with flow matching on short random excerpts (12.8 s by default; rank 16,
  about 7.5 GB of graphics memory, roughly 13 minutes for 15 songs on an RTX 4090). Keeping the best LoRA, the
  early stop, the chart and "Stop and save" work as for the language model. In our tests its effect on the sound
  was small; the README says what we measured and heard.
- **A third audio tokenizer**: Flash LM Audio Tokenizer by HoppouAI, in Setup next to the other two (285 MB, pinned
  revision). It is Flash's own language model with a LoRA and a small projector, not built on YuE2: the audio
  encoder turns each song into Flash's latent and the model, shown the song's description and lyrics, writes the
  tokens. Choosing it also fetches the audio encoder when missing; converting loads the `lm` part of the Flash
  model with the trainer's own code (`backend/lm_tokenizer.py`), so the official engine is not needed. Not the
  default. A complete training of the language model was run with it on a 24 GB card (16 songs); it has not been
  compared with the other two on real recordings. In that run the longest songs took 12 to 60 seconds each to
  convert instead of about 2, with more graphics memory reserved (32 GB) than the card has; the converter now
  gives the unused memory back after every window. The effect of that change is not measured yet.
- **Downloads start by themselves**: when the program starts, and when another tokenizer is selected, what is
  missing is downloaded without pressing anything: the selected tokenizer, then the audio encoder, one at a
  time, at the same pinned revisions as before. Each thing is tried once by itself; after a failure its button
  in Setup tries again. A box in Setup switches this off (`auto_download` in `POST /api/settings`). The Flash
  model itself is still not downloaded by the program: you point to its folder. The Training page says when
  a download is still running instead of "not installed".
- **Audio encoder**: a download in Setup (AceSpecEncoder V2 by romananderson, Apache-2.0, 169 MB, pinned
  revision), needed for DiT trainings and by the third tokenizer. Latents are cached in `data/cache/latents`.
- **Build model for a DiT LoRA**: a complete Flash folder with the LoRA merged into `dit/weights.safetensors`
  (about 6 GB; `lm` and `decoder` are links). DiT LoRA files are named `<training folder>_dit_lora-eNN.safetensors`
  and say `target: dit` in their metadata.
- `backend/flash_dit.py`: Flash's DiT rebuilt with stock Transformers layers, following the official runtime. On
  the same inputs its text conditions are identical to the official engine's and its output matches to within
  rounding.
- **Keep only the best LoRA** (on by default). With at least one validation song, a LoRA is saved only when the
  held-out songs reach a new best, and the previous best file is deleted: a run ends with a single LoRA. Without
  validation songs, or with the option off, a LoRA is saved every few epochs as before.
- **Early stop**: "Stop if no improvement for (epochs)", 6 by default, 0 = off. The training ends on its own when
  the held-out songs have not improved by at least "Clear improvement (minimum)" (advanced settings, 0.01 by
  default) for that many epochs. The untouched model is the first bar to beat.
- At the end of a run the results say which file is the best LoRA (and, after an early stop, why it stopped).
- **Caption and lyrics from text files**, next to the `.json`: `Song.caption.txt` (also `prompt`, `description`,
  then `tags` / `tag`), `Song.lyrics.txt` (also `lyric`, `testo`), or a plain `Song.txt` with the caption followed
  by the lyrics. A suffix after the word is accepted (`Song.caption_v2.txt`), and `# Lyrics`, `# Language`,
  `# BPM`, `# Key` lines inside a file start a part. A `.json` still comes first; text files fill in the rest.
- The Songs page shows which file each song's caption and lyrics came from, and flags a song with two versions of
  the same file or with a lyrics line over 200 characters (lost line breaks).

### Changed
- **Epochs follow the number of songs** (Training): the Epochs field has an *automatic* box, on by default, and the
  number it shows follows the songs to train on. Language model: 16 up to 10 songs, then fewer (14, 12, 10, 8), down to
  6 from 22 songs on; before, every new training started at 20. DiT: 6 up to 10 songs, 5 up to 20, 4 beyond. The rule
  comes from 40 of our trainings with 6 to 31 songs: the language model was at its best on the held-out songs after
  about 70 to 120 corrections in all (1 song per step), then started to memorise, and the DiT between epoch 3 and 6;
  each number stays a little past that point, so *Keep only the best LoRA* still finds it. Typing a number switches
  automatic off; the summary says when the epochs are automatic. The page sends the number it shows, so the server is
  unchanged apart from `epochs_auto` in the defaults; a form saved before this change starts with automatic on.
- **Training the language model is about a third faster and takes about half the memory** with the same settings (677 to
  904 tokens/s and 16.1 to 8.7 GB reserved on an RTX 4090 with Windows, every layer checkpointed). The attention no
  longer writes down the whole length x length table where PyTorch has no flash attention (its Windows builds), the
  linear attention uses the chunked calculation the DiT training already used, and the output layer works on 256
  tokens at a time. On ten songs the gradients are as close to a double-precision reference as before (1.8% away on
  average, 2.0% before).
- The suggested maximum length is now 12,000 tokens with 24 GB (it was 8,750), 8,750 with 16 GB and 6,000 with 12 GB.
- Two trainings may convert the same song at the same moment: a cache file gets its name only when it is whole.
- Reached through an address that is not its own computer's, the program still answers `forbidden`, and now says
  why and how to get in (`--remote`). `http://[::1]:<port>` counts as its own computer.
- The links inside a built model are made from the full path of the model folder (on Linux a relative path would
  have given links that point nowhere).
- The page takes the names of the install and start files, and its example folder paths, from the system the
  program runs on.
- **LoRA files carry the name of their training**: `<training folder>_lora-e06.safetensors` instead of
  `lora-e06.safetensors`, so a file copied elsewhere still says where it came from. The name keeps to letters,
  digits, `-` and `_` and to 60 characters. Trainings made before keep their files and still work; one of their
  files renamed by hand to the new form is still listed.
- "Stop and save" with "Keep only the best LoRA" on no longer writes a `lora-stopped` file when a best LoRA
  is already saved; it reports which file that is.
- Durations are rounded before being split into minutes and seconds (59.9 s shows as 1:00, not 0:60).

### Fixed
- **Stray "n" in transcribed lyrics**: on some songs the transcriber writes the letter "n" at the start of a line in
  place of a line break, so that whole verses come out on one long line. When that happens (at least three such letters,
  on long lines) it is given its own answer up to the first stray letter, with a real line break there, and goes on
  from there (`backend/captioner.py`).

## 2026-12-13

- Choice of audio tokenizer: Flash Audio Tokenizer v1 next to WannabeTokenizer V3.
- Beta fixes: a training left running is found again, exact tested versions, link to Lucere Frequenza Studio.
- Results: LoRA sizes, safe deletion and strength guidance.
- First release: GUI LoRA trainer for ACE Music v1 Flash.
