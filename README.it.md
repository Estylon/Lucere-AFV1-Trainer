# Lucere AFV1 Trainer

*[English version](README.md)*

Programma con interfaccia grafica per allenare un **LoRA** sul modello [ACE Music](https://acemusic.ai) v1 Flash partendo dalle tue canzoni.

È un progetto indipendente della comunità: non è realizzato né approvato dagli autori di ACE Music e non contiene il modello.

**Stato: beta.** È stato sviluppato e usato su un solo computer (Windows 11, RTX 4090). Aspettati qualche spigolo, e segnala quello che non funziona nelle [issue](https://github.com/Estylon/Lucere-AFV1-Trainer/issues).

**Il supporto a Linux è nuovo.** L'installazione per Linux e le parti del programma specifiche per Linux non sono ancora state provate dall'autore con un'installazione completa e un training. Se lo provi, racconta com'è andata.

Il LoRA agisce sul "modello di linguaggio" di Flash, cioè la parte che *scrive* la canzone (melodia, arrangiamento, modo di cantare, struttura). È questo il LoRA che porta una voce e uno stile. Un secondo tipo di LoRA, sperimentale, si può allenare sul DiT, la parte che trasforma la scrittura in suono: vedi [Un LoRA per il DiT](#un-lora-per-il-dit-sperimentale). Il decoder non viene mai toccato.

## Cosa serve

- Windows 10/11 a 64 bit, oppure Linux a 64 bit (x86-64) con il driver NVIDIA installato (`nvidia-smi` deve funzionare) e `curl`
- Scheda video NVIDIA. Sviluppato e provato solo su Windows 11 con una RTX 4090 (24 GB); con meno memoria si allena su canzoni più corte (il programma propone il limite)
- Circa 12 GB liberi su disco per l'installazione, più circa 4 GB per ogni modello finale creato. Su Windows, altri 7,5 GB per il captioner e 6,2 GB per il transcriber, che sono facoltativi; su tutti i sistemi, 3 GB per il programma che scrive gli spartiti, solo se lo chiedi
- La cartella del modello **ACE Music V1 Flash** (con dentro `lm`, `dit`, `decoder`): non viene scaricata dal programma, la indichi tu

## Come si usa

1. Doppio clic su **`Install.bat`** (una volta sola). Su Linux apri un terminale nella cartella del programma ed esegui `bash install.sh`. Installa nella cartella del programma:
   - `uv` (se non c'è già), che scarica Python 3.10 in `.venv`
   - PyTorch con supporto alla scheda video (circa 3 GB) e le altre librerie
   Non modifica nient'altro sul computer. Per disinstallare basta cancellare la cartella.
2. Doppio clic su **`Start.bat`** (su Linux: `bash start.sh`). Si apre la finestra del programma. La finestra nera (su Linux, il terminale) va lasciata aperta. Se viene chiusa durante un training, riavvia il programma: un training ancora in corso viene ritrovato e mostrato.
3. **Preparazione**: indica la cartella del modello Flash. Il programma scarica da solo quello che manca: il tokenizer audio selezionato (1,7 GB, oppure 285 MB per il più recente; ce ne sono tre tra cui scegliere, vedi sotto), poi l'encoder audio selezionato in Preparazione (169 MB; ce ne sono due, vedi [Un LoRA per il DiT](#un-lora-per-il-dit-sperimentale)), che serve per allenare un LoRA sul DiT; il terzo tokenizer usa sempre il primo dei due, AceSpecEncoder V2. Se selezioni un altro tokenizer, viene scaricato anche quello. Su Windows poi arriva il captioner (6,8 GB; scrive la descrizione delle canzoni che non ne hanno, vedi [Canzoni senza descrizione](#canzoni-senza-descrizione-il-captioner-windows)) e per ultimo il transcriber (6,2 GB; scrive il testo delle canzoni che non ne hanno, vedi [Canzoni senza testo](#canzoni-senza-testo-il-transcriber-windows)). Una casella in Preparazione spegne l'automatismo; ogni scaricamento ha comunque il suo pulsante, che è quello che riprova dopo un errore.
4. **Canzoni**: scegli la cartella del dataset. Se alcune canzoni non hanno la descrizione, su Windows un pulsante la fa scrivere al captioner; un altro fa scrivere al transcriber i testi che mancano. Un terzo, facoltativo, fa scrivere gli spartiti (vedi [Canzoni con lo spartito](#canzoni-con-lo-spartito-facoltativo)). Per ogni canzone decidi se va studiata, tenuta per verifica o esclusa.
5. **Training**: controlla le impostazioni (quelle proposte vanno bene per iniziare) e avvia. Durante il training, **Pausa e libera VRAM** toglie il modello dalla memoria della scheda video così puoi usare la scheda per altro, e **Ricarica e riprendi** fa ripartire il training dallo stesso passo (vedi sotto).
6. **Risultati**: guarda il grafico e scegli un LoRA salvato. Per generare, carica il file in [Lucere Frequenza Studio](https://github.com/Estylon/Lucere-Frequenza-Studio) (**Carica LoRA**), premi **Crea modello** per ottenere una cartella completa di Flash con il LoRA fuso dentro, oppure usa la sua copia per ComfyUI (vedi [Usare un LoRA in ComfyUI](#usare-un-lora-in-comfyui)).

### Su Linux

- **La finestra.** Il programma si apre in Edge, Chrome o Chromium come finestra semplice, se uno di questi è installato; altrimenti nel browser predefinito.
- **Scegliere una cartella.** Il pulsante **Sfoglia…** usa `zenity` oppure `kdialog`. Dove non c'è nessuno dei due il pulsante non compare: scrivi o incolla il percorso della cartella nella casella e premi Invio.
- **Una macchina senza schermo** (raggiunta via SSH). Il programma stampa il suo indirizzo invece di aprire una finestra. Sul tuo computer esegui `ssh -L 49980:127.0.0.1:49980 <utente>@<macchina>`, poi apri `http://127.0.0.1:49980` in un browser, scritto proprio così (usa la porta stampata dal programma, se è un'altra). I percorsi delle cartelle si scrivono a mano, e al posto di "Apri cartella" compare il percorso della cartella.
- **Una macchina in cloud, o un altro tuo computer.** Raggiunto da qualunque altro indirizzo (quello che il fornitore cloud dà per una porta, un tunnel, l'indirizzo di rete della macchina), il programma risponde `forbidden`: in partenza fa entrare solo il suo stesso computer. Avvialo con `bash start.sh --remote`: così ascolta su tutti gli indirizzi di rete della macchina e stampa un indirizzo che finisce con `?key=...`. Apri quell'indirizzo mettendo l'indirizzo della macchina o del fornitore al posto di `127.0.0.1` e lasciando `/?key=...` in fondo; dopo la prima pagina il browser ricorda la chiave. Chi ha la chiave può usare il programma (scegliere cartelle su quella macchina, avviare e fermare training), quindi non condividere l'indirizzo; la chiave cambia a ogni avvio. Su `http` semplice la chiave viaggia non cifrata: meglio l'indirizzo `https` del fornitore o il tunnel SSH qui sopra. Per tenere una porta a scelta: `bash start.sh 8000 --remote`.
- **Ctrl+C nel terminale, o la sua chiusura,** ferma il programma ma non un training in corso: riavvia il programma e lo ritrovi. Per fermare un training usa i suoi pulsanti.
- I percorsi in questa pagina sono scritti alla maniera di Windows (`data\runs\...`): su Linux leggi `/` al posto di `\`.

### Mettere in pausa un training per liberare la memoria della scheda video

Il programma usa la scheda video solo mentre un training è in corso: senza training non occupa memoria della scheda, e non c'è niente da liberare. Durante un training, la scheda del training ha due pulsanti in più.

- **Pausa e libera VRAM**: alla fine della canzone (o dell'estratto) su cui sta lavorando, il training sposta il modello, il LoRA e lo stato dell'ottimizzatore dalla memoria della scheda video alla memoria normale del computer e aspetta. La memoria della scheda è allora libera per gli altri programmi, tranne qualche centinaio di MB che il processo in pausa tiene. Prima che partano i passi di training (mentre converte le canzoni o carica il modello) la pausa viene annotata e scatta appena partono i passi; **Annulla la pausa** la ritira.
- **Ricarica e riprendi**: il modello torna sulla scheda video e il training continua dallo stesso passo, con la stessa velocità di apprendimento e lo stesso grafico. Non si perde niente e non si ripete niente. Se la memoria della scheda è ancora occupata da un altro programma, il training resta in pausa e lo dice: chiudi quel programma e premi di nuovo il pulsante.

Un training in pausa occupa invece memoria normale: più o meno quanta ne usava sulla scheda (per il modello di linguaggio, i 4 GB del modello e poco altro). **Ferma e salva** e **Ferma subito** funzionano anche durante la pausa. Il tempo passato in pausa non entra nella velocità, nel tempo rimanente né nei minuti del training.

### Se il computer si spegne durante un training

Ogni cinque minuti, e a ogni pausa, il training scrive il suo stato su disco: il LoRA, la memoria dell'ottimizzatore, il punto raggiunto nell'andamento della velocità di apprendimento, la posizione nelle sequenze di numeri casuali e quella nel giro delle canzoni. Se il computer si spegne, si blocca o va via la corrente, si perdono al massimo gli ultimi cinque minuti di lavoro.

Riavvia il programma: il training compare come **interrotto**, nella scheda Training e in Risultati, con **Riprendi il training**. Riparte dall'ultimo stato scritto, con le stesse canzoni, le stesse impostazioni e lo stesso grafico, e arriva agli stessi file LoRA che avrebbe fatto senza l'interruzione. Vale sia per i training del modello di linguaggio sia per quelli del DiT. Anche **Ferma e salva** scrive lo stato, quindi si può riprendere pure un training fermato con quel pulsante; **Ferma subito** è come spegnere il computer.

Lo stato è il file `resume.pt` nella cartella del training: circa tre volte un LoRA (circa 360 MB a rank 32). Viene cancellato quando il training finisce; per un training che non riprenderai, **Cancella lo stato** in Risultati lo toglie, e i LoRA salvati restano. Un training può continuare solo con le canzoni con cui è partito: se sono cambiate (audio diverso, canzoni aggiunte o tolte, una canzone spostata tra studio e verifica) lo dice e non parte. Se il disco è pieno lo stato non viene scritto, il training continua e la pagina lo segnala. I training avviati prima di questa versione non hanno uno stato e non si possono riprendere.

Quanto torna uguale: nelle nostre prove un training del DiT spento due volte e ripreso è arrivato esattamente allo stesso LoRA di uno mai interrotto. Per il modello di linguaggio i numeri del grafico differiscono di circa lo 0,03%, quanto differiscono tra loro due training non interrotti con le stesse impostazioni: la scheda video non somma i numeri sempre nello stesso ordine.

### Memoria della scheda video e velocità

Per imparare da una canzone il programma ha bisogno due volte dei risultati intermedi di ogni strato del modello. Può tenerli, ed è veloce ma occupa molta memoria, oppure buttarli e ricalcolarli (*gradient checkpointing*). Con **Memoria e velocità** su **Automatico** (scheda Training, impostazioni avanzate) la scelta si ripete prima di ogni canzone, in base alla memoria della scheda libera in quel momento e alla lunghezza del brano: si tengono tutti gli strati che ci stanno, gli altri si calcolano due volte. Il risultato è lo stesso, cambiano solo tempo e memoria. **Meno memoria possibile** non ne tiene nessuno.

Misure su una RTX 4090 con Windows 11, stesse canzoni e stesso seme:

| | velocità | memoria della scheda |
|---|---|---|
| Modello di linguaggio, versione precedente | 677 token/s | 16,1 GB |
| Modello di linguaggio, meno memoria | 904 token/s | 8,7 GB |
| Modello di linguaggio, automatico | 939 token/s | 18,8 GB |
| DiT, versione precedente (meno memoria) | 487 fotogrammi/s | 3,2 GB |
| DiT, automatico | 727 fotogrammi/s | 6,0 GB |

- **Per il DiT la differenza è grande, per il modello di linguaggio è piccola.** Lì quasi tutto il guadagno viene da due calcoli più leggeri, sempre attivi. Se usi la scheda per altro mentre alleni il modello di linguaggio, **Meno memoria possibile** costa circa il 4% della velocità e lascia liberi 10 GB in più.
- **Automatico lascia liberi circa 2,5 GB** e ogni 10 secondi ricontrolla quanta memoria usano gli altri programmi. Se ne apri uno pesante a metà di una canzone, tutti e due possono rallentare molto finché quella canzone non è finita; poi per un po' il training usa meno memoria che può.
- Su Linux la scelta si basa sui dati di PyTorch; lì non è stata provata.

### Più di una scheda video

Con più schede NVIDIA, la scheda Training chiede quale usare. Un training lavora su una sola scheda video; mentre va avanti puoi avviarne un altro su una scheda libera, con altre canzoni o altre impostazioni: apri l'altra cartella nella scheda Canzoni, poi torna a Training. Ogni training ha il suo avanzamento, la sua pausa e il suo arresto. Anche descrizioni, testi e spartiti si possono scrivere su una scheda libera, un lavoro alla volta. Due schede non rendono più veloce un singolo training, e la loro memoria non si somma.

Questa parte è stata scritta e provata su un computer con **una** sola scheda, simulando la seconda. Se ne hai due e qualcosa non funziona, apri una segnalazione.

### Cosa conservare e cosa si può cancellare

Il risultato di un training è il **file del LoRA**, che prende il nome dalla cartella del training e dall'epoca (`Mio-Training_lora-e06.safetensors`): circa 120 MB a rank 32, il doppio a rank 64. È l'unica cosa da conservare.

[Lucere Frequenza Studio](https://github.com/Estylon/Lucere-Frequenza-Studio) carica il file del LoRA così com'è e aggiunge da solo la sua parola chiave alla descrizione. Il motore ufficiale da solo non sa caricare un LoRA sopra il modello: per quello si crea un modello con il LoRA fuso dentro. Richiede pochi secondi e circa 4 GB. Un modello creato è usa e getta: cancellalo dalla schermata Risultati quando hai finito e ricrealo quando ti serve. Dalla stessa schermata si cancellano i LoRA salvati che non userai; quello più vicino alla verifica migliore sui brani mai studiati è segnalato.

### Intensità

L'intensità 1 è il LoRA così com'è. Valori più alti ne accentuano l'effetto, ma fanno anche perdere il testo. Nelle nostre prove (un LoRA, due brani, controllati con un riconoscitore vocale) le parole hanno retto fino a circa 1,2, da 1,5 la voce scivolava in vocalizzi senza parole e vicino a 3 le canzoni non venivano generate. Alzala a piccoli passi e ascolta.

### Usare il modello creato

La cartella creata si trova in `data\runs\<nome>\models\...` e ha la stessa forma del modello originale. Va indicata come cartella dei modelli al programma con cui generi. Per il motore ufficiale:

```
acemusic serve --models "<cartella del programma>\data\runs\<nome>\models\<lora>-x1.0"
```

Dentro, `lm` contiene il modello con il LoRA fuso; `dit` e `decoder` sono collegamenti agli originali (non occupano spazio). Se poi vuoi una versione quantizzata, quantizza *dopo* la fusione.

### Usare un LoRA in ComfyUI

ComfyUI (dalla v0.49) fa girare Flash dal suo checkpoint, `ace_music_v1_flash_int8_convrot.safetensors`, e legge i LoRA solo nel suo formato. Attiva **Salva anche per ComfyUI** (Training, Impostazioni avanzate): ogni LoRA salvato dal training viene allora scritto anche, con lo stesso nome, in `data\runs\<nome>\comfyui\`. Copialo nella cartella `models\loras` di ComfyUI.

- **Un LoRA del modello di linguaggio** va sulla parte CLIP: **Load LoRA (Model and CLIP)**, tra il checkpoint e **ACE Music Flash Generate Music**; `strength_clip` è la sua intensità. ComfyUI non aggiunge la parola chiave: inizia la descrizione con quella.
- **Un LoRA del DiT** va sulla parte MODEL: **Load LoRA**, tra il checkpoint e il sampler.

Si possono usare tutti e due, uno dopo l'altro. La copia contiene le stesse matrici del LoRA con i nomi di ComfyUI (`backend\comfyui.py`); il file nella cartella del training resta com'è, per Lucere Frequenza Studio e **Crea modello**, e cancellando un LoRA dalla schermata Risultati si cancella anche la sua copia. Provato con ComfyUI v0.49.1: ogni matrice di entrambi i tipi viene riconosciuta e applicata, e le canzoni si generano con i due caricati. In quel checkpoint i pesi sono a 8 bit, quindi ComfyUI li arrotonda di nuovo dopo aver aggiunto un LoRA: una piccola perdita che i modelli creati qui non hanno.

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
| `Canzone.abc` | spartito | Facoltativo, nella forma ABC che scrive Flash stesso: vedi [Canzoni con lo spartito](#canzoni-con-lo-spartito-facoltativo) |
| `Canzone.txt` | descrizione, poi testo | Il testo comincia alla prima riga `[Sezione]`; una riga `[Lyrics]` è solo un segnale e viene tolta |

- Dopo la parola può esserci un suffisso: `Canzone.caption_v2.txt`, `Canzone.lyrics-final.txt`. Se una canzone ha sia il nome semplice sia uno con il suffisso, viene usato quello semplice e la tabella lo segnala.
- Dentro qualsiasi file di testo, righe come `# Caption`, `# Lyrics`, `# Language`, `# BPM`, `# Key` aprono una parte, così un solo file può contenere più cose. Ciò che viene prima della prima di queste righe è quello che dice il nome del file.
- Se c'è anche un `.json`, viene prima lui e i file di testo completano solo ciò che manca.
- Nella pagina Canzoni, apri una canzone per vedere da quale file arrivano la descrizione e il testo.

La durata viene letta dall'audio. Una canzone senza descrizione in nessuno di questi file viene segnalata e non usata. Una riga di testo più lunga di 200 caratteri viene segnalata: di solito vuol dire che gli a capo sono andati persi.

### Canzoni senza descrizione: il captioner (Windows)

Su Windows il programma può scrivere da solo le descrizioni che mancano. In **Canzoni**, quando alcune canzoni della cartella non hanno la descrizione, un riquadro dice quante sono e propone **Scrivi le descrizioni mancanti**: un modello ascolta ognuna di quelle canzoni e ne scrive la descrizione in `Song.caption.txt`, accanto all'audio. Un file che c'è già non viene mai sostituito, e le canzoni che hanno già la descrizione non vengono toccate.

- **Che cos'è.** L'ACE-Step Captioner, il modello con cui il team di ACE-Step ha descritto le canzoni del training di ACE-Step 1.5, nella conversione GGUF `dernet/acestep-captioner-GGUF`. Lo fa girare llama.cpp `b10796` con una libreria audio compilata a partire da quella versione e dalle tre patch di [`koda-dernet/acestep-captioner`](https://github.com/koda-dernet/acestep-captioner). Gli autori delle patch riportano che con la libreria originale di llama.cpp al modello arriva un silenzio che nella canzone non c'è, e lui lo descrive.
- **Che cosa viene scaricato.** 6,8 GB in `vendor\captioner`, da solo dopo l'encoder audio oppure con il suo pulsante in Preparazione: i due file del modello da Hugging Face, i due archivi ufficiali di llama.cpp per Windows con CUDA, e la libreria audio dai [rilasci di questo repository](https://github.com/Estylon/Lucere-AFV1-Trainer/releases/tag/captioner-engine-b10796-1), dove ci sono anche le patch e i comandi di compilazione. Ogni file arriva da un indirizzo fisso e viene usato solo se il suo SHA-256 è quello scritto in `backend/paths.py`.
- **Che cosa scrive.** Prosa in inglese, tra 80 e 120 parole circa nella nostra prova: genere, strumenti, voce, come si sviluppa il brano. Viene ascoltata la canzone intera (di una più lunga, i primi dieci minuti). Leggi le descrizioni prima di allenare: il modello può sbagliare, e il file si corregge con un qualsiasi editor di testo. Non scrive il testo (lo fa il transcriber, qui sotto), né BPM e tonalità.
- **Quanto costa.** Su una RTX 4090 il modello si carica in circa 5 secondi e una canzone di quasi 4 minuti richiede circa 2 secondi, con circa 8 GB di memoria video occupati, liberati quando ha finito. Su una scheda con meno di 11 GB il programma tiene parte del modello nella memoria principale, con le impostazioni misurate dagli autori della conversione (più lento); quelle non le abbiamo provate. Serve una scheda video senza training in corso.
- **Che cosa non sappiamo.** La pagina di Flash non dice con che tipo di descrizioni è stato allenato. Se descrizioni così lunghe diano un LoRA migliore di una breve lista di tag non l'abbiamo misurato.
- **Linux.** Non ancora disponibile: l'unica versione provata è quella per Windows.

### Canzoni senza testo: il transcriber (Windows)

Una canzone senza testo viene studiata come strumentale, anche se è cantata. In **Canzoni**, quando alcune canzoni non hanno il testo, un secondo riquadro dice quante sono e propone **Scrivi i testi mancanti**: un modello ascolta ognuna di quelle canzoni e scrive `Song.lyrics.txt` accanto all'audio. Un file che c'è già non viene mai sostituito. Una canzone il cui `.json` dice `"is_instrumental": true` viene lasciata stare.

- **Che cos'è.** L'ACE-Step Transcriber del team di ACE-Step (MIT), il gemello del captioner: lo stesso modello di base, allenato a scrivere il testo invece della descrizione. L'abbiamo convertito nella forma compatta del captioner (due file GGUF, 6,2 GB) con il convertitore e il quantizzatore di llama.cpp `b10796`; `backend/convert_transcriber.py` è il modo in cui l'abbiamo fatto. Gira sul motore che installa il captioner, quindi serve il captioner.
- **Che cosa viene scaricato.** 6,2 GB in `vendor\captioner\models`, da solo dopo il captioner oppure con il suo pulsante in Preparazione: i due file di [`Esty/acestep-transcriber-GGUF`](https://huggingface.co/Esty/acestep-transcriber-GGUF) su Hugging Face, dove sono scritti anche il modo in cui sono stati fatti e quello che abbiamo misurato, con licenza e nota di attribuzione. Ogni file arriva da una revisione fissa e viene usato solo se il suo SHA-256 è quello scritto in `backend/paths.py`.
- **Che cosa scrive.** Una riga `# Languages` con il codice della lingua, poi `# Lyrics` con le sezioni tra parentesi quadre (`[Verse 1]`, `[Chorus]`, `[Guitar Solo]`). Il trainer legge entrambe, quindi la canzone riceve anche la lingua. Dove non sente parole scrive `[Instrumental]`.
- **Quando si incanta.** Ogni tanto questo modello ripete lo stesso passaggio finché non finisce lo spazio (l'abbiamo visto una volta su sei prove, con il modello non compresso). Il programma se ne accorge, lo richiede fino a tre volte con impostazioni più libere, e se si incanta ogni volta tiene la prima risposta tagliata dove comincia la ripetizione. Le canzoni a cui è successo vengono elencate alla fine: controlla quelle per prime.
- **Una "n" al posto dell'a capo.** Su alcune canzoni il modello scrive la lettera "n" all'inizio di una riga dove dovrebbe andare a capo, così strofe intere escono su una sola riga lunga (con una "n" davanti a parole che non cominciano così). Il programma se ne accorge (almeno tre di queste lettere, su righe lunghe), ridà al modello la sua stessa risposta fino alla prima di esse con un vero a capo al suo posto, e lo lascia continuare da lì. Nella nostra prova su nove canzoni italiane, quattro venivano così; con questa correzione tutte e quattro sono andate a capo come si deve, senza lettere in più, e le altre cinque sono uscite come prima.
- **Quanto costa.** Su una RTX 4090 si carica in circa 7 secondi e una canzone tra due minuti e mezzo e quattro richiede da 4 a 6 secondi, con circa 8 GB di memoria video occupati, liberati alla fine. Serve una scheda video senza training in corso, e il captioner deve aver finito.
- **Che cosa abbiamo visto, e che cosa non sappiamo.** Nella nostra prova su tre canzoni giapponesi ha riconosciuto la lingua di tutte e tre, ma ne ha scritte due in lettere latine e una in scrittura giapponese. Non avevamo i testi veri con cui confrontare, quindi quante parole azzecchi non è misurato: leggi i testi prima di allenare. Non scrive BPM né tonalità.

### Canzoni con lo spartito (facoltativo)

Flash sa lavorare in due modi: dalla descrizione e dal testo direttamente alla musica, oppure scrivendo prima uno spartito (battute, sezioni, tonalità, accordi, melodia cantata e suonata, in notazione ABC) e poi seguendolo. Un LoRA allenato senza spartiti ha visto solo il primo modo. Con uno spartito accanto alle canzoni, una parte degli esempi del training mostra anche il secondo.

- **Da dove arrivano gli spartiti.** Da un file `Canzone.abc` accanto all'audio. Puoi farli scrivere: in Preparazione l'ultimo riquadro scarica *SheetSage2-Refined* (3 GB), poi in **Canzoni** un pulsante gli fa ascoltare ogni canzone senza spartito e scrivere il file. Un file che c'è già non viene mai sostituito. Puoi anche scrivere o correggere i file a mano, purché restino nella forma di Flash: le due voci `V: Vocal` e `V: Ins`, un tempo `Q:1/4=...`, una tonalità `K:`. Un file fatto in modo diverso viene segnalato nella tabella e non usato.
- **Uso non commerciale.** I pesi del modello hanno licenza **CC BY-NC 4.0**. Per questo è l'unico scaricamento che non parte mai da solo: premi il suo pulsante solo se quelle condizioni ti vanno bene.
- **Nel training.** Solo per il modello di linguaggio. Il campo **Esempi con lo spartito (%)**, 50 in un training nuovo, compare quando alcune delle canzoni da studiare hanno lo spartito: in quella parte dei loro esempi lo spartito sta fra il piano e la musica, esattamente dove lo mette Flash, e il modello impara a scriverlo e a seguirlo. Gli altri esempi restano come senza spartiti; 0 li spegne. Nella nostra prova uno spartito occupava da 1.300 a 3.200 token, il posto di 1-2 minuti di musica: in quegli esempi una canzone lunga perde più finale, e uno spartito che lascerebbe alla musica meno di due quinti della lunghezza non viene usato. I **Brani mai studiati** del grafico, e la scelta del LoRA migliore, si misurano senza spartiti, così i training con e senza si possono confrontare; quando una canzone di verifica ha lo spartito compaiono altri due numeri.
- **Quanto sono buoni gli spartiti.** L'abbiamo provato su 8 canzoni fatte da Flash, di cui avevamo lo spartito vero: tonalità giusta in tutte e 8, tempo entro 2 BPM, 95% degli accordi uguali e, in 7 canzoni, almeno il 97% delle note cantate. Nell'ottava la voce è stata presa per uno strumento: quando una canzone ha il testo e non si trovano note cantate, lo spartito non viene scritto. Sulle registrazioni reali non c'è niente con cui confrontare, e accordi e tempo possono essere sbagliati (per esempio un tempo raddoppiato): le canzoni in cui il programma nota qualcosa di strano sono elencate alla fine.
- **Quanto costa.** Da 5 a 10 secondi a canzone su una RTX 4090 e circa 5 GB di memoria video, liberata alla fine. Serve una scheda video senza training in corso, e il captioner e il transcriber devono aver finito. Non provato su Linux.
- **Quello che non sappiamo.** Se un LoRA allenato con gli spartiti sia migliore. Non ne abbiamo ancora confrontati due, con e senza, sulle stesse canzoni.

## Cosa fa il training, in breve

1. Ogni canzone viene convertita in "token musicali" (25 al secondo), la stessa lingua in cui Flash scrive la musica. Il risultato viene messo da parte in `data\tokens`, quindi si calcola una volta sola.
2. Al modello viene mostrato ciò che vedrebbe durante una generazione (descrizione, testo, piano con BPM e tonalità) e gli si chiede di prevedere i token della canzone vera. A ogni errore il LoRA viene corretto un po'.
3. Le **Epoche** (quante volte il modello ripassa tutte le canzoni) si impostano da sole in base al numero di canzoni da studiare, finché accanto è spuntato **automatico**: 16 fino a 10 canzoni, poi meno, fino a 6 da 22 canzoni in su. In 40 nostri training con 6-31 canzoni i brani mai studiati erano al meglio dopo circa 70-120 correzioni in tutto (una per canzone con **Canzoni per passo** a 1), e da lì il modello cominciava a imparare a memoria; il numero automatico sta un po' oltre quel punto. Se scrivi un numero, l'automatico si spegne.
4. Ogni tot epoche viene misurato l'andamento. Con **Tieni solo il LoRA migliore** (acceso in partenza, serve almeno una canzone di verifica) un LoRA (`<nome del training>_lora-eNN.safetensors`) viene salvato solo quando i brani mai studiati migliorano, e il precedente viene cancellato; spento, viene salvato un LoRA ogni tot epoche.
5. Con **Ferma se non migliora per (epoche)** (6 in partenza, 0 = mai) il training si chiude in anticipo quando i brani mai studiati non migliorano almeno del minimo impostato nelle impostazioni avanzate (0,01) per quelle epoche.

Nel grafico, **Brani studiati** è l'errore sulle canzoni del training; **Brani mai studiati** è l'errore sulle canzoni di verifica. Se il primo scende e il secondo risale, il modello sta imparando le canzoni a memoria: meglio usare un LoRA di un'epoca precedente. Il giudizio finale va comunque dato a orecchio.

Il file del LoRA ha lo stesso formato di quello pubblicato da HoppouAI (chiavi `<strato>/<modulo>/A|B`, rank e alpha nei metadati).

## I tokenizer

Il tokenizer è ciò che trasforma le tue canzoni nei token che il modello studia. Quello ufficiale di Flash non è stato pubblicato, quindi la schermata Preparazione ne propone tre fatti dalla comunità. Seleziona quello che i nuovi training devono usare: se non c'è ancora viene scaricato da solo (gli altri si possono scaricare con il loro pulsante). I token di ogni canzone sono conservati separatamente per ciascuno.

| | Flash Audio Tokenizer v1 | WannabeTokenizer V3 |
|---|---|---|
| Autore | HoppouAI | ManyOtherFunctions |
| Cos'è | Il WannabeTokenizer V3 riallenato su 437 canzoni scritte da Flash | Nato per YuE2; i primi LoRA per Flash sono stati allenati con questo |
| Token identici a quelli veri di Flash, su canzoni fatte da Flash | circa il 22% | 16-17% |
| Sulle registrazioni reali | nessuna differenza misurata tra i due | |
| Licenza | ACE Music v1 Flash Community License; solo ricerca, studio e progetti personali | non indicata; basato su YuE2 (CC BY-NC 4.0) |

Le percentuali sono dell'autore (22,8% contro 16,0% su 20 canzoni) e nostre (22,0% contro 17,4% su 8 canzoni). Sulle registrazioni reali li abbiamo confrontati misurando quanto bene il motore di Flash ricostruisce l'audio dai token, su 13 brani: i due hanno dato lo stesso risultato. Non abbiamo ancora confrontato a orecchio due LoRA allenati sulle stesse canzoni con l'uno e con l'altro, quindi non sappiamo dirti quale dia il LoRA migliore: il Flash Audio Tokenizer v1 è selezionato in partenza perché è più vicino a Flash sulle canzoni di Flash e ha una licenza dichiarata.

Il **Flash LM Audio Tokenizer**, sempre di HoppouAI, è la terza scelta e funziona in un altro modo. Non è un modello a parte: è il modello linguistico di Flash stesso con un LoRA e un piccolo adattatore (285 MB), e non si basa su YuE2. L'encoder audio trasforma la canzone nel latente di Flash; al modello linguistico vengono mostrati la descrizione e il testo della canzone, poi la canzone intera, e lui scrive tutti i token in un solo passaggio. Per questo gli serve un encoder audio: sempre *AceSpecEncoder V2*, quello con cui l'ha allenato il suo autore, qualunque sia quello selezionato per il DiT (169 MB, scaricato insieme se manca), e mentre converte carica la parte `lm` del tuo modello di Flash, con il codice del programma: il motore ufficiale non serve.

- Il suo autore riporta il 25,3% di token identici a quelli veri di Flash sulle sue 20 canzoni tenute da parte e il 28,8% su altre 50, contro il 22,8% e il 21,5% del Flash Audio Tokenizer v1. Tutte le canzoni da cui ha imparato sono fatte da Flash.
- Non l'abbiamo misurato sulle registrazioni reali, né abbiamo confrontato a orecchio un LoRA allenato con questo: è lì perché tu lo possa provare, e non è quello selezionato in partenza.
- Legge la descrizione (senza parola chiave) e il testo di ogni canzone: se li cambi, i token di quella canzone vengono ricalcolati.
- Licenza: ACE Music v1 Flash Community License; solo ricerca, studio e progetti personali.

Ogni LoRA salvato registra con quale tokenizer è stato allenato (`tokenizer` nei metadati del file).

## Un LoRA per il DiT (sperimentale)

Flash crea una canzone in due passi: il modello di linguaggio la scrive come token musicali, poi il DiT trasforma quei token in suono. Nella pagina Training scegli per quale dei due è il LoRA. **Allena prima il LoRA del modello di linguaggio**: è quello che cambia di più ciò che senti. Un LoRA del DiT ritocca soltanto il modo in cui la canzone scritta viene resa in suono.

Cosa serve, oltre al resto:

- **Un encoder audio** (pagina Preparazione). Per insegnare al DiT, ogni registrazione va trasformata nel "latente" che il DiT dipinge, e l'encoder ufficiale di Flash non è stato pubblicato. Ci sono due encoder della comunità; scegline uno in Preparazione. Ognuno viene scaricato a una revisione fissa, il cui codice è stato letto prima di adottarlo. Un training tiene l'encoder con cui è partito (anche quando riprende), i latenti di ciascuno sono conservati a parte, e i metadati del LoRA lo indicano.
  - *AceSpecEncoder V2* di romananderson (169 MB, Apache-2.0), quello predefinito e quello che il programma ha sempre usato. Su 60 canzoni fatte da Flash, di cui si conoscono i latenti veri, abbiamo misurato i suoi latenti uguali al 94% a quelli veri (R² 0,942).
  - *MS2 Latent Encoder* di mcnameface (164 MB). Il suo autore riporta metà dell'errore di AceSpecEncoder V2 rispetto ai latenti veri (0,021 contro 0,043) e note del basso che restano intonate (0,30 semitoni di scarto in media, contro 0,53). Noi l'abbiamo misurato su 6 canzoni fatte da Flash su cui non è stato allenato: R² 0,972 contro 0,938 di AceSpecEncoder V2 sulle stesse canzoni, e un errore di 0,028 contro 0,062 sulla scala del suo autore. Mentre converte fa girare anche la parte bassa del decoder di Flash, letta dalla cartella del tuo modello, quindi la cartella `decoder` deve esserci e occupa circa 1 GB in più di memoria video. Non si basa su YuE2.
  - Non abbiamo ancora confrontato a orecchio due LoRA del DiT allenati sulle stesse canzoni con l'uno e con l'altro, quindi non possiamo dirti quale dia il LoRA migliore; AceSpecEncoder V2 resta quello predefinito.
- La cartella `dit` completa del modello Flash (`weights.safetensors`, `config.json`, `tokenizer`).

### Sentire che cosa tiene un encoder

Il suono che un LoRA del DiT impara a fare è il latente scritto dall'encoder, così come lo risuona il decoder di Flash. In Preparazione, **Ascolta prima di allenare** te lo fa sentire: scegli una canzone (un file audio qualsiasi, o una della pagina Canzoni), se vuoi il secondo da cui partire, e premi **Ascolta**. Il programma ne prende 20 secondi, li fa trasformare in latente da ogni encoder installato, fa ritrasformare ogni latente in suono dal decoder di Flash e mette le versioni una accanto all'altra con l'originale, tutte con lo stesso guadagno, con il volume di ciascuna rispetto all'originale. Servono l'encoder MS2 (i suoi file contengono il codice del decoder), la cartella `decoder` del tuo modello e una scheda video che nessun training stia usando; su una RTX 4090 ci vogliono circa 10 secondi. I file restano in `data\listen` fino alla prova successiva.

Se *Hissyfilter* è scaricato (Preparazione, circa 1 MB, mai scaricato da solo), ogni encoder ha anche una versione passata da lì. Hissyfilter, di mcnameface, è un piccolo filtro per il suono che esce dal decoder di Flash: toglie il fruscio croccante degli acuti (voci raspose, code di riverbero che scricchiolano), che il suo autore ha ricondotto al decoder stesso. Si usa solo qui: il trainer non produce suono, e Hissyfilter non cambia niente in un training né in un LoRA. Per usarlo sulle canzoni che generi, deve girare nel programma con cui generi.

Come si allena: ogni canzone diventa token (come per l'altro LoRA) e un latente (conservato in `data\cache\latents`). Al DiT vengono poi mostrati brevi estratti presi a caso (12,8 secondi se non cambi nulla), ciascuno mescolato a del rumore, e gli si chiede di ritrovare il suono vero a partire da token, descrizione e testo della canzone: flow matching, lo stesso modo in cui è stato allenato il modello. Un'epoca sono tanti estratti quanti ne servono per coprire una volta ogni canzone da studiare. Con **automatico** spuntato, le epoche seguono il numero di canzoni da studiare: 6 fino a 10 canzoni, 5 fino a 20, 4 oltre (nei nostri training con 6-31 canzoni i brani mai studiati erano al meglio tra l'epoca 3 e la 6, un po' più tardi con poche canzoni). Con le impostazioni proposte usa circa 6 GB di memoria video una volta convertite le canzoni (circa 3 con **Meno memoria possibile**). Su una RTX 4090, 15 canzoni (4 epoche) hanno richiesto più o meno 13 minuti con la versione precedente, che andava a due terzi della velocità di oggi. La parola chiave non viene usata: il DiT legge la descrizione che il modello di linguaggio scrive per sé, e quella non la contiene mai. Indica per ogni canzone con testo la sua `language`: senza, il training del DiT assume l'inglese.

Cosa aspettarsi, dalle nostre prove (due dataset da 13 e 16 canzoni, una canzone di verifica ciascuno, rank 16):

- Il numero dei brani mai studiati è sceso del 15-20%, quasi tutto nella prima epoca; le successive hanno aggiunto poco.
- Rendendo in suono la canzone di verifica a partire dai suoi stessi token, il risultato è venuto più vicino alla registrazione in modo misurabile, ma di poco, e circa metà di quel guadagno era un cambio fisso di tono e volume (un po' più di acuti, un po' più forte, un'immagine stereo leggermente più stretta).
- All'ascolto, a intensità 1 il suono è rimasto pulito e il cambiamento era difficile da notare; a 2 c'erano artefatti; a 3 è diventato metallico. Da solo non ha portato il timbro di una voce.

Come si usa: [Lucere Frequenza Studio](https://github.com/Estylon/Lucere-Frequenza-Studio) prende il file nella finestra **Carica LoRA** (elenco *LoRA per il DiT*): crea una copia della cartella `dit` con il LoRA fuso dentro (circa 6 GB) e riavvia il motore su quella. ComfyUI carica la sua copia così com'è (vedi [Usare un LoRA in ComfyUI](#usare-un-lora-in-comfyui)). Per qualsiasi altro programma, nella pagina Risultati, **Crea modello** produce una cartella Flash completa con il LoRA fuso dentro `dit\weights.safetensors` (circa 6 GB; `lm` e `decoder` sono collegamenti agli originali), da indicare come cartella dei modelli al programma con cui generi. Una cartella contiene un solo LoRA fuso: per unirlo a un LoRA del modello di linguaggio, carica quello come file in un programma che usa la cartella creata come modello (Lucere Frequenza Studio accetta un'altra cartella dei modelli con `--models "<cartella creata>"`; non abbiamo ancora provato le due cose insieme lì).

Il file si chiama `<nome del training>_dit_lora-eNN.safetensors` (circa 63 MB a rank 16). Le sue chiavi sono i nomi dei tensori modificati in `dit/weights.safetensors` seguiti da `.A` e `.B`; i metadati indicano `target: dit`, rank, alpha, e il tokenizer e l'encoder con cui è stato allenato. `backend/flash_dit.py` ricostruisce il DiT con i livelli standard di Transformers seguendo il motore ufficiale; sugli stessi ingressi il suo risultato ha coinciso con quello del motore ufficiale a meno degli arrotondamenti.

## Limiti da conoscere

- **Il tokenizer non è quello ufficiale.** Il tokenizer audio di Flash non è stato pubblicato; il programma usa uno dei tre tokenizer della comunità che lo imitano (vedi [I tokenizer](#i-tokenizer)). I token che producono sono vicini ma non identici a quelli veri, quindi un LoRA può portare qualche artefatto o un calo di qualità, e riproduce stile e modo di cantare più facilmente del timbro esatto di una voce.
- **Canzoni lunghe.** Con 24 GB il limite proposto contiene circa 7 minuti di canzone (5 con 16 GB, 3 con 12 GB); il resto del brano viene ignorato. I limiti per le schede sotto i 24 GB vengono dalla memoria misurata su una scheda da 24 GB, non da prove su quelle schede.
- **Nemmeno l'encoder audio è quello ufficiale.** Un LoRA del DiT impara da latenti fatti da un encoder della comunità, vicini a quelli che darebbe l'encoder di Flash ma non identici. Parte di ciò che un LoRA così impara può essere il colore dell'encoder stesso.
- **Un LoRA del DiT viene sempre fuso prima dell'uso.** Il motore di Flash non sa caricarne uno mentre gira: Lucere Frequenza Studio lo fonde da solo in una copia della cartella `dit`, gli altri programmi hanno bisogno della cartella fatta con **Crea modello**, tranne ComfyUI, che carica la copia fatta con **Salva anche per ComfyUI**.
- **Un training alla volta su ogni scheda video.**
- **Le descrizioni del captioner sono una bozza.** Le scrive un modello ascoltando solo l'audio, e nessuno le controlla: leggile prima di allenare. Solo su Windows.
- **Anche i testi del transcriber sono una bozza.** Può capire male delle parole e può scrivere una lingua in lettere latine invece che nella sua scrittura: leggili prima di allenare. Solo su Windows.
- **Gli spartiti sono una bozza, e una novità.** Li scrive un modello a orecchio, e non abbiamo ancora misurato se allenare con gli spartiti dia un LoRA migliore.
- **Cancellare un modello creato.** Due delle sue tre cartelle (`dit` e `decoder`, oppure `lm` e `decoder` per un LoRA del DiT) sono collegamenti al modello originale. Usa il pulsante **Cancella** nella schermata Risultati, che toglie prima i collegamenti e non tocca mai l'originale. Se cancelli a mano, fallo da Esplora file; evita strumenti da riga di comando che seguono i collegamenti (come `rm -rf` in Git Bash), perché potrebbero cancellare gli originali. Su Linux i collegamenti sono collegamenti simbolici, che `rm -r` toglie senza toccare ciò a cui puntano.
- **Solo Windows e Linux.** Non esiste una versione per macOS: il programma richiede una scheda video NVIDIA. Il supporto a Linux è nuovo (vedi la nota in alto).

## Licenze e uso corretto

**Questo programma** è distribuito con licenza [Apache 2.0](LICENSE). Vedi [NOTICE](NOTICE) e [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). La licenza riguarda solo il programma. Ciò che alleni, e su cosa, segue altre regole:

- **Il modello.** [ACE Music](https://acemusic.ai) v1 Flash ha la *ACE Music v1 Flash Community License Agreement*. Ogni LoRA e ogni modello fuso creato qui è un "Model Derivative" secondo quell'accordo, quindi ne segue le condizioni, qualunque sia la licenza di questo programma. I punti che contano di più per i LoRA:
  - Se condividi un LoRA o un modello fuso, allega l'accordo, indica cosa hai modificato e dichiara che è basato su ACE Music v1 Flash con un link ad acemusic.ai. Ogni cartella creata dal programma contiene già l'accordo, un file `NOTICE` e un `README.md` che dice cosa è stato modificato.
  - Le regole d'uso vietano di imitare voce, nome o immagine di un cantante o artista reale e riconoscibile senza il suo consenso (per un artista scomparso, il consenso di chi ne detiene i diritti) e di violare i diritti altrui. Un LoRA allenato per suonare come un artista preciso richiede quel consenso.
  - L'uso commerciale è permesso entro certi limiti (una soglia di fatturato e una licenza separata per i servizi di generazione musicale). Leggi l'accordo nella cartella del modello: questo riassunto non è una consulenza legale.
- **I tokenizer.** Nessuno è incluso qui; ciascuno viene scaricato da Hugging Face a una revisione fissa, da solo quando è quello selezionato oppure quando premi il suo pulsante. Sono tutti per uso non commerciale:
  - *Flash Audio Tokenizer v1* (`HoppouAI/ACE-Music-v1-Flash-Audio-Tokenizer` su Hugging Face) è pubblicato con la ACE Music v1 Flash Community License, e il suo autore lo condivide solo per ricerca, studio e progetti personali. È un riallenamento del WannabeTokenizer V3, quindi valgono anche le condizioni qui sotto.
  - *Flash LM Audio Tokenizer* (`HoppouAI/ACE-Music-v1-Flash-LM-Audio-Tokenizer`) è un LoRA e un adattatore per il modello linguistico di Flash stesso: un modello derivato da ACE Music v1 Flash, pubblicato con la stessa Community License e condiviso dal suo autore solo per ricerca, studio e progetti personali. Non si basa su YuE2. Legge l'encoder audio qui sotto.
  - *WannabeTokenizer V3* (`ManyOtherFunctions/Yue2-WannabeTokenizer`) non indica una licenza nella sua pagina. Si basa su YuE2, i cui pesi hanno licenza **CC BY-NC 4.0**: consideralo non commerciale. Il piccolo codice di lettura usato da questo e dal Flash Audio Tokenizer v1 viene da questo repository.
  - Se queste condizioni si estendano a un LoRA allenato sui loro token non è stabilito; per un uso commerciale, dai per scontato che possano.
- **Gli encoder audio e Hissyfilter.** Nessuno è incluso; ognuno viene scaricato da Hugging Face a una revisione fissa, da solo quando è l'encoder selezionato oppure quando premi il suo pulsante (Hissyfilter solo con il pulsante).
  - *AceSpecEncoder V2* (`romananderson/ACE-Music-V1-Flash-utils`) è pubblicato dal suo autore con licenza Apache 2.0.
  - *MS2 Latent Encoder* (`mcnameface/ACE-Music-v1-Flash-MS2-Latent-Encoder`) e *Hissyfilter* (`mcnameface/ACE-Music-v1-Flash-hissyfilter`): il loro codice è sotto licenza Apache 2.0, i pesi sotto la ACE Music v1 Flash Community License, e il loro autore li condivide solo per ricerca, studio e progetti personali. Il codice del decoder nel pacchetto MS2 è quello di ACE Music, con la sua licenza. Entrambi si basano su [ACE Music](https://acemusic.ai) v1 Flash; licenze e avvisi vengono scaricati insieme.
- **Il captioner** (Windows). Nulla di suo è incluso; viene scaricato da solo oppure quando premi il suo pulsante, da indirizzi fissi e controllato con valori SHA-256 fissi. L'*ACE-Step Captioner* è pubblicato dal team di ACE-Step con licenza MIT ed è un fine-tune di Qwen2.5-Omni-7B del team Qwen (Apache 2.0); la conversione GGUF (`dernet/acestep-captioner-GGUF`) è MIT. *llama.cpp* (MIT, the ggml authors) arriva dal suo rilascio ufficiale, i cui archivi contengono anche le librerie CUDA di NVIDIA, con i termini di NVIDIA. La libreria audio è compilata da noi a partire da llama.cpp e dalle tre patch MIT di `koda-dernet/acestep-captioner` (di Gabriel Arévalo), e pubblicata con entrambe le licenze nei rilasci di questo repository. L'*ACE-Step Transcriber* (MIT, team di ACE-Step, anch'esso un fine-tune di Qwen2.5-Omni-7B) viene scaricato allo stesso modo, nella nostra conversione GGUF (`Esty/acestep-transcriber-GGUF`, MIT).
- **Il programma degli spartiti.** *SheetSage2-Refined* di anime-song non è incluso, e viene scaricato solo quando premi il suo pulsante, da revisioni fisse su GitHub e Hugging Face, controllate con valori SHA-256 fissi. Il codice è MIT; i pesi sono **CC BY-NC 4.0**, non commerciali. Sono un fine-tune di SheetSage2 e contengono MERT-v2-FullSong, entrambi di m-a-p; licenza e nota di attribuzione vengono scaricate insieme.
- **Le tue canzoni.** Allena solo su musica che hai il diritto di usare in questo modo.

## Struttura della cartella

```
Install.bat, Start.bat    installazione e avvio (Windows)
install.sh, start.sh      installazione e avvio (Linux)
backend\                  server locale e training (Python)
frontend\                 interfaccia (React); la versione pronta è in frontend\dist
vendor\                   tokenizer audio, encoder audio, captioner, transcriber e programma degli spartiti (scaricati dal programma)
data\cache\tokens         token delle canzoni già convertite
data\cache\latents        latenti delle canzoni già convertite (solo per il training del DiT), una serie per encoder
data\listen               l'ultima prova d'ascolto (Preparazione, Ascolta prima di allenare)
data\runs\<nome>          un training: config.json, progress.jsonl, <nome>_lora-*.safetensors, resume.pt, comfyui\, models\
```

Il programma ascolta solo su `127.0.0.1` (non è raggiungibile da altri computer), a meno che sia avviato con `--remote` (vedi "Su Linux"; `Start.bat --remote` fa lo stesso su Windows). Per ricostruire l'interfaccia dopo una modifica: `cd frontend`, poi `npm install` e `npm run build`.
