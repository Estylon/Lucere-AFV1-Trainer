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
- Circa 12 GB liberi su disco per l'installazione, più circa 4 GB per ogni modello finale creato. Su Windows, altri 7,5 GB per il captioner, che è facoltativo
- La cartella del modello **ACE Music V1 Flash** (con dentro `lm`, `dit`, `decoder`): non viene scaricata dal programma, la indichi tu

## Come si usa

1. Doppio clic su **`Install.bat`** (una volta sola). Su Linux apri un terminale nella cartella del programma ed esegui `bash install.sh`. Installa nella cartella del programma:
   - `uv` (se non c'è già), che scarica Python 3.10 in `.venv`
   - PyTorch con supporto alla scheda video (circa 3 GB) e le altre librerie
   Non modifica nient'altro sul computer. Per disinstallare basta cancellare la cartella.
2. Doppio clic su **`Start.bat`** (su Linux: `bash start.sh`). Si apre la finestra del programma. La finestra nera (su Linux, il terminale) va lasciata aperta. Se viene chiusa durante un training, riavvia il programma: un training ancora in corso viene ritrovato e mostrato.
3. **Preparazione**: indica la cartella del modello Flash. Il programma scarica da solo quello che manca: il tokenizer audio selezionato (1,7 GB, oppure 285 MB per il più recente; ce ne sono tre tra cui scegliere, vedi sotto), poi l'encoder audio (169 MB), che serve per allenare un LoRA sul DiT e al terzo tokenizer. Se selezioni un altro tokenizer, viene scaricato anche quello. Su Windows per ultimo arriva il captioner (6,8 GB; scrive la descrizione delle canzoni che non ne hanno, vedi [Canzoni senza descrizione](#canzoni-senza-descrizione-il-captioner-windows)). Una casella in Preparazione spegne l'automatismo; ogni scaricamento ha comunque il suo pulsante, che è quello che riprova dopo un errore.
4. **Canzoni**: scegli la cartella del dataset. Se alcune canzoni non hanno la descrizione, su Windows un pulsante la fa scrivere al captioner. Per ogni canzone decidi se va studiata, tenuta per verifica o esclusa.
5. **Training**: controlla le impostazioni (quelle proposte vanno bene per iniziare) e avvia. Durante il training, **Pausa e libera VRAM** toglie il modello dalla memoria della scheda video così puoi usare la scheda per altro, e **Ricarica e riprendi** fa ripartire il training dallo stesso passo (vedi sotto).
6. **Risultati**: guarda il grafico e scegli un LoRA salvato. Per generare, carica il file in [Lucere Frequenza Studio](https://github.com/Estylon/Lucere-Frequenza-Studio) (**Carica LoRA**), oppure premi **Crea modello** per ottenere una cartella completa di Flash con il LoRA fuso dentro.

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

Un training in pausa occupa invece memoria normale: più o meno quanta ne usava sulla scheda (circa 7,5 GB per un LoRA del DiT con le impostazioni proposte, di più per il modello di linguaggio). **Ferma e salva** e **Ferma subito** funzionano anche durante la pausa. Il tempo passato in pausa non entra nella velocità, nel tempo rimanente né nei minuti del training.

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

### Canzoni senza descrizione: il captioner (Windows)

Su Windows il programma può scrivere da solo le descrizioni che mancano. In **Canzoni**, quando alcune canzoni della cartella non hanno la descrizione, un riquadro dice quante sono e propone **Scrivi le descrizioni mancanti**: un modello ascolta ognuna di quelle canzoni e ne scrive la descrizione in `Song.caption.txt`, accanto all'audio. Un file che c'è già non viene mai sostituito, e le canzoni che hanno già la descrizione non vengono toccate.

- **Che cos'è.** L'ACE-Step Captioner, il modello con cui il team di ACE-Step ha descritto le canzoni del training di ACE-Step 1.5, nella conversione GGUF `dernet/acestep-captioner-GGUF`. Lo fa girare llama.cpp `b10796` con una libreria audio compilata a partire da quella versione e dalle tre patch di [`koda-dernet/acestep-captioner`](https://github.com/koda-dernet/acestep-captioner). Gli autori delle patch riportano che con la libreria originale di llama.cpp al modello arriva un silenzio che nella canzone non c'è, e lui lo descrive.
- **Che cosa viene scaricato.** 6,8 GB in `vendor\captioner`, da solo dopo l'encoder audio oppure con il suo pulsante in Preparazione: i due file del modello da Hugging Face, i due archivi ufficiali di llama.cpp per Windows con CUDA, e la libreria audio dai [rilasci di questo repository](https://github.com/Estylon/Lucere-AFV1-Trainer/releases/tag/captioner-engine-b10796-1), dove ci sono anche le patch e i comandi di compilazione. Ogni file arriva da un indirizzo fisso e viene usato solo se il suo SHA-256 è quello scritto in `backend/paths.py`.
- **Che cosa scrive.** Prosa in inglese, tra 80 e 120 parole circa nella nostra prova: genere, strumenti, voce, come si sviluppa il brano. Viene ascoltata la canzone intera (di una più lunga, i primi dieci minuti). Leggi le descrizioni prima di allenare: il modello può sbagliare, e il file si corregge con un qualsiasi editor di testo. Non scrive testo, BPM né tonalità.
- **Quanto costa.** Su una RTX 4090 il modello si carica in circa 5 secondi e una canzone di quasi 4 minuti richiede circa 2 secondi, con circa 8 GB di memoria video occupati, liberati quando ha finito. Su una scheda con meno di 11 GB il programma tiene parte del modello nella memoria principale, con le impostazioni misurate dagli autori della conversione (più lento); quelle non le abbiamo provate. Non si può usare mentre un training è in corso.
- **Che cosa non sappiamo.** La pagina di Flash non dice con che tipo di descrizioni è stato allenato. Se descrizioni così lunghe diano un LoRA migliore di una breve lista di tag non l'abbiamo misurato.
- **Linux.** Non ancora disponibile: l'unica versione provata è quella per Windows.

## Cosa fa il training, in breve

1. Ogni canzone viene convertita in "token musicali" (25 al secondo), la stessa lingua in cui Flash scrive la musica. Il risultato viene messo da parte in `data\tokens`, quindi si calcola una volta sola.
2. Al modello viene mostrato ciò che vedrebbe durante una generazione (descrizione, testo, piano con BPM e tonalità) e gli si chiede di prevedere i token della canzone vera. A ogni errore il LoRA viene corretto un po'.
3. Ogni tot epoche viene misurato l'andamento. Con **Tieni solo il LoRA migliore** (acceso in partenza, serve almeno una canzone di verifica) un LoRA (`<nome del training>_lora-eNN.safetensors`) viene salvato solo quando i brani mai studiati migliorano, e il precedente viene cancellato; spento, viene salvato un LoRA ogni tot epoche.
4. Con **Ferma se non migliora per (epoche)** (6 in partenza, 0 = mai) il training si chiude in anticipo quando i brani mai studiati non migliorano almeno del minimo impostato nelle impostazioni avanzate (0,01) per quelle epoche.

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

Il **Flash LM Audio Tokenizer**, sempre di HoppouAI, è la terza scelta e funziona in un altro modo. Non è un modello a parte: è il modello linguistico di Flash stesso con un LoRA e un piccolo adattatore (285 MB), e non si basa su YuE2. L'encoder audio trasforma la canzone nel latente di Flash; al modello linguistico vengono mostrati la descrizione e il testo della canzone, poi la canzone intera, e lui scrive tutti i token in un solo passaggio. Per questo gli serve l'encoder audio (169 MB, scaricato insieme se manca), e mentre converte carica la parte `lm` del tuo modello di Flash, con il codice del programma: il motore ufficiale non serve.

- Il suo autore riporta il 25,3% di token identici a quelli veri di Flash sulle sue 20 canzoni tenute da parte e il 28,8% su altre 50, contro il 22,8% e il 21,5% del Flash Audio Tokenizer v1. Tutte le canzoni da cui ha imparato sono fatte da Flash.
- Non l'abbiamo misurato sulle registrazioni reali, né abbiamo confrontato a orecchio un LoRA allenato con questo: è lì perché tu lo possa provare, e non è quello selezionato in partenza.
- Legge la descrizione (senza parola chiave) e il testo di ogni canzone: se li cambi, i token di quella canzone vengono ricalcolati.
- Licenza: ACE Music v1 Flash Community License; solo ricerca, studio e progetti personali.

Ogni LoRA salvato registra con quale tokenizer è stato allenato (`tokenizer` nei metadati del file).

## Un LoRA per il DiT (sperimentale)

Flash crea una canzone in due passi: il modello di linguaggio la scrive come token musicali, poi il DiT trasforma quei token in suono. Nella pagina Training scegli per quale dei due è il LoRA. **Allena prima il LoRA del modello di linguaggio**: è quello che cambia di più ciò che senti. Un LoRA del DiT ritocca soltanto il modo in cui la canzone scritta viene resa in suono.

Cosa serve, oltre al resto:

- **L'encoder audio** (pagina Preparazione, 169 MB). Per insegnare al DiT, ogni registrazione va trasformata nel "latente" che il DiT dipinge, e l'encoder ufficiale di Flash non è stato pubblicato. Il programma usa *AceSpecEncoder V2*, un encoder della comunità (Apache-2.0), scaricato a una revisione fissa. Il suo codice è un solo file Python, letto prima di adottarlo; il programma carica quel file e nient'altro dal suo repository.
- La cartella `dit` completa del modello Flash (`weights.safetensors`, `config.json`, `tokenizer`).

Come si allena: ogni canzone diventa token (come per l'altro LoRA) e un latente (conservato in `data\cache\latents`). Al DiT vengono poi mostrati brevi estratti presi a caso (12,8 secondi se non cambi nulla), ciascuno mescolato a del rumore, e gli si chiede di ritrovare il suono vero a partire da token, descrizione e testo della canzone: flow matching, lo stesso modo in cui è stato allenato il modello. Un'epoca sono tanti estratti quanti ne servono per coprire una volta ogni canzone da studiare. Con le impostazioni proposte usa circa 7,5 GB di memoria video e impiega più o meno 13 minuti per 15 canzoni (4 epoche) su una RTX 4090. La parola chiave non viene usata: il DiT legge la descrizione che il modello di linguaggio scrive per sé, e quella non la contiene mai. Indica per ogni canzone con testo la sua `language`: senza, il training del DiT assume l'inglese.

Cosa aspettarsi, dalle nostre prove (due dataset da 13 e 16 canzoni, una canzone di verifica ciascuno, rank 16):

- Il numero dei brani mai studiati è sceso del 15-20%, quasi tutto nella prima epoca; le successive hanno aggiunto poco.
- Rendendo in suono la canzone di verifica a partire dai suoi stessi token, il risultato è venuto più vicino alla registrazione in modo misurabile, ma di poco, e circa metà di quel guadagno era un cambio fisso di tono e volume (un po' più di acuti, un po' più forte, un'immagine stereo leggermente più stretta).
- All'ascolto, a intensità 1 il suono è rimasto pulito e il cambiamento era difficile da notare; a 2 c'erano artefatti; a 3 è diventato metallico. Da solo non ha portato il timbro di una voce.

Come si usa: [Lucere Frequenza Studio](https://github.com/Estylon/Lucere-Frequenza-Studio) prende il file nella finestra **Carica LoRA** (elenco *LoRA per il DiT*): crea una copia della cartella `dit` con il LoRA fuso dentro (circa 6 GB) e riavvia il motore su quella. Per qualsiasi altro programma, nella pagina Risultati, **Crea modello** produce una cartella Flash completa con il LoRA fuso dentro `dit\weights.safetensors` (circa 6 GB; `lm` e `decoder` sono collegamenti agli originali), da indicare come cartella dei modelli al programma con cui generi. Una cartella contiene un solo LoRA fuso: per unirlo a un LoRA del modello di linguaggio, carica quello come file in un programma che usa la cartella creata come modello (Lucere Frequenza Studio accetta un'altra cartella dei modelli con `--models "<cartella creata>"`; non abbiamo ancora provato le due cose insieme lì).

Il file si chiama `<nome del training>_dit_lora-eNN.safetensors` (circa 63 MB a rank 16). Le sue chiavi sono i nomi dei tensori modificati in `dit/weights.safetensors` seguiti da `.A` e `.B`; i metadati indicano `target: dit`, rank, alpha, e il tokenizer e l'encoder con cui è stato allenato. `backend/flash_dit.py` ricostruisce il DiT con i livelli standard di Transformers seguendo il motore ufficiale; sugli stessi ingressi il suo risultato ha coinciso con quello del motore ufficiale a meno degli arrotondamenti.

## Limiti da conoscere

- **Il tokenizer non è quello ufficiale.** Il tokenizer audio di Flash non è stato pubblicato; il programma usa uno dei tre tokenizer della comunità che lo imitano (vedi [I tokenizer](#i-tokenizer)). I token che producono sono vicini ma non identici a quelli veri, quindi un LoRA può portare qualche artefatto o un calo di qualità, e riproduce stile e modo di cantare più facilmente del timbro esatto di una voce.
- **Canzoni lunghe.** Con 24 GB entrano circa 5 minuti di canzone; il resto del brano viene ignorato. Con meno memoria il limite scende.
- **Nemmeno l'encoder audio è quello ufficiale.** Un LoRA del DiT impara da latenti fatti da un encoder della comunità, vicini a quelli che darebbe l'encoder di Flash ma non identici. Parte di ciò che un LoRA così impara può essere il colore dell'encoder stesso.
- **Un LoRA del DiT viene sempre fuso prima dell'uso.** Il motore di Flash non sa caricarne uno mentre gira: Lucere Frequenza Studio lo fonde da solo in una copia della cartella `dit`, gli altri programmi hanno bisogno della cartella fatta con **Crea modello**.
- **Un training alla volta.**
- **Le descrizioni del captioner sono una bozza.** Le scrive un modello ascoltando solo l'audio, e nessuno le controlla: leggile prima di allenare. Solo su Windows.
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
- **L'encoder audio.** *AceSpecEncoder V2* (`romananderson/ACE-Music-V1-Flash-utils` su Hugging Face) non è incluso; viene scaricato da Hugging Face a una revisione fissa, da solo oppure quando premi il suo pulsante, ed è pubblicato dal suo autore con licenza Apache 2.0.
- **Il captioner** (Windows). Nulla di suo è incluso; viene scaricato da solo oppure quando premi il suo pulsante, da indirizzi fissi e controllato con valori SHA-256 fissi. L'*ACE-Step Captioner* è pubblicato dal team di ACE-Step con licenza MIT ed è un fine-tune di Qwen2.5-Omni-7B del team Qwen (Apache 2.0); la conversione GGUF (`dernet/acestep-captioner-GGUF`) è MIT. *llama.cpp* (MIT, the ggml authors) arriva dal suo rilascio ufficiale, i cui archivi contengono anche le librerie CUDA di NVIDIA, con i termini di NVIDIA. La libreria audio è compilata da noi a partire da llama.cpp e dalle tre patch MIT di `koda-dernet/acestep-captioner` (di Gabriel Arévalo), e pubblicata con entrambe le licenze nei rilasci di questo repository.
- **Le tue canzoni.** Allena solo su musica che hai il diritto di usare in questo modo.

## Struttura della cartella

```
Install.bat, Start.bat    installazione e avvio (Windows)
install.sh, start.sh      installazione e avvio (Linux)
backend\                  server locale e training (Python)
frontend\                 interfaccia (React); la versione pronta è in frontend\dist
vendor\                   tokenizer audio, encoder audio e captioner (scaricati dal programma)
data\cache\tokens         token delle canzoni già convertite
data\cache\latents        latenti delle canzoni già convertite (solo per il training del DiT)
data\runs\<nome>          un training: config.json, progress.jsonl, <nome>_lora-*.safetensors, models\
```

Il programma ascolta solo su `127.0.0.1` (non è raggiungibile da altri computer), a meno che sia avviato con `--remote` (vedi "Su Linux"; `Start.bat --remote` fa lo stesso su Windows). Per ricostruire l'interfaccia dopo una modifica: `cd frontend`, poi `npm install` e `npm run build`.
