# Lucere AFV1 Trainer

*[English version](README.md)*

Programma con interfaccia grafica per allenare un **LoRA** sul modello [ACE Music](https://acemusic.ai) v1 Flash partendo dalle tue canzoni.

È un progetto indipendente della comunità: non è realizzato né approvato dagli autori di ACE Music e non contiene il modello.

**Stato: beta.** È stato sviluppato e usato su un solo computer (Windows 11, RTX 4090). Aspettati qualche spigolo, e segnala quello che non funziona nelle [issue](https://github.com/Estylon/Lucere-AFV1-Trainer/issues).

Il LoRA agisce sul "modello di linguaggio" di Flash, cioè la parte che *scrive* la canzone (melodia, arrangiamento, modo di cantare, struttura). Le parti che trasformano la scrittura in suono (DiT e decoder) non vengono toccate.

## Cosa serve

- Windows 10/11 a 64 bit
- Scheda video NVIDIA. Sviluppato e provato solo su Windows 11 con una RTX 4090 (24 GB); con meno memoria si allena su canzoni più corte (il programma propone il limite)
- Circa 12 GB liberi su disco per l'installazione, più circa 4 GB per ogni modello finale creato
- La cartella del modello **ACE Music V1 Flash** (con dentro `lm`, `dit`, `decoder`): non viene scaricata dal programma, la indichi tu

## Come si usa

1. Doppio clic su **`Install.bat`** (una volta sola). Installa nella cartella del programma:
   - `uv` (se non c'è già), che scarica Python 3.10 in `.venv`
   - PyTorch con supporto alla scheda video (circa 3 GB) e le altre librerie
   Non modifica nient'altro sul computer. Per disinstallare basta cancellare la cartella.
2. Doppio clic su **`Start.bat`**. Si apre la finestra del programma. La finestra nera va lasciata aperta. Se viene chiusa durante un training, riavvia il programma: un training ancora in corso viene ritrovato e mostrato.
3. **Preparazione**: scarica un tokenizer audio con il suo pulsante (1,7 GB; ce ne sono due tra cui scegliere, vedi sotto) e indica la cartella del modello Flash.
4. **Canzoni**: scegli la cartella del dataset. Per ogni canzone decidi se va studiata, tenuta per verifica o esclusa.
5. **Training**: controlla le impostazioni (quelle proposte vanno bene per iniziare) e avvia.
6. **Risultati**: guarda il grafico e scegli un LoRA salvato. Per generare, carica il file in [Lucere Frequenza Studio](https://github.com/Estylon/Lucere-Frequenza-Studio) (**Carica LoRA**), oppure premi **Crea modello** per ottenere una cartella completa di Flash con il LoRA fuso dentro.

### Cosa conservare e cosa si può cancellare

Il risultato di un training è il **file del LoRA** (`lora-eNN.safetensors`): circa 120 MB a rank 32, il doppio a rank 64. È l'unica cosa da conservare.

[Lucere Frequenza Studio](https://github.com/Estylon/Lucere-Frequenza-Studio) carica il file del LoRA così com'è e aggiunge da solo la sua parola chiave alla descrizione. Il motore ufficiale da solo non sa caricare un LoRA sopra il modello: per quello si crea un modello con il LoRA fuso dentro. Richiede pochi secondi e circa 4 GB. Un modello creato è usa e getta: cancellalo dalla schermata Risultati quando hai finito e ricrealo quando ti serve. Dalla stessa schermata si cancellano i LoRA salvati che non userai; quello più vicino alla verifica migliore sui brani mai studiati è segnalato.

### Intensità

L'intensità 1 è il LoRA così com'è. Valori più alti ne accentuano l'effetto, ma fanno anche perdere il testo. Nelle nostre prove (un LoRA, due brani, controllati con un riconoscitore vocale) le parole hanno retto fino a circa 1,2, da 1,5 la voce scivolava in vocalizzi senza parole e vicino a 3 le canzoni non venivano generate. Alzala a piccoli passi e ascolta.

### Usare il modello creato

La cartella creata si trova in `data\runs\<nome>\models\...` e ha la stessa forma del modello originale. Va indicata come cartella dei modelli al programma con cui generi. Per il motore ufficiale:

```
acemusic serve --models "<cartella del programma>\data\runs\<nome>\models\<lora>-x1.0"
```

Dentro, `lm` contiene il modello con il LoRA fuso; `dit` e `decoder` sono collegamenti agli originali (non occupano spazio). Se poi vuoi una versione quantizzata, quantizza *dopo* la fusione.

## Formato del dataset

Una cartella con, per ogni canzone, un file audio (`.mp3`, `.wav`, `.flac`, `.ogg`) più la sua descrizione e il suo testo, in un file `.json` oppure in file `.txt` con lo stesso nome. Con un `.json`:

```
Artista - Canzone.mp3
Artista - Canzone.json
```

```json
{
  "caption": "Funk pop anni 80, voce maschile acuta, basso slap, batteria elettronica",
  "lyrics": "[Verse]\nPrima riga\nSeconda riga\n\n[Chorus]\n...",
  "bpm": 117,
  "keyscale": "A minor",
  "timesignature": "4",
  "language": "en"
}
```

| Campo | Obbligatorio | Note |
|---|---|---|
| `caption` (oppure `prompt`, `description`, `tags`) | sì | Descrizione del suono, in inglese |
| `lyrics` (oppure `lyric`) | no | Testo con le sezioni tra parentesi quadre. Se manca, la canzone è trattata come strumentale |
| `bpm`, `keyscale` (o `key`), `timesignature`, `language` | no | Se mancano, quella riga del "piano" viene lasciata vuota |
| `is_instrumental` | no | `true` per ignorare il testo |

### File di testo al posto del `.json`

Un file di testo per ogni cosa, con il nome del file audio:

```
Artista - Canzone.mp3
Artista - Canzone.caption.txt
Artista - Canzone.lyrics.txt
```

| File | Letto come | Note |
|---|---|---|
| `Canzone.caption.txt` (oppure `.prompt.txt`, `.description.txt`) | descrizione | |
| `Canzone.tags.txt` (oppure `.tag.txt`) | descrizione | Solo se manca un file di descrizione |
| `Canzone.lyrics.txt` (oppure `.lyric.txt`, `.testo.txt`) | testo | |
| `Canzone.txt` | descrizione, poi testo | Il testo comincia alla prima riga `[Sezione]`; una riga `[Lyrics]` è solo un segnale e viene tolta |

- Dopo la parola può esserci un suffisso: `Canzone.caption_v2.txt`, `Canzone.lyrics-final.txt`. Se una canzone ha sia il nome semplice sia uno con il suffisso, viene usato quello semplice e la tabella lo segnala.
- Dentro qualsiasi file di testo, righe come `# Caption`, `# Lyrics`, `# Language`, `# BPM`, `# Key` aprono una parte, così un solo file può contenere più cose. Ciò che viene prima della prima di queste righe è quello che dice il nome del file.
- Se c'è anche un `.json`, viene prima lui e i file di testo completano solo ciò che manca.
- Nella pagina Canzoni, apri una canzone per vedere da quale file arrivano la descrizione e il testo.

La durata viene letta dall'audio. Una canzone senza descrizione in nessuno di questi file viene segnalata e non usata. Una riga di testo più lunga di 200 caratteri viene segnalata: di solito vuol dire che gli a capo sono andati persi.

## Cosa fa il training, in breve

1. Ogni canzone viene convertita in "token musicali" (25 al secondo), la stessa lingua in cui Flash scrive la musica. Il risultato viene messo da parte in `data\tokens`, quindi si calcola una volta sola.
2. Al modello viene mostrato ciò che vedrebbe durante una generazione (descrizione, testo, piano con BPM e tonalità) e gli si chiede di prevedere i token della canzone vera. A ogni errore il LoRA viene corretto un po'.
3. Ogni tot epoche viene misurato l'andamento. Con **Tieni solo il LoRA migliore** (acceso in partenza, serve almeno una canzone di verifica) un LoRA (`lora-eNN.safetensors`) viene salvato solo quando i brani mai studiati migliorano, e il precedente viene cancellato; spento, viene salvato un LoRA ogni tot epoche.
4. Con **Ferma se non migliora per (epoche)** (6 in partenza, 0 = mai) il training si chiude in anticipo quando i brani mai studiati non migliorano almeno del minimo impostato nelle impostazioni avanzate (0,01) per quelle epoche.

Nel grafico, **Brani studiati** è l'errore sulle canzoni del training; **Brani mai studiati** è l'errore sulle canzoni di verifica. Se il primo scende e il secondo risale, il modello sta imparando le canzoni a memoria: meglio usare un LoRA di un'epoca precedente. Il giudizio finale va comunque dato a orecchio.

Il file del LoRA ha lo stesso formato di quello pubblicato da HoppouAI (chiavi `<strato>/<modulo>/A|B`, rank e alpha nei metadati).

## I due tokenizer

Il tokenizer è ciò che trasforma le tue canzoni nei token che il modello studia. Quello ufficiale di Flash non è stato pubblicato, quindi la schermata Preparazione ne propone due fatti dalla comunità. Scaricane uno o entrambi e seleziona quello che i nuovi training devono usare; i token di ogni canzone sono conservati separatamente per ciascuno.

| | Flash Audio Tokenizer v1 | WannabeTokenizer V3 |
|---|---|---|
| Autore | HoppouAI | ManyOtherFunctions |
| Cos'è | Il WannabeTokenizer V3 riallenato su 437 canzoni scritte da Flash | Nato per YuE2; i primi LoRA per Flash sono stati allenati con questo |
| Token identici a quelli veri di Flash, su canzoni fatte da Flash | circa il 22% | 16-17% |
| Sulle registrazioni reali | nessuna differenza misurata tra i due | |
| Licenza | ACE Music v1 Flash Community License; solo ricerca, studio e progetti personali | non indicata; basato su YuE2 (CC BY-NC 4.0) |

Le percentuali sono dell'autore (22,8% contro 16,0% su 20 canzoni) e nostre (22,0% contro 17,4% su 8 canzoni). Sulle registrazioni reali li abbiamo confrontati misurando quanto bene il motore di Flash ricostruisce l'audio dai token, su 13 brani: i due hanno dato lo stesso risultato. Non abbiamo ancora confrontato a orecchio due LoRA allenati sulle stesse canzoni con l'uno e con l'altro, quindi non sappiamo dirti quale dia il LoRA migliore: quello più recente è selezionato in partenza perché è più vicino a Flash sulle canzoni di Flash e ha una licenza dichiarata.

Ogni LoRA salvato registra con quale tokenizer è stato allenato (`tokenizer` nei metadati del file).

## Limiti da conoscere

- **Il tokenizer non è quello ufficiale.** Il tokenizer audio di Flash non è stato pubblicato; il programma usa uno dei due tokenizer della comunità che lo imitano (vedi [I due tokenizer](#i-due-tokenizer)). I token che producono sono vicini ma non identici a quelli veri, quindi un LoRA può portare qualche artefatto o un calo di qualità, e riproduce stile e modo di cantare più facilmente del timbro esatto di una voce.
- **Canzoni lunghe.** Con 24 GB entrano circa 5 minuti di canzone; il resto del brano viene ignorato. Con meno memoria il limite scende.
- **Un training alla volta.**
- **Cancellare un modello creato.** Le sue cartelle `dit` e `decoder` sono collegamenti al modello originale. Usa il pulsante **Cancella** nella schermata Risultati, che toglie prima i collegamenti e non tocca mai l'originale. Se cancelli a mano, fallo da Esplora file; evita strumenti da riga di comando che seguono i collegamenti (come `rm -rf` in Git Bash), perché potrebbero cancellare gli originali.

## Licenze e uso corretto

**Questo programma** è distribuito con licenza [Apache 2.0](LICENSE). Vedi [NOTICE](NOTICE) e [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). La licenza riguarda solo il programma. Ciò che alleni, e su cosa, segue altre regole:

- **Il modello.** [ACE Music](https://acemusic.ai) v1 Flash ha la *ACE Music v1 Flash Community License Agreement*. Ogni LoRA e ogni modello fuso creato qui è un "Model Derivative" secondo quell'accordo, quindi ne segue le condizioni, qualunque sia la licenza di questo programma. I punti che contano di più per i LoRA:
  - Se condividi un LoRA o un modello fuso, allega l'accordo, indica cosa hai modificato e dichiara che è basato su ACE Music v1 Flash con un link ad acemusic.ai. Ogni cartella creata dal programma contiene già l'accordo, un file `NOTICE` e un `README.md` che dice cosa è stato modificato.
  - Le regole d'uso vietano di imitare voce, nome o immagine di un cantante o artista reale e riconoscibile senza il suo consenso (per un artista scomparso, il consenso di chi ne detiene i diritti) e di violare i diritti altrui. Un LoRA allenato per suonare come un artista preciso richiede quel consenso.
  - L'uso commerciale è permesso entro certi limiti (una soglia di fatturato e una licenza separata per i servizi di generazione musicale). Leggi l'accordo nella cartella del modello: questo riassunto non è una consulenza legale.
- **I tokenizer.** Nessuno dei due è incluso qui; ciascuno viene scaricato a una revisione fissa quando premi il suo pulsante. Entrambi sono per uso non commerciale:
  - *Flash Audio Tokenizer v1* (`HoppouAI/ACE-Music-v1-Flash-Audio-Tokenizer` su Hugging Face) è pubblicato con la ACE Music v1 Flash Community License, e il suo autore lo condivide solo per ricerca, studio e progetti personali. È un riallenamento del WannabeTokenizer V3, quindi valgono anche le condizioni qui sotto.
  - *WannabeTokenizer V3* (`ManyOtherFunctions/Yue2-WannabeTokenizer`) non indica una licenza nella sua pagina. Si basa su YuE2, i cui pesi hanno licenza **CC BY-NC 4.0**: consideralo non commerciale. Il piccolo codice di lettura usato da entrambi i tokenizer viene da questo repository.
  - Se queste condizioni si estendano a un LoRA allenato sui loro token non è stabilito; per un uso commerciale, dai per scontato che possano.
- **Le tue canzoni.** Allena solo su musica che hai il diritto di usare in questo modo.

## Struttura della cartella

```
Install.bat, Start.bat   avvio
backend\                  server locale e training (Python)
frontend\                 interfaccia (React); la versione pronta è in frontend\dist
vendor\                   tokenizer audio (scaricati dal programma)
data\cache\tokens         token delle canzoni già convertite
data\runs\<nome>          un training: config.json, progress.jsonl, lora-*.safetensors, models\
```

Il programma ascolta solo su `127.0.0.1` (non è raggiungibile da altri computer). Per ricostruire l'interfaccia dopo una modifica: `cd frontend`, poi `npm install` e `npm run build`.
