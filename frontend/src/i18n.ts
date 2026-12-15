// English is the default language; Italian is selectable. Interface strings are written inline as t(english, italian).
export type Lang = 'en' | 'it'

let current: Lang = (() => { try { return localStorage.getItem('lucere-lang') === 'it' ? 'it' : 'en' } catch { return 'en' } })()

export const lang = () => current
export function setLang(l: Lang) { current = l; try { localStorage.setItem('lucere-lang', l) } catch { /* private mode */ } document.documentElement.lang = l }
export function t<T>(en: T, it: T): T { return current === 'it' ? it : en }
export const locale = () => (current === 'it' ? 'it-IT' : 'en-US')

// Messages written by the Python side are English; these are their Italian forms.
const BACKEND: [RegExp, string][] = [
  [/^The \.json file cannot be read: (.*)$/s, 'Il file .json non si legge: $1'],
  [/^No \.json file with caption and lyrics$/, 'Manca il file .json con descrizione e testo'],
  [/^No \.json or \.txt file with the caption$/, 'Manca un file .json o .txt con la descrizione'],
  [/^No caption found$/, 'Nessuna descrizione trovata nei file di questa canzone'],
  [/^The file (.*) cannot be read: (.*)$/s, 'Il file $1 non si legge: $2'],
  [/^More than one caption file: using (.*), not (.*)$/, 'Più di un file di descrizione: uso $1, non $2'],
  [/^More than one lyrics file: using (.*), not (.*)$/, 'Più di un file di testo: uso $1, non $2'],
  [/^A lyrics line is (\d+) characters long: check the line breaks$/, 'Una riga del testo è lunga $1 caratteri: controlla gli a capo'],
  [/^The audio cannot be read: (.*)$/s, "L'audio non si legge: $1"],
  [/^The \.json has no caption$/, 'Nel .json manca la descrizione ("caption")'],
  [/^No lyrics: treated as instrumental$/, 'Senza testo: trattata come strumentale'],
  [/^Too short \(under 20 seconds\)$/, 'Troppo corta (meno di 20 secondi)'],
  [/^The folder does not exist$/, 'La cartella non esiste'],
  [/^Missing folder (\S+) \(only needed.*$/, 'Manca la cartella $1 (serve solo per creare il modello finale con il LoRA)'],
  [/^Missing (.+)$/, 'Manca $1'],
  [/^Choose the model folder$/, 'Scegli la cartella del modello'],
  [/^A training is already running$/, "C'è già un training in corso"],
  [/^Checkpoint not found$/, 'LoRA salvato non trovato'],
  [/^The Flash model folder is not valid$/, 'La cartella del modello di Flash non è valida'],
  [/^The audio tokenizer is not installed yet$/, 'Il tokenizer audio non è ancora installato'],
  [/^The audio tokenizer is still being downloaded: wait for it to finish$/, 'Il tokenizer audio è ancora in scaricamento: aspetta che finisca'],
  [/^The audio encoder is still being downloaded: wait for it to finish$/, "L'encoder audio è ancora in scaricamento: aspetta che finisca"],
  [/^PyTorch cannot see an NVIDIA graphics card$/, 'PyTorch non vede una scheda video NVIDIA'],
  [/^No usable song to train on$/, 'Nessuna canzone utilizzabile da studiare'],
  [/^Training not found$/, 'Training non trovato'],
  [/^Unknown tokenizer$/, 'Tokenizer sconosciuto'],
  [/^The dit folder of the Flash model is not complete$/, 'La cartella dit del modello di Flash non è completa'],
  [/^The audio encoder is not installed yet$/, "L'encoder audio non è ancora installato"],
  [/^audio not converted to a latent: (.*)$/s, 'audio non convertito in latente: $1'],
  [/^(\w+Error: )?Not enough graphics memory for excerpts this long: lower the excerpt length$/, 'Memoria della scheda insufficiente per estratti così lunghi: abbassa la lunghezza degli estratti'],
  [/^Model not found$/, 'Modello non trovato'],
  [/^A model is being built from this LoRA: wait for it to finish$/, 'Si sta creando un modello da questo LoRA: aspetta che finisca'],
  [/^This model is still being built$/, 'Questo modello è ancora in creazione'],
  [/^The model folder still contains links: delete it by hand$/, 'La cartella del modello contiene ancora collegamenti: cancellala a mano'],
  [/^audio not converted to tokens: (.*)$/s, 'audio non convertito in token: $1'],
  [/^not enough graphics memory for (\d+) tokens: lower the maximum length$/, 'memoria della scheda insufficiente per $1 token: abbassa la lunghezza massima'],
  [/^under 10 seconds of sound once the silence is removed$/, 'meno di 10 secondi di suono, tolto il silenzio'],
  [/^(\w+Error: )?No song fits in the graphics memory: lower the maximum length$/, 'Nessuna canzone entra nella memoria della scheda: abbassa la lunghezza massima'],
  [/^(\w+Error: )?No usable song for training$/, 'Nessuna canzone utilizzabile per il training'],
  [/^(\w+Error: )?No NVIDIA graphics card available to PyTorch$/, 'Nessuna scheda video NVIDIA disponibile per PyTorch'],
  [/^Stopped before training began$/, 'Fermato prima di iniziare il training'],
  [/^No training is running$/, 'Nessun training in corso'],
  [/^Not enough free graphics memory to continue: close the other programs, then press Reload and continue again$/, 'Memoria della scheda video insufficiente per riprendere: chiudi gli altri programmi, poi premi di nuovo Ricarica e riprendi'],
  [/^Training stopped: the state reached is saved in (\S+)$/, 'Training fermato: lo stato raggiunto è salvato in $1'],
  [/^Training stopped: the best LoRA is (\S+) \(epoch ([\d.]+)\)$/, 'Training fermato: il LoRA migliore è $1 (epoca $2)'],
  [/^Stopped early: no clear improvement on the held-out songs for ([\d.]+) epochs\. Best LoRA: (\S+) \(epoch ([\d.]+)\)$/, 'Fermato in anticipo: nessun miglioramento evidente sui brani mai studiati per $1 epoche. LoRA migliore: $2 (epoca $3)'],
  [/^Stopped early: no clear improvement on the held-out songs for ([\d.]+) epochs$/, 'Fermato in anticipo: nessun miglioramento evidente sui brani mai studiati per $1 epoche'],
  [/^Best LoRA: (\S+) \(epoch ([\d.]+)\)$/, 'LoRA migliore: $1 (epoca $2)'],
  [/^A training is running: the captioner can be used when it has finished$/, "C'è un training in corso: il captioner si può usare quando è finito"],
  [/^The captioner is still being downloaded: wait for it to finish$/, 'Il captioner è ancora in scaricamento: aspetta che finisca'],
  [/^The captioner is available on Windows only$/, 'Il captioner è disponibile solo su Windows'],
  [/^The captioner is not installed yet$/, 'Il captioner non è ancora installato'],
  [/^The captioner is already writing captions$/, 'Il captioner sta già scrivendo le descrizioni'],
  [/^No song without a caption in this folder$/, 'In questa cartella non ci sono canzoni senza descrizione'],
  [/^Not enough free graphics memory for the captioner: ([\d.]+) GB are needed, ([\d.]+) GB are free\. Close the programs that are using the graphics card$/, 'Memoria della scheda video insufficiente per il captioner: servono $1 GB, ne sono liberi $2. Chiudi i programmi che stanno usando la scheda video'],
  [/^The captioner is writing captions: wait for it to finish, or stop it$/, 'Il captioner sta scrivendo le descrizioni: aspetta che finisca, oppure fermalo'],
  [/^The captioner could not start: see captioner\.log in the data folder$/, 'Il captioner non è partito: vedi captioner.log nella cartella data'],
  [/^The captioner stopped while working: see captioner\.log in the data folder$/, 'Il captioner si è fermato durante il lavoro: vedi captioner.log nella cartella data'],
  [/^The captioner did not finish loading in ten minutes$/, 'Il captioner non ha finito di caricarsi in dieci minuti'],
  [/^(.+) is already there: left as it is$/, '$1 c\'è già: lasciato com\'è'],
  [/^the model wrote nothing$/, 'il modello non ha scritto nulla'],
]

export function tr(message: string): string {
  if (current !== 'it' || !message) return message
  for (const [pattern, italian] of BACKEND) if (pattern.test(message)) return message.replace(pattern, italian)
  return message
}
