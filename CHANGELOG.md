# Changelog

All notable changes to Lucere AFV1 Trainer. Dates are YYYY-MM-DD.

## Unreleased

### Added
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
- "Stop and save" with "Keep only the best LoRA" on no longer writes `lora-stopped.safetensors` when a best LoRA
  is already saved; it reports which file that is.
- Durations are rounded before being split into minutes and seconds (59.9 s shows as 1:00, not 0:60).

## 2026-12-13

- Choice of audio tokenizer: Flash Audio Tokenizer v1 next to WannabeTokenizer V3.
- Beta fixes: a training left running is found again, exact tested versions, link to Lucere Frequenza Studio.
- Results: LoRA sizes, safe deletion and strength guidance.
- First release: GUI LoRA trainer for ACE Music v1 Flash.
