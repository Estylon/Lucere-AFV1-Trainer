# Lucere AFV1 Trainer

*[Versione italiana](README.it.md)*

A desktop tool with a graphical interface for training a **LoRA** on the [ACE Music](https://acemusic.ai) v1 Flash model from your own songs.

This is an independent community project. It is not made or endorsed by the makers of ACE Music, and it does not include the model.

**Status: beta.** It has been developed and used on one computer (Windows 11, RTX 4090). Expect rough edges, and please report what does not work in the [issues](https://github.com/Estylon/Lucere-AFV1-Trainer/issues).

**Linux support is new.** The Linux installer and the Linux parts of the program have not yet been run by the author through a complete installation and a training. If you try it, please report how it went.

The LoRA acts on Flash's language model, the part that *writes* the song (melody, arrangement, vocal delivery, structure). That is the LoRA that carries a voice and a style. A second, experimental kind of LoRA can be trained on the DiT, the part that turns that writing into sound: see [A LoRA for the DiT](#a-lora-for-the-dit-experimental). The decoder is never touched.

## Requirements

- Windows 10/11, 64-bit, or 64-bit Linux (x86-64) with the NVIDIA driver installed (`nvidia-smi` must work) and `curl`
- An NVIDIA graphics card. Developed and tested on Windows 11 with an RTX 4090 (24 GB) only; with less memory you train on shorter songs (the program suggests the limit)
- About 12 GB of free disk space for the installation, plus about 4 GB for each final model you build (about 6 GB for one built from a DiT LoRA). On Windows, 7.5 GB more for the captioner and 6.2 GB for the transcriber, which are optional; on any system, 3 GB for the score writer, only if you ask for it
- The **ACE Music V1 Flash** model folder (holding `lm`, `dit`, `decoder`). The program does not download it: you point to it

## How to use it

1. Double-click **`Install.bat`** (once). On Linux, open a terminal in the program folder and run `bash install.sh`. It installs, inside the program folder:
   - `uv` (if you do not have it), which fetches Python 3.10 into `.venv`
   - PyTorch with graphics-card support (about 3 GB) and the other libraries

   Nothing else on the computer is changed. To uninstall, delete the folder.
2. Double-click **`Start.bat`** (on Linux: `bash start.sh`). The program window opens. Leave the black console window (on Linux, the terminal) open. If it gets closed during a training, start the program again: a training that is still running is found and shown.
3. **Setup**: choose the Flash model folder. The program downloads by itself what is missing: the selected audio tokenizer (1.7 GB, or 285 MB for the newest; there are three to choose from, see below), then the audio encoder selected in Setup (169 MB; there are two, see [A LoRA for the DiT](#a-lora-for-the-dit-experimental)), which is needed to train a LoRA on the DiT; the third tokenizer always uses the first of the two, AceSpecEncoder V2. Select another tokenizer and that one is downloaded too. On Windows the captioner comes next (6.8 GB; it writes the captions of the songs that have none, see [Songs without a caption](#songs-without-a-caption-the-captioner-windows)) and the transcriber last (6.2 GB; it writes the lyrics of the songs that have none, see [Songs without lyrics](#songs-without-lyrics-the-transcriber-windows)). A box in Setup switches this off; every download also has its own button, which is what tries again after one that failed.
4. **Songs**: choose the dataset folder. If some songs have no caption, on Windows one button has the captioner write them; another has the transcriber write the missing lyrics. An optional third has the scores written (see [Songs with a score](#songs-with-a-score-optional)). For each song decide whether it is trained on, kept for validation, or excluded.
5. **Training**: review the settings (the suggested ones are a good start) and start. While it trains, **Pause and free VRAM** takes the model out of the graphics memory so that you can use the card for something else, and **Reload and continue** takes the training up again from the same step (see below).
6. **Results**: look at the chart and pick a saved LoRA. To generate with it, load the file in [Lucere Frequenza Studio](https://github.com/Estylon/Lucere-Frequenza-Studio) (**Load LoRA**), press **Build model** to get a complete Flash folder with the LoRA merged in, or use its ComfyUI copy (see [Using a LoRA in ComfyUI](#using-a-lora-in-comfyui)).

### On Linux

- **The window.** The program opens in Edge, Chrome or Chromium as a plain window if one of them is installed, otherwise in your default browser.
- **Choosing a folder.** The **Browse…** button uses `zenity` or `kdialog`. Where neither is installed the button is not shown: write or paste the folder's path in the box and press Enter.
- **A machine without a screen** (reached over SSH). The program prints its address instead of opening a window. On your own computer run `ssh -L 49980:127.0.0.1:49980 <user>@<machine>`, then open `http://127.0.0.1:49980` in a browser, written exactly like that (use the port the program printed, if it is another one). Folder paths are written by hand, and "Open folder" is replaced by the folder's path.
- **A cloud machine, or another computer of yours.** Reached through any other address (the one a cloud provider gives for a port, a tunnel, the machine's network address), the program answers `forbidden`: by default it lets in only its own computer. Start it with `bash start.sh --remote`: it then listens on every network address of the machine and prints an address that ends with `?key=...`. Open that address, putting the machine's or the provider's address in place of `127.0.0.1` and keeping `/?key=...` at the end; the browser remembers the key after the first page. Whoever has the key can use the program (choose folders on that machine, start and stop trainings), so do not share the address; the key changes at every start. Over plain `http` the key is not encrypted on the way: prefer the provider's `https` address or the SSH tunnel above. To keep a port of your choice: `bash start.sh 8000 --remote`.
- **Ctrl+C in the terminal, or closing it,** stops the program but not a training that is running: start the program again and it is shown. To stop a training, use its buttons.
- Folder paths in this page are written the Windows way (`data\runs\...`): on Linux read `/` for `\`.

### Pausing a training to free the graphics memory

The program uses the graphics card only while a training runs: with no training in progress it holds no graphics memory at all, and there is nothing to free. During a training, the run's card has two more buttons.

- **Pause and free VRAM**: at the end of the song (or excerpt) it is working on, the training moves the model, the LoRA and the optimizer's state from the graphics memory to the computer's main memory and waits. The graphics memory is then free for other programs, except a few hundred MB that the paused process keeps. Before the training steps begin (while songs are converted or the model loads) the pause is taken note of and happens as soon as the steps start; **Cancel the pause** withdraws it.
- **Reload and continue**: the model goes back to the graphics card and the training goes on from the same step, with the same learning rate and the same chart. Nothing is lost and nothing is repeated. If the graphics memory is still taken by another program, the training stays paused and says so: close that program and press the button again.

A paused training needs main memory instead: about as much as it used on the card (for the language model, the 4 GB of the model and a little more). **Stop and save** and **Stop now** work during a pause too. The time spent in pause is not counted in the speed, in the time left or in the minutes of the training.

### If the computer is turned off during a training

Every five minutes, and at every pause, a training writes its state to disk: the LoRA, the optimizer's memory, the point reached in the learning-rate schedule, the place in the sequences of random numbers and the place in the round of songs. If the computer is turned off, crashes or loses power, at most the last five minutes of work are lost.

Start the program again: the training shows up as **interrupted**, in the Training tab and in Results, with **Resume training**. It goes on from the last state written, with the same songs, the same settings and the same chart, and ends with the same LoRA files it would have made without the interruption. This works for language-model and DiT trainings alike. **Stop and save** also writes the state, so a training stopped with that button can be resumed too; **Stop now** is like turning the computer off.

The state is the file `resume.pt` in the training's folder: about three times the size of a LoRA (about 360 MB at rank 32). It is deleted when the training finishes; for a training you will not resume, **Delete the state** in Results removes it, and the saved LoRAs stay. A training can only go on with the songs it started with: if they have changed (other audio, songs added or removed, a song moved between training and validation) it says so and does not start. If the disk is full the state is not written, the training goes on and the page says so. Trainings started before this version have no state and cannot be resumed.

How close the result is: in our trials a DiT training turned off twice and resumed ended with the very same LoRA as one never interrupted. For the language model the losses in the chart differ by about 0.03%, as much as two uninterrupted trainings with the same settings differ from each other: the graphics card does not always add the numbers in the same order.

### Graphics memory and speed

To learn from a song, the program needs every layer's intermediate results twice. It can keep them, which is fast but takes a lot of memory, or throw them away and compute them again (*gradient checkpointing*). With **Memory and speed** on **Automatic** (Training tab, advanced settings) the choice is made again before every song, from the graphics memory that is free at that moment and the length of the song: as many layers as fit are kept, the others are computed twice. The result is the same; only time and memory change. **Least memory** keeps none.

Measured on an RTX 4090 with Windows 11, the same songs and the same seed:

| | speed | graphics memory |
|---|---|---|
| Language model, previous version | 677 tokens/s | 16.1 GB |
| Language model, least memory | 904 tokens/s | 8.7 GB |
| Language model, automatic | 939 tokens/s | 18.8 GB |
| DiT, previous version (least memory) | 487 frames/s | 3.2 GB |
| DiT, automatic | 727 frames/s | 6.0 GB |

- **For the DiT it makes a real difference, for the language model a small one.** There most of the gain comes from two lighter calculations that are always on. If you use the card for other things while you train the language model, **Least memory** costs you about 4% of the speed and leaves 10 GB more free.
- **Automatic leaves about 2.5 GB free** and looks again every 10 seconds at what other programs are using. If you open a heavy one in the middle of a song, both can slow down a lot until that song is finished; then the training takes as little memory as it can for a while.
- On Linux the choice works from PyTorch's own figures; it has not been tried there.

### More than one graphics card

With several NVIDIA cards, the Training tab asks which one to use. A training works on one card; while it runs you can start another on a free card, with other songs or other settings: open the other folder in the Songs tab, then go back to Training. Each training has its own progress, pause and stop. Captions, lyrics and scores can be written on a free card too, one job at a time. Two cards do not make a single training faster, and their memory is not added up.

This was built and tried on a computer with **one** card, with a second one simulated. If you have two and something does not work, please open an issue.

### What you keep, and what you can delete

The result of a training is the **LoRA file**, named after the training's folder and the epoch (`My-Training_lora-e06.safetensors`): about 120 MB at rank 32, twice that at rank 64. It is the only thing you need to keep.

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

### Using a LoRA in ComfyUI

ComfyUI (v0.49 and later) runs Flash from its own checkpoint, `ace_music_v1_flash_int8_convrot.safetensors`, and reads LoRAs only in its own layout. Turn on **Also save for ComfyUI** (Training, Advanced settings): every LoRA the training saves is then also written, under the same name, into `data\runs\<name>\comfyui\`. Copy it into ComfyUI's `models\loras` folder.

- **A language-model LoRA** goes on the CLIP side: **Load LoRA (Model and CLIP)**, between the checkpoint and **ACE Music Flash Generate Music**; `strength_clip` is its strength. ComfyUI does not add the trigger word: start the caption with it.
- **A DiT LoRA** goes on the MODEL side: **Load LoRA**, between the checkpoint and the sampler.

The two can be chained. The copy holds the same matrices as the LoRA under ComfyUI's names (`backend\comfyui.py`); the file in the training's folder stays as it is, for Lucere Frequenza Studio and **Build model**, and deleting a LoRA in the Results screen deletes its copy too. Tried with ComfyUI v0.49.1: every matrix of both kinds is matched and applied, and songs render with the two loaded. That checkpoint's weights are 8-bit, so ComfyUI rounds them again after adding a LoRA: a small loss that the models built here do not have.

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
| `Song.abc` | score | Optional, in the ABC layout Flash itself writes: see [Songs with a score](#songs-with-a-score-optional) |
| `Song.txt` | caption, then lyrics | The lyrics start at the first `[Section]` line; a `[Lyrics]` line is only a mark and is dropped |

- A suffix after the word is fine: `Song.caption_v2.txt`, `Song.lyrics-final.txt`. When a song has both the plain name and one with a suffix, the plain one is used and the table says so.
- Inside any text file, lines such as `# Caption`, `# Lyrics`, `# Language`, `# BPM`, `# Key` start a part, so one file can carry several things. What comes before the first such line is what the file's name says.
- If a `.json` is there too, it comes first and the text files fill in only what it does not give.
- In the Songs page, open a song to see which file its caption and its lyrics came from.

The length is read from the audio. A song with no caption in any of these files is reported and not used. A lyrics line longer than 200 characters is flagged: it usually means the line breaks were lost.

### Songs without a caption: the captioner (Windows)

On Windows the program can write the missing captions itself. In **Songs**, when some songs of the folder have no caption, a box says how many and offers **Write the missing captions**: a model listens to each of those songs and writes its caption in `Song.caption.txt`, next to the audio. A file that is already there is never replaced, and songs that already have a caption are not touched.

- **What it is.** The ACE-Step Captioner, the model the ACE-Step team labelled the training songs of ACE-Step 1.5 with, in the GGUF conversion `dernet/acestep-captioner-GGUF`. It is run by llama.cpp `b10796` with an audio library built from that version and the three patches of [`koda-dernet/acestep-captioner`](https://github.com/koda-dernet/acestep-captioner). The patches' authors report that with llama.cpp's own library the model is given silence that is not in the song, and describes it.
- **What is downloaded.** 6.8 GB into `vendor\captioner`, by itself after the audio encoder or with its button in Setup: the two model files from Hugging Face, llama.cpp's two official archives for Windows with CUDA, and the audio library from [this repository's releases](https://github.com/Estylon/Lucere-AFV1-Trainer/releases/tag/captioner-engine-b10796-1), where the patches and the build commands are too. Each file comes from a fixed address and is used only if its SHA-256 is the one written in `backend/paths.py`.
- **What it writes.** English prose, about 80 to 120 words in our trial: genre, instruments, voice, how the song develops. The whole song is listened to (the first ten minutes of a longer one). Read the captions before you train: the model can be wrong, and the file can be corrected with any text editor. It does not write lyrics (the transcriber below does), BPM or key.
- **What it costs.** On an RTX 4090 the model loads in about 5 seconds and a song of nearly 4 minutes takes about 2 seconds, with about 8 GB of graphics memory in use, freed when it has finished. On a card with less than 11 GB the program keeps part of the model in main memory, with the settings the conversion's authors measured (slower); we have not tried those. It needs a card where no training is running.
- **What we do not know.** Flash's page does not say what kind of captions it was trained with. Whether captions this long give a better LoRA than a short list of tags is something we have not measured.
- **Linux.** Not available yet: the only build that has been tried is the Windows one.

### Songs without lyrics: the transcriber (Windows)

A song without lyrics is trained as instrumental, even when it is sung. In **Songs**, when some songs have no lyrics, a second box says how many and offers **Write the missing lyrics**: a model listens to each of those songs and writes `Song.lyrics.txt` next to the audio. A file that is already there is never replaced. A song whose `.json` says `"is_instrumental": true` is left alone.

- **What it is.** The ACE-Step Transcriber by the ACE-Step team (MIT), the captioner's twin: the same base model, trained to write lyrics instead of a description. We converted it to the captioner's compact form (two GGUF files, 6.2 GB) with the converter and the quantizer of llama.cpp `b10796`; `backend/convert_transcriber.py` is how. It runs on the engine the captioner installs, so it needs the captioner.
- **What is downloaded.** 6.2 GB into `vendor\captioner\models`, by itself after the captioner or with its button in Setup: the two files of [`Esty/acestep-transcriber-GGUF`](https://huggingface.co/Esty/acestep-transcriber-GGUF) on Hugging Face, where the way they were made and what we measured are written too, with its licence and notice. Each file comes from a fixed revision and is used only if its SHA-256 is the one written in `backend/paths.py`.
- **What it writes.** A `# Languages` line with the language code, then `# Lyrics` with the sections in square brackets (`[Verse 1]`, `[Chorus]`, `[Guitar Solo]`). The trainer reads both, so the song also gets its language. Where it hears no words it writes `[Instrumental]`.
- **When it gets stuck.** This model now and then repeats one passage until it runs out of room (we saw it once in six trial runs, with the uncompressed model). The program notices, asks again up to three times with freer settings, and if it is stuck every time keeps the first answer cut where the repetition starts. The songs this happened to are listed when it has finished: check those first.
- **A stray "n" instead of a line break.** On some songs the model writes the letter "n" at the start of a line where a new line should begin, so whole verses come out as one long line ("n" before words that do not start with it). The program notices (at least three such letters, on long lines), gives the model its own answer back up to the first one with a real line break in its place, and lets it go on from there. In our trial on nine Italian songs, four came out like that; with this correction all four were split into lines with no stray letter left, and the other five came out as before.
- **What it costs.** On an RTX 4090 it loads in about 7 seconds and a song of two and a half to four minutes takes 4 to 6 seconds, with about 8 GB of graphics memory in use, freed at the end. It needs a card where no training is running, and the captioner must have finished.
- **What we saw, and what we do not know.** In our trial on three Japanese songs it recognised the language of all three, but wrote two in Latin letters and one in Japanese script. We had no reference lyrics to compare with, so how many words it gets right is not measured: read the lyrics before you train. It does not write BPM or key.

### Songs with a score (optional)

Flash can work in two ways: from the caption and the lyrics straight to the music, or writing a score first (bars, sections, key, chords, the sung and the played melody, in ABC notation) and then following it. A LoRA trained without scores has only ever seen the first way. With a score next to the songs, part of the training examples show the second way too.

- **Where the scores come from.** A file `Song.abc` next to the audio. You can have them written: in Setup, the last box downloads *SheetSage2-Refined* (3 GB), then in **Songs** one button has it listen to each song without a score and write the file. A file that is already there is never replaced. You can also write or correct the files by hand, as long as they keep Flash's layout: the two voices `V: Vocal` and `V: Ins`, a tempo `Q:1/4=...`, a key `K:`. A file laid out differently is reported in the table and not used.
- **Non-commercial.** The model's weights are released under **CC BY-NC 4.0**. That is why this is the one download that never starts by itself: press its button only if those terms suit you.
- **In the training.** For the language model only. The field **Examples with the score (%)**, 50 in a new training, appears when some of the songs to train on have a score: in that share of their examples the score stands between the plan and the music, exactly where Flash puts it, and the model learns to write it and to follow it. The other examples stay as without scores; 0 switches scores off. A score takes 1,300 to 3,200 tokens in our trial, the room of 1 to 2 minutes of music: in those examples a long song loses more of its ending, and a score that would leave under two fifths of the length to the music is not used. **Held-out songs** in the chart, and the choice of the best LoRA, are measured without scores, so that runs with and without can be compared; two more numbers are shown when a held-out song has a score.
- **How good the scores are.** We tried it on 8 songs made by Flash, whose real score we had: the key was right in all 8, the tempo within 2 BPM, 95% of the chords matched, and in 7 songs 97% or more of the sung notes. In the eighth the voice was taken for an instrument: when a song has lyrics and no sung notes are found, no score is written. On real recordings there is nothing to compare with, and the chords and the tempo can be wrong (a doubled tempo, for one): songs where the program notices something odd are listed at the end.
- **What it costs.** 5 to 10 seconds a song on an RTX 4090 and about 5 GB of graphics memory, freed at the end. It needs a card where no training is running, and the captioner and the transcriber must have finished. Not tried on Linux.
- **What we do not know.** Whether a LoRA trained with scores is better. We have not yet compared two, with and without, on the same songs.

## What training does, briefly

1. Each song is converted into "music tokens" (25 per second), the same language Flash writes music in. The result is cached in `data\cache\tokens`, so this happens once per song and per tokenizer.
2. The model is shown what it would see during a generation (caption, lyrics, a plan with BPM and key) and asked to predict the tokens of the real song. Every mistake nudges the LoRA.
3. **Epochs** (how many times the model goes over all the songs) are set by themselves from the number of songs to train on, as long as **automatic** is ticked next to them: 16 up to 10 songs, then fewer, down to 6 from 22 songs on. In 40 of our trainings with 6 to 31 songs the held-out songs were at their best after about 70 to 120 corrections in all (one per song with **Songs per step** at 1), and after that the model began to memorise; the automatic number stays a little past that point. Typing a number switches automatic off.
4. Every few epochs progress is measured. With **Keep only the best LoRA** (on by default, needs at least one validation song) a LoRA (`<training name>_lora-eNN.safetensors`) is saved only when the held-out songs reach a new best, and the previous one is deleted; switched off, a LoRA is saved every few epochs.
5. With **Stop if no improvement for (epochs)** (6 by default, 0 = off) the training ends early once the held-out songs have not improved by at least the minimum set in the advanced settings (0.01) for that many epochs.

In the chart, **Trained songs** is the error on the songs being trained on; **Held-out songs** is the error on the validation songs. If the first keeps falling while the second rises, the model is memorising the songs: a LoRA from an earlier epoch is the better pick. The final judgement is always by ear.

The LoRA file uses the same layout as the one published by HoppouAI (keys `<layer>/<module>/A|B`, rank and alpha in the metadata).

## The tokenizers

The tokenizer is what turns your songs into the tokens the model learns from. Flash's own has not been released, so the Setup screen offers three made by the community. Select the one new trainings use: it is downloaded by itself when it is not there yet (the others can be downloaded with their button). The tokens of each song are kept separately for each.

| | Flash Audio Tokenizer v1 | WannabeTokenizer V3 |
|---|---|---|
| Made by | HoppouAI | ManyOtherFunctions |
| What it is | WannabeTokenizer V3 retrained on 437 songs written by Flash | Made for YuE2; the first LoRAs for Flash were trained with it |
| Tokens identical to Flash's own, on songs made by Flash | about 22% | 16-17% |
| On real recordings | no difference measured between the two | |
| Licence | ACE Music v1 Flash Community License; research, learning and personal projects only | none stated; built on YuE2 (CC BY-NC 4.0) |

The match figures are the author's (22.8% against 16.0% on 20 songs) and ours (22.0% against 17.4% on 8 songs). On real recordings we compared them by how well Flash's renderer rebuilds the audio from the tokens, on 13 songs: the two scored the same. We have not yet compared, by ear, two LoRAs trained on the same songs with one and the other, so we cannot tell you which gives the better LoRA: Flash Audio Tokenizer v1 is selected by default because it is closer to Flash on Flash's own songs and has a stated licence.

**Flash LM Audio Tokenizer**, also by HoppouAI, is the third choice and works in another way. It is not a separate model: it is Flash's own language model with a LoRA and a small projector (285 MB), and it is not built on YuE2. The audio encoder turns the song into Flash's latent; the language model is shown the song's description and lyrics, then the whole song, and writes all the tokens in one pass. So it needs an audio encoder: always *AceSpecEncoder V2*, the one its author trained it with, whichever is selected for the DiT (169 MB, downloaded with it when missing), and while converting it loads the `lm` part of your Flash model, with the trainer's own code: the official engine is not needed.

- Its author reports 25.3% of tokens identical to Flash's own on their 20 held-out songs and 28.8% on 50 others, against 22.8% and 21.5% for Flash Audio Tokenizer v1. Every song it learned from was made by Flash.
- We have not measured it on real recordings, nor compared by ear a LoRA trained with it: it is there for you to try, and it is not the default.
- It reads each song's description (without the trigger word) and lyrics, so changing them makes that song's tokens be computed again.
- Licence: ACE Music v1 Flash Community License; research, learning and personal projects only.

Each saved LoRA records which tokenizer it was trained with (`tokenizer` in the file's metadata).

## A LoRA for the DiT (experimental)

Flash makes a song in two steps: the language model writes it as music tokens, then the DiT turns those tokens into sound. The Training page lets you choose which of the two a LoRA is for. **Train the language-model LoRA first**: it is the one that changes what you hear most. A DiT LoRA only adjusts how the written song is rendered.

What it needs, on top of the rest:

- **An audio encoder** (Setup page). To teach the DiT, each recording has to be turned into the "latent" the DiT paints, and Flash's own encoder has not been released. Two community encoders are offered; select one in Setup. Each is fetched at a fixed revision whose code was read before being adopted. A training keeps the encoder it was started with (also when resumed), the latents of each are cached apart, and the LoRA's metadata names it.
  - *AceSpecEncoder V2* by romananderson (169 MB, Apache-2.0), the default and the one this program has always used. On 60 songs made by Flash, whose real latents are known, we measured its latents 94% equal to the real ones (R² 0.942).
  - *MS2 Latent Encoder* by mcnameface (164 MB). Its author reports half the error of AceSpecEncoder V2 against the real latents (0.021 against 0.043) and bass notes that stay in tune (0.30 semitones off on average, against 0.53). We measured it on 6 songs made by Flash that it was not trained on: R² 0.972 against 0.938 for AceSpecEncoder V2 on the same songs, and an error of 0.028 against 0.062 on its author's scale. While it encodes it also runs the low part of Flash's decoder, read from your model folder, so the `decoder` folder must be there and it takes about 1 GB more graphics memory. Not built on YuE2.
  - We have not yet compared, by ear, two DiT LoRAs trained on the same songs with one and the other, so we cannot tell you which gives the better LoRA; AceSpecEncoder V2 stays the default.
- The complete `dit` folder of the Flash model (`weights.safetensors`, `config.json`, `tokenizer`).

### Hearing what an encoder keeps

The sound a DiT LoRA learns to make is the latent the encoder wrote, as Flash's own decoder plays it back. In Setup, **Listen before training** shows it: pick a song (any audio file, or one from the Songs page), optionally the second to start from, and press **Listen**. The program takes 20 seconds of it, has every installed encoder turn them into a latent, has Flash's decoder turn each latent back into sound, and puts the versions side by side with the original, all at the same gain, with each one's loudness against the original. It needs the MS2 encoder (its files hold the decoder's code), the `decoder` folder of your model and a graphics card no training is using; on an RTX 4090 it takes about 10 seconds. The files are kept in `data\listen` until the next check.

If *Hissyfilter* is downloaded (Setup, about 1 MB, never downloaded by itself), every encoder also gets a version through it. Hissyfilter, by mcnameface, is a small filter for the sound that comes out of Flash's decoder: it takes off the crunchy hiss of the high frequencies (raspy voices, crackling reverb tails), which its author traced to the decoder itself. It is used only here: the trainer makes no sound of its own, and Hissyfilter changes nothing in a training or in a LoRA. To use it on the songs you generate, it has to run in the program you generate with.

How it trains: each song becomes tokens (as for the other LoRA) and a latent (cached in `data\cache\latents`). The DiT is then shown short excerpts taken at random (12.8 seconds by default), each blended with noise, and asked to recover the real sound from the song's tokens, caption and lyrics: flow matching, the way the model itself was trained. One epoch is as many excerpts as it takes to cover every training song once. With **automatic** ticked, the epochs follow the number of songs to train on: 6 up to 10 songs, 5 up to 20, 4 beyond (in our trainings with 6 to 31 songs the held-out songs were at their best between epoch 3 and 6, a little later with few songs). With the default settings it uses about 6 GB of graphics memory once the songs are converted (about 3 with **Least memory**). On an RTX 4090, 15 songs (4 epochs) took roughly 13 minutes with the previous version, which ran at two thirds of today's speed. The trigger word is not used: the DiT reads the description the language model writes for itself, which never contains it. Give each song with lyrics its `language`: without it the DiT training assumes English.

What to expect, from our own tests (two datasets of 13 and 16 songs, one held-out song each, rank 16):

- The held-out number fell by 15 to 20%, nearly all of it in the first epoch; the following ones added little.
- Rendering the held-out song from its own tokens, the result came out measurably closer to the recording, but only slightly, and about half of that gain was a fixed change of tone and loudness (a little more treble, a little louder, a slightly narrower stereo image).
- By ear, at strength 1 the sound stayed clean and the change was hard to notice; at 2 there were artifacts; at 3 it turned metallic. It did not bring the timbre of a voice by itself.

How to use one: [Lucere Frequenza Studio](https://github.com/Estylon/Lucere-Frequenza-Studio) takes the file in its **Load LoRA** window (list *LoRA for the DiT*): it builds a copy of the `dit` folder with the LoRA merged in (about 6 GB) and restarts its engine on it. ComfyUI loads its copy as it is (see [Using a LoRA in ComfyUI](#using-a-lora-in-comfyui)). For any other program, in the Results page, **Build model** makes a complete Flash folder with the LoRA merged into `dit\weights.safetensors` (about 6 GB; `lm` and `decoder` are links to the originals), to give as the models folder to the program you generate with. A folder holds one merged LoRA: to combine it with a language-model LoRA, load that one as a file in a program that reads the built folder as its model (Lucere Frequenza Studio takes another models folder with `--models "<built folder>"`; we have not tried the two together there yet).

The file is named `<training name>_dit_lora-eNN.safetensors` (about 63 MB at rank 16). Its keys are the names of the adapted tensors in `dit/weights.safetensors` followed by `.A` and `.B`; the metadata says `target: dit`, rank, alpha, and the tokenizer and encoder it was trained with. `backend/flash_dit.py` rebuilds the DiT with stock Transformers layers following the official runtime; on the same inputs its output matched the official engine's to within rounding.

## Limits you should know about

- **The tokenizer is not the official one.** Flash's audio tokenizer has not been released; this program uses one of three community tokenizers that imitate it (see [The tokenizers](#the-tokenizers)). Their tokens are close to the real ones but not identical, so a LoRA can bring some artifacts or a drop in quality, and it picks up style and vocal delivery more readily than the exact timbre of a voice.
- **Long songs.** With 24 GB the suggested limit holds about 7 minutes of a song (5 with 16 GB, 3 with 12 GB); the rest of the track is ignored. The limits suggested for cards under 24 GB come from the memory measured on a 24 GB card, not from trials on those cards.
- **The audio encoder is not the official one either.** A DiT LoRA learns from latents made by a community encoder, which are close to what Flash's own would give but not identical. Part of what such a LoRA learns may be the encoder's own colour.
- **A DiT LoRA is always merged before use.** Flash's engine cannot load one while it runs: Lucere Frequenza Studio merges it into a copy of the `dit` folder by itself, other programs need the folder made by **Build model**, except ComfyUI, which loads the copy made with **Also save for ComfyUI**.
- **One training at a time on each graphics card.**
- **The captioner's captions are a draft.** They are written by a model from the audio alone, and nothing checks them: read them before training. Windows only.
- **The transcriber's lyrics are a draft too.** It can mishear words and can write a language in Latin letters instead of its own script: read them before training. Windows only.
- **Scores are a draft, and new.** They are written by ear by a model, and we have not yet measured whether training with them gives a better LoRA.
- **Deleting a built model.** Two of its three folders (`dit` and `decoder`, or `lm` and `decoder` for a DiT LoRA) are links to your original model. Use the **Delete** button in the Results screen, which removes the links first and never touches the original. If you delete by hand, do it from File Explorer; avoid command-line tools that follow links (such as `rm -rf` in Git Bash), which could delete the originals. On Linux the links are symbolic links, which `rm -r` removes without touching what they point to.
- **Windows and Linux only.** There is no macOS version: the program needs an NVIDIA graphics card. Linux support is new (see the note at the top).

## Licences and fair use

**This program** is licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The licence covers the program only. What you train with it and on is governed by other terms:

- **The model.** [ACE Music](https://acemusic.ai) v1 Flash is under the *ACE Music v1 Flash Community License Agreement*. Every LoRA and every merged model you make here is a "Model Derivative" under that agreement, so its terms apply to them, whatever the licence of this program. The points most relevant to LoRAs:
  - If you share a LoRA or a merged model, include the agreement, say what you changed, and state that it is based on ACE Music v1 Flash with a link to acemusic.ai. Each folder this program builds already contains the agreement, a `NOTICE` and a `README.md` saying what was modified.
  - Its Acceptable Use Policy forbids imitating the voice, name or likeness of a real, identifiable singer or artist without their consent (for a deceased artist, the consent of whoever holds the rights), and forbids infringing other people's rights. A LoRA trained to sound like a specific artist needs that consent.
  - Commercial use is allowed within limits (a revenue threshold, and a separate licence for music-generation services). Read the agreement in your model folder; this summary is not legal advice.
- **The tokenizers.** None is included here; each is downloaded from Hugging Face at a pinned revision, by itself when it is the selected one or when you press its button. All are for non-commercial use:
  - *Flash Audio Tokenizer v1* (`HoppouAI/ACE-Music-v1-Flash-Audio-Tokenizer` on Hugging Face) is released under the ACE Music v1 Flash Community License, and its author shares it for research, learning and personal projects only. It is a fine-tune of WannabeTokenizer V3, so the terms below apply to it as well.
  - *Flash LM Audio Tokenizer* (`HoppouAI/ACE-Music-v1-Flash-LM-Audio-Tokenizer`) is a LoRA and a projector for Flash's own language model: a Model Derivative of ACE Music v1 Flash, released under the same Community License and shared by its author for research, learning and personal projects only. It is not built on YuE2. It reads the audio encoder below.
  - *WannabeTokenizer V3* (`ManyOtherFunctions/Yue2-WannabeTokenizer`) states no licence on its page. It is built on YuE2, whose weights are released under **CC BY-NC 4.0**, so treat it as non-commercial. The small reading code it and Flash Audio Tokenizer v1 run on comes from this repository.
  - Whether these terms reach a LoRA trained on their tokens is not settled; if you plan commercial use, assume they might.
- **The audio encoders and Hissyfilter.** None is included; each is downloaded from Hugging Face at a pinned revision, by itself when it is the selected encoder or when you press its button (Hissyfilter only with its button).
  - *AceSpecEncoder V2* (`romananderson/ACE-Music-V1-Flash-utils`) is released by its author under the Apache License 2.0.
  - *MS2 Latent Encoder* (`mcnameface/ACE-Music-v1-Flash-MS2-Latent-Encoder`) and *Hissyfilter* (`mcnameface/ACE-Music-v1-Flash-hissyfilter`): their code is under the Apache License 2.0, their weights under the ACE Music v1 Flash Community License, and their author shares them for research, learning and personal projects only. The decoder code in the MS2 package is ACE Music's own, under its licence. Both are built on [ACE Music](https://acemusic.ai) v1 Flash; their licences and notices are downloaded with them.
- **The captioner** (Windows). Nothing of it is included; it is downloaded by itself or when you press its button, from fixed addresses and checked against fixed SHA-256 values. The *ACE-Step Captioner* is released by the ACE-Step team under the MIT licence and is a fine-tune of Qwen2.5-Omni-7B by the Qwen team (Apache License 2.0); the GGUF conversion (`dernet/acestep-captioner-GGUF`) is MIT. *llama.cpp* (MIT, the ggml authors) comes from its own official release, whose archives also contain NVIDIA's CUDA runtime libraries, under NVIDIA's terms. The audio library is built by us from llama.cpp and the three MIT patches of `koda-dernet/acestep-captioner` (by Gabriel Arévalo), and published with both licences in this repository's releases. The *ACE-Step Transcriber* (MIT, ACE-Step team, also a fine-tune of Qwen2.5-Omni-7B) is downloaded the same way, in our GGUF conversion (`Esty/acestep-transcriber-GGUF`, MIT).
- **The score writer.** *SheetSage2-Refined* by anime-song is not included, and is downloaded only when you press its button, from fixed revisions on GitHub and Hugging Face, checked against fixed SHA-256 values. Its code is MIT; its weights are **CC BY-NC 4.0**, non-commercial. They are a fine-tune of SheetSage2 and contain MERT-v2-FullSong, both by m-a-p; their licence and notice are downloaded with them.
- **Your songs.** Train only on music you have the rights to use this way.

## Folder layout

```
Install.bat, Start.bat    setup and launch (Windows)
install.sh, start.sh      setup and launch (Linux)
backend\                  local server and training (Python)
frontend\                 interface (React); the built version is in frontend\dist
vendor\                   audio tokenizers, audio encoder, captioner, transcriber and score writer (downloaded by the program)
data\cache\tokens         tokens of the songs already converted
data\cache\latents        latents of the songs already converted (DiT training only), one set per encoder
data\listen               the last listening check (Setup, Listen before training)
data\runs\<name>          one training: config.json, progress.jsonl, <name>_lora-*.safetensors, resume.pt, comfyui\, models\
```

The program listens on `127.0.0.1` only (it cannot be reached from other computers), unless it is started with `--remote` (see "On Linux"; `Start.bat --remote` does the same on Windows). To rebuild the interface after a change: `cd frontend`, then `npm install` and `npm run build`.
