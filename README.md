# Lucere AFV1 Trainer

*[Versione italiana](README.it.md)*

A desktop tool with a graphical interface for training a **LoRA** on the [ACE Music](https://acemusic.ai) v1 Flash model from your own songs.

This is an independent community project. It is not made or endorsed by the makers of ACE Music, and it does not include the model.

**Status: beta.** It has been developed and used on one computer (Windows 11, RTX 4090). Expect rough edges, and please report what does not work in the [issues](https://github.com/Estylon/Lucere-AFV1-Trainer/issues).

The LoRA acts on Flash's language model, the part that *writes* the song (melody, arrangement, vocal delivery, structure). The parts that turn that writing into sound (DiT and decoder) are left untouched.

## Requirements

- Windows 10/11, 64-bit
- An NVIDIA graphics card. Developed and tested on Windows 11 with an RTX 4090 (24 GB) only; with less memory you train on shorter songs (the program suggests the limit)
- About 12 GB of free disk space for the installation, plus about 4 GB for each final model you build
- The **ACE Music V1 Flash** model folder (holding `lm`, `dit`, `decoder`). The program does not download it: you point to it

## How to use it

1. Double-click **`Install.bat`** (once). It installs, inside the program folder:
   - `uv` (if you do not have it), which fetches Python 3.10 into `.venv`
   - PyTorch with graphics-card support (about 3 GB) and the other libraries

   Nothing else on the computer is changed. To uninstall, delete the folder.
2. Double-click **`Start.bat`**. The program window opens. Leave the black console window open. If it gets closed during a training, start the program again: a training that is still running is found and shown.
3. **Setup**: download an audio tokenizer with its button (1.7 GB; there are two to choose from, see below) and choose the Flash model folder.
4. **Songs**: choose the dataset folder. For each song decide whether it is trained on, kept for validation, or excluded.
5. **Training**: review the settings (the suggested ones are a good start) and start.
6. **Results**: look at the chart and pick a saved LoRA. To generate with it, load the file in [Lucere Frequenza Studio](https://github.com/Estylon/Lucere-Frequenza-Studio) (**Load LoRA**), or press **Build model** to get a complete Flash folder with the LoRA merged in.

### What you keep, and what you can delete

The result of a training is the **LoRA file** (`lora-eNN.safetensors`): about 120 MB at rank 32, twice that at rank 64. It is the only thing you need to keep.

[Lucere Frequenza Studio](https://github.com/Estylon/Lucere-Frequenza-Studio) loads the LoRA file as it is and adds its trigger word to the description by itself. The official engine alone cannot load a LoRA on top of the model: for it you build a model with the LoRA merged in. That takes a few seconds and about 4 GB. A built model is disposable: delete it from the Results screen when you are done and build it again when you need it. The saved LoRAs you will not use can be deleted from the same screen; the one closest to the best check on the held-out songs is marked.

### Strength

Strength 1 is the LoRA as trained. Higher values push its effect, but they also make the model drop the lyrics. In our tests (one LoRA, two songs, checked with a speech recogniser) the words held up to about 1.2, from 1.5 the voice drifted into wordless singing, and near 3 songs failed to generate. Raise it in small steps and listen.

The interface is in English by default; Italian can be selected at the bottom of the sidebar.

### Using the model you built

The folder is created under `data\runs\<name>\models\...` and has the same layout as the original model. Give it as the models folder to whatever program you generate with. For the official engine:

```
acemusic serve --models "<program folder>\data\runs\<name>\models\<lora>-x1"
```

Inside, `lm` holds the model with the LoRA merged in; `dit` and `decoder` are links to the originals (they take no space). If you want a quantized version, quantize *after* merging.

## Dataset format

A folder with, for each song, an audio file (`.mp3`, `.wav`, `.flac`, `.ogg`) and its caption and lyrics, either in a `.json` file or in `.txt` files with the same name. With a `.json`:

```
Artist - Song.mp3
Artist - Song.json
```

```json
{
  "caption": "80s funk pop, high male vocal, slap bass, drum machine",
  "lyrics": "[Verse]\nFirst line\nSecond line\n\n[Chorus]\n...",
  "bpm": 117,
  "keyscale": "A minor",
  "timesignature": "4",
  "language": "en"
}
```

| Field | Required | Notes |
|---|---|---|
| `caption` (or `prompt`, `description`, `tags`) | yes | Description of the sound, in English |
| `lyrics` (or `lyric`) | no | Lyrics with the sections in square brackets. Without it the song is treated as instrumental |
| `bpm`, `keyscale` (or `key`), `timesignature`, `language` | no | If missing, that line of the "plan" is left out |
| `is_instrumental` | no | `true` to ignore the lyrics |

### Text files instead of a `.json`

One text file per thing, named after the audio file:

```
Artist - Song.mp3
Artist - Song.caption.txt
Artist - Song.lyrics.txt
```

| File | Read as | Notes |
|---|---|---|
| `Song.caption.txt` (or `.prompt.txt`, `.description.txt`) | caption | |
| `Song.tags.txt` (or `.tag.txt`) | caption | Only when there is no caption file |
| `Song.lyrics.txt` (or `.lyric.txt`, `.testo.txt`) | lyrics | |
| `Song.txt` | caption, then lyrics | The lyrics start at the first `[Section]` line; a `[Lyrics]` line is only a mark and is dropped |

- A suffix after the word is fine: `Song.caption_v2.txt`, `Song.lyrics-final.txt`. When a song has both the plain name and one with a suffix, the plain one is used and the table says so.
- Inside any text file, lines such as `# Caption`, `# Lyrics`, `# Language`, `# BPM`, `# Key` start a part, so one file can carry several things. What comes before the first such line is what the file's name says.
- If a `.json` is there too, it comes first and the text files fill in only what it does not give.
- In the Songs page, open a song to see which file its caption and its lyrics came from.

The length is read from the audio. A song with no caption in any of these files is reported and not used. A lyrics line longer than 200 characters is flagged: it usually means the line breaks were lost.

## What training does, briefly

1. Each song is converted into "music tokens" (25 per second), the same language Flash writes music in. The result is cached in `data\cache\tokens`, so this happens once per song and per tokenizer.
2. The model is shown what it would see during a generation (caption, lyrics, a plan with BPM and key) and asked to predict the tokens of the real song. Every mistake nudges the LoRA.
3. Every few epochs progress is measured. With **Keep only the best LoRA** (on by default, needs at least one validation song) a LoRA (`lora-eNN.safetensors`) is saved only when the held-out songs reach a new best, and the previous one is deleted; switched off, a LoRA is saved every few epochs.
4. With **Stop if no improvement for (epochs)** (6 by default, 0 = off) the training ends early once the held-out songs have not improved by at least the minimum set in the advanced settings (0.01) for that many epochs.

In the chart, **Trained songs** is the error on the songs being trained on; **Held-out songs** is the error on the validation songs. If the first keeps falling while the second rises, the model is memorising the songs: a LoRA from an earlier epoch is the better pick. The final judgement is always by ear.

The LoRA file uses the same layout as the one published by HoppouAI (keys `<layer>/<module>/A|B`, rank and alpha in the metadata).

## The two tokenizers

The tokenizer is what turns your songs into the tokens the model learns from. Flash's own has not been released, so the Setup screen offers two made by the community. Download one or both and select the one new trainings use; the tokens of each song are kept separately for each.

| | Flash Audio Tokenizer v1 | WannabeTokenizer V3 |
|---|---|---|
| Made by | HoppouAI | ManyOtherFunctions |
| What it is | WannabeTokenizer V3 retrained on 437 songs written by Flash | Made for YuE2; the first LoRAs for Flash were trained with it |
| Tokens identical to Flash's own, on songs made by Flash | about 22% | 16-17% |
| On real recordings | no difference measured between the two | |
| Licence | ACE Music v1 Flash Community License; research, learning and personal projects only | none stated; built on YuE2 (CC BY-NC 4.0) |

The match figures are the author's (22.8% against 16.0% on 20 songs) and ours (22.0% against 17.4% on 8 songs). On real recordings we compared them by how well Flash's renderer rebuilds the audio from the tokens, on 13 songs: the two scored the same. We have not yet compared, by ear, two LoRAs trained on the same songs with one and the other, so we cannot tell you which gives the better LoRA: the newer one is selected by default because it is closer to Flash on Flash's own songs and has a stated licence.

Each saved LoRA records which tokenizer it was trained with (`tokenizer` in the file's metadata).

## Limits you should know about

- **The tokenizer is not the official one.** Flash's audio tokenizer has not been released; this program uses one of two community tokenizers that imitate it (see [The two tokenizers](#the-two-tokenizers)). Their tokens are close to the real ones but not identical, so a LoRA can bring some artifacts or a drop in quality, and it picks up style and vocal delivery more readily than the exact timbre of a voice.
- **Long songs.** With 24 GB about 5 minutes of a song fit; the rest of the track is ignored. With less memory the limit is lower. The limits suggested for cards under 24 GB are estimates, not measurements.
- **One training at a time.**
- **Deleting a built model.** Its `dit` and `decoder` are links to your original model. Use the **Delete** button in the Results screen, which removes the links first and never touches the original. If you delete by hand, do it from File Explorer; avoid command-line tools that follow links (such as `rm -rf` in Git Bash), which could delete the originals.
- **Windows only** for now (the installer and the folder picker are Windows-specific).

## Licences and fair use

**This program** is licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The licence covers the program only. What you train with it and on is governed by other terms:

- **The model.** [ACE Music](https://acemusic.ai) v1 Flash is under the *ACE Music v1 Flash Community License Agreement*. Every LoRA and every merged model you make here is a "Model Derivative" under that agreement, so its terms apply to them, whatever the licence of this program. The points most relevant to LoRAs:
  - If you share a LoRA or a merged model, include the agreement, say what you changed, and state that it is based on ACE Music v1 Flash with a link to acemusic.ai. Each folder this program builds already contains the agreement, a `NOTICE` and a `README.md` saying what was modified.
  - Its Acceptable Use Policy forbids imitating the voice, name or likeness of a real, identifiable singer or artist without their consent (for a deceased artist, the consent of whoever holds the rights), and forbids infringing other people's rights. A LoRA trained to sound like a specific artist needs that consent.
  - Commercial use is allowed within limits (a revenue threshold, and a separate licence for music-generation services). Read the agreement in your model folder; this summary is not legal advice.
- **The tokenizers.** Neither is included here; each is downloaded at a pinned revision when you press its button. Both are for non-commercial use:
  - *Flash Audio Tokenizer v1* (`HoppouAI/ACE-Music-v1-Flash-Audio-Tokenizer` on Hugging Face) is released under the ACE Music v1 Flash Community License, and its author shares it for research, learning and personal projects only. It is a fine-tune of WannabeTokenizer V3, so the terms below apply to it as well.
  - *WannabeTokenizer V3* (`ManyOtherFunctions/Yue2-WannabeTokenizer`) states no licence on its page. It is built on YuE2, whose weights are released under **CC BY-NC 4.0**, so treat it as non-commercial. The small reading code both tokenizers run on comes from this repository.
  - Whether these terms reach a LoRA trained on their tokens is not settled; if you plan commercial use, assume they might.
- **Your songs.** Train only on music you have the rights to use this way.

## Folder layout

```
Install.bat, Start.bat    setup and launch
backend\                  local server and training (Python)
frontend\                 interface (React); the built version is in frontend\dist
vendor\                   audio tokenizers (downloaded by the program)
data\cache\tokens         tokens of the songs already converted
data\runs\<name>          one training: config.json, progress.jsonl, lora-*.safetensors, models\
```

The program listens on `127.0.0.1` only (it cannot be reached from other computers). To rebuild the interface after a change: `cd frontend`, then `npm install` and `npm run build`.
