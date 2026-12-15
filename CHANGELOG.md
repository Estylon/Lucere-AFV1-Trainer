# Changelog

All notable changes to Lucere AFV1 Trainer. Dates are YYYY-MM-DD.

## Unreleased

### Added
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

## 2026-12-13

- Choice of audio tokenizer: Flash Audio Tokenizer v1 next to WannabeTokenizer V3.
- Beta fixes: a training left running is found again, exact tested versions, link to Lucere Frequenza Studio.
- Results: LoRA sizes, safe deletion and strength guidance.
- First release: GUI LoRA trainer for ACE Music v1 Flash.
