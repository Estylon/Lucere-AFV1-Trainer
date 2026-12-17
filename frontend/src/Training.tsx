import { useState } from 'react'
import { post, num, duration, tokenizerName, windows, cardName, cardsTaken } from './api'
import { t, tr } from './i18n'
import RunView, { Resume } from './RunView'

function Field({ label, hint, children }: { label: string, hint: string, children: any }) {
  return <label className="field"><span>{label}</span>{children}<small>{hint}</small></label>
}

export default function Training({ st, ready, scan, roles, form, updateForm, refresh, goto, openRun }: any) {
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)

  const cards: any[] = st.system.gpus
  const live = st.running.length > 0 && <>
    <header className="page"><h1>Training</h1><p>{windows()
      ? t('You can close this window: the training carries on. Leave the black Start.bat window open; if it gets closed, start the program again: a training that is still running is found and shown here.',
        'Puoi chiudere questa finestra: il training continua. Lascia aperta la finestra nera di Start.bat; se viene chiusa, riavvia il programma: un training ancora in corso viene ritrovato e mostrato qui.')
      : t('You can close this window: the training carries on. Leave the terminal where start.sh runs open; if it gets closed, start the program again: a training that is still running is found and shown here.',
        'Puoi chiudere questa finestra: il training continua. Lascia aperto il terminale in cui gira start.sh; se viene chiuso, riavvia il programma: un training ancora in corso viene ritrovato e mostrato qui.')}</p></header>
    {st.running.map((r: any) => <RunView key={r.name} name={r.name} refresh={refresh} card={cards.length > 1 ? cardName(cards, r.gpu) : undefined} />)}
  </>
  if (live && cardsTaken(st)) return live

  const free = cards.filter(c => !c.busy)
  const card = free.find(c => c.uuid === form.gpu) || free[0] || cards[0]       // the one chosen, if nothing is running on it
  const suggested = card?.suggested_max_tokens || st.system.suggested_max_tokens
  const busyWith = (c: any) => (c.busy === 'training' ? t(`training ${c.run}`, `training ${c.run}`) : c.busy === 'scores' ? t('writing scores', 'scrive gli spartiti')
    : c.busy === 'lyrics' ? t('writing lyrics', 'scrive i testi') : t('writing captions', 'scrive le descrizioni'))

  const usable = (scan?.songs || []).filter((s: any) => !s.problems.length)
  const role = (s: any) => roles[s.path] || 'train'
  const train = usable.filter((s: any) => role(s) === 'train'), held = usable.filter((s: any) => role(s) === 'held')
  const dit = form.target === 'dit'
  const f = dit ? form.dit : form                       // the DiT has its own settings, kept apart from the language model's
  const update = (patch: any) => (dit ? updateForm({ dit: { ...form.dit, ...patch } }) : updateForm(patch))
  // Automatic epochs follow the number of songs to train on. From our trainings with 6 to 31 songs: the language model was at its
  // best on the held-out songs after about 70-120 corrections in all (1 song per step), the DiT between epoch 3 and 6. The numbers
  // stay a little past that point, so "Keep only the best LoRA" still finds it.
  const autoEpochs = (n: number) => dit ? (n <= 10 ? 6 : n <= 20 ? 5 : 4) : Math.min(16, Math.max(6, 2 * Math.round(75 / n)))
  const auto = f.epochs_auto !== false
  const epochs = auto && train.length ? autoEpochs(train.length) : f.epochs
  const epochsField = (min: number, max: number, step: number | string) => <div className="inline">
    <input type="number" min={min} max={max} step={step} value={epochs} onChange={e => update({ epochs: e.target.value === '' ? '' : Number(e.target.value), epochs_auto: false })} />
    <input type="checkbox" checked={auto} onChange={e => update(e.target.checked ? { epochs_auto: true } : { epochs, epochs_auto: false })} aria-label={t('Automatic epochs', 'Epoche automatiche')} />
    <span onClick={e => { e.preventDefault(); update(auto ? { epochs, epochs_auto: false } : { epochs_auto: true }) }}>{t('automatic', 'automatico')}</span></div>
  const blockers = [
    !ready.system && [t('PyTorch cannot see the graphics card', 'PyTorch non vede la scheda video'), 'setup'],
    !ready.tokenizer && [st.tokenizer.items.find((i: any) => i.id === st.tokenizer.selected)?.downloading
      ? t('The audio tokenizer is still being downloaded', 'Il tokenizer audio è ancora in scaricamento')
      : t('The audio tokenizer is not installed', 'Il tokenizer audio non è installato'), 'setup'],
    !ready.model && [t('The Flash model folder is missing', 'Manca la cartella del modello di Flash'), 'setup'],
    dit && !ready.encoder && [st.encoder.downloading
      ? t('The audio encoder is still being downloaded', "L'encoder audio è ancora in scaricamento")
      : t('The audio encoder is not installed', "L'encoder audio non è installato"), 'setup'],
    dit && ready.model && !ready.dit && [t('The dit folder of the Flash model is not complete', 'La cartella dit del modello di Flash non è completa'), 'setup'],
    !train.length && [t('No song to train on', 'Nessuna canzone da studiare'), 'dataset'],
  ].filter(Boolean) as [string, string][]
  const number = (key: string, min: number, max: number, step: number | string = 1) =>
    <input type="number" min={min} max={max} step={step} value={f[key]} onChange={e => update({ [key]: e.target.value === '' ? '' : Number(e.target.value) })} />
  const excerpt = Math.max(4, Number(f.window) || 0)     // seconds
  const steps = dit
    ? Math.ceil(train.reduce((sum: number, s: any) => sum + Math.max(1, Math.round((s.seconds || 0) / excerpt)), 0) * (Number(epochs) || 0))
    : Math.ceil(train.length * (Number(epochs) || 0) / Math.max(1, Number(form.accum) || 1))
  const limit = ((Number(form.max_tokens) || 0) - 1200) / 25
  const limitText = limit > 0 ? duration(limit) : '0:00'
  const scored = train.filter((s: any) => s.score).length     // songs whose score can be used
  const last = st.runs[0]
  const cut = st.runs.filter((r: any) => r.state === 'interrupted' && r.resumable)     // ended half way: the computer was turned off, or worse

  const start = async () => {
    setStarting(true); setError('')
    try {
      await post('/api/train/start', { ...form, ...(dit ? { dit: { ...form.dit, epochs } } : { epochs }), target: dit ? 'dit' : 'lm', alpha: form.alpha_custom ? form.alpha : null, dataset_dir: scan.folder, gpu: card?.uuid,
        songs: [...train, ...held].map((s: any) => ({ path: s.path, role: role(s) })) })
      await refresh()
    } catch (e: any) { setError(tr(e.message)) } finally { setStarting(false) }
  }

  return (
    <>
      {live}
      {live ? <header className="page"><h2>{t('Another training, on a free card', 'Un altro training, su una scheda libera')}</h2><p>{t('The songs are the ones chosen now in the Songs tab: to train on another folder, open it there first.',
        'Le canzoni sono quelle scelte adesso nella scheda Canzoni: per usare un\'altra cartella, aprila prima lì.')}</p></header>
      : <header className="page"><h1>Training</h1><p>{t('The suggested settings are a good place to start. Each one says what it changes.', 'Le impostazioni proposte vanno bene per iniziare. Ogni voce spiega cosa cambia.')}</p></header>}
      {error && <div className="banner bad">{error}</div>}
      {free.length > 0 && cut.map((r: any) => <section className="card" key={r.name}>
        <h2>{r.name} <span className="pill warn">{t('interrupted', 'interrotto')}</span></h2>
        <Resume run={r} short act={async fn => { setError(''); try { await fn(); await refresh() } catch (e: any) { setError(tr(e.message)) } }} />
        <p className="soft">{t('To leave it there for good, delete its state in Results.', 'Per lasciarlo perdere, cancella il suo stato in Risultati.')} <button className="link" onClick={() => openRun(r.name)}>{t('See the results', 'Vedi i risultati')}</button></p>
      </section>)}
      {!live && last && last.state !== 'running' && !cut.includes(last) && <div className="banner">{t('Last training', 'Ultimo training')}: <b>{last.name}</b>. <button className="link" onClick={() => openRun(last.name)}>{t('See the results', 'Vedi i risultati')}</button></div>}

      <section className="card">
        <h2>{t('What to train', 'Cosa allenare')}</h2>
        <div className="choices" role="radiogroup" aria-label={t('What to train', 'Cosa allenare')}>
          <div className={'choice' + (!dit ? ' on' : '')}>
            <label className="pick"><input type="radio" name="target" checked={!dit} onChange={() => updateForm({ target: 'lm' })} />
              <b>{t('Language model', 'Modello di linguaggio')}</b><span className="pill good">{t('start here', 'parti da qui')}</span></label>
            <p className="soft">{t('The part of Flash that writes the song. This LoRA is what carries a voice, a way of singing, melodies and a style. Lucere Frequenza Studio loads the file as it is.',
              'La parte di Flash che scrive la canzone. È questo LoRA a portare una voce, un modo di cantare, le melodie e uno stile. Lucere Frequenza Studio carica il file così com\'è.')}</p>
          </div>
          <div className={'choice' + (dit ? ' on' : '')}>
            <label className="pick"><input type="radio" name="target" checked={dit} onChange={() => updateForm({ target: 'dit' })} />
              <b>DiT</b><span className="pill warn">{t('experimental', 'sperimentale')}</span></label>
            <p className="soft">{t('The part of Flash that turns the written song into sound. In our tests this LoRA changed the sound only a little (tone, brightness, a small step towards the recordings): it does not bring a voice by itself. To use it you build a model folder from it in the Results tab. It needs the audio encoder (Setup tab).',
              'La parte di Flash che trasforma la canzone scritta in suono. Nelle nostre prove questo LoRA ha cambiato il suono solo di poco (timbro generale, brillantezza, un piccolo passo verso le registrazioni): da solo non porta una voce. Per usarlo si crea una cartella modello dalla scheda Risultati. Richiede l\'encoder audio (scheda Preparazione).')}</p>
          </div>
        </div>
      </section>

      {cards.length > 1 && <section className="card">
        <h2>{t('Graphics card', 'Scheda video')}</h2>
        <Field label={t('Train on', 'Allena su')} hint={t('A training uses one card. On the other cards you can start more trainings, with other songs or other settings, while this one runs.',
          'Un training usa una sola scheda. Sulle altre puoi avviare altri training, con altre canzoni o altre impostazioni, mentre questo lavora.')}>
          <select value={card?.uuid} onChange={e => updateForm({ gpu: e.target.value })}>
            {cards.map(c => <option key={c.uuid} value={c.uuid} disabled={!!c.busy}>{cardName(cards, c.uuid)} · {num(c.vram_gb || c.total_gb)} GB{c.busy ? ` · ${busyWith(c)}` : ''}</option>)}
          </select></Field>
      </section>}

      <section className="card">
        <h2>{t('Settings', 'Impostazioni')}</h2>
        {dit ? <div className="grid">
          <Field label={t('Training name', 'Nome del training')} hint={t('Becomes the name of the folder with the results.', 'Diventa il nome della cartella con i risultati.')}>
            <input value={form.name} placeholder={scan ? scan.folder.split(/[\\/]/).pop() : 'my-lora'} onChange={e => updateForm({ name: e.target.value })} spellCheck={false} /></Field>
          <Field label={t('Epochs', 'Epoche')} hint={t('How many times every song is covered, a short excerpt at a time. Automatic follows the number of songs to train on: 6 up to 10 songs, 5 up to 20, 4 beyond. In our tests with 6 to 31 songs the held-out songs were at their best between epoch 3 and 6, a little later with few songs, and nearly all of the improvement came in the first one or two. Typing a number turns automatic off.',
            'Quante volte ogni canzone viene ripassata, un breve estratto alla volta. Automatico segue il numero di canzoni da studiare: 6 fino a 10 canzoni, 5 fino a 20, 4 oltre. Nelle nostre prove, con 6-31 canzoni, i brani mai studiati erano al meglio tra l\'epoca 3 e la 6, un po\' più tardi con poche canzoni, e quasi tutto il miglioramento è arrivato nella prima o nelle prime due. Se scrivi un numero, l\'automatico si spegne.')}>{epochsField(0.25, 200, 'any')}</Field>
          <Field label={t('LoRA size (rank)', 'Grandezza del LoRA (rank)')} hint={t('How much it can learn. 16 is the tested value (a file of about 63 MB).', 'Quanto può imparare. 16 è il valore collaudato (un file di circa 63 MB).')}>{number('rank', 1, 128)}</Field>
          <Field label={t('Learning rate', 'Velocità di apprendimento')} hint={t('How much it corrects at each step. 0.0001 is the tested value.', 'Quanto corregge a ogni passo. 0,0001 è il valore collaudato.')}>{number('lr', 0.000001, 0.01, 'any')}</Field>
          <Field label={t('Excerpt length (seconds)', 'Lunghezza degli estratti (secondi)')} hint={t('The DiT studies short excerpts taken at random, not whole songs. 12.8 is the tested value; longer excerpts need more card memory and more time per step.',
            'Il DiT studia brevi estratti presi a caso, non canzoni intere. 12,8 è il valore collaudato; estratti più lunghi chiedono più memoria alla scheda e più tempo per passo.')}>{number('window', 4, 40, 'any')}</Field>
          <Field label={t('Keep only the best LoRA', 'Tieni solo il LoRA migliore')} hint={held.length
            ? t('A LoRA is saved only when the held-out songs reach a new best, and the previous one is deleted. Off: one LoRA every few epochs, as set below.',
              'Il LoRA viene salvato solo quando i brani mai studiati migliorano, e il precedente viene cancellato. Spento: un LoRA ogni tot epoche, come impostato sotto.')
            : t('Needs at least one validation song (Songs tab): without one, a LoRA is saved every few epochs.',
              'Serve almeno una canzone di verifica (scheda Canzoni): senza, viene salvato un LoRA ogni tot epoche.')}>
            <div className="inline"><input type="checkbox" checked={!!f.keep_best} onChange={e => update({ keep_best: e.target.checked })} aria-label={t('Keep only the best LoRA', 'Tieni solo il LoRA migliore')} /></div></Field>
          <Field label={t('Stop if no improvement for (epochs)', 'Ferma se non migliora per (epoche)')} hint={held.length
            ? t('Ends the training early when the held-out songs have not improved clearly for this many epochs. 0 = never stop early.',
              'Chiude il training in anticipo se i brani mai studiati non migliorano in modo evidente per queste epoche. 0 = non fermare mai in anticipo.')
            : t('Needs at least one validation song (Songs tab).', 'Serve almeno una canzone di verifica (scheda Canzoni).')}>{number('patience', 0, 200, 'any')}</Field>
          {!(f.keep_best && held.length > 0) && <Field label={t('Save a LoRA every (epochs)', 'Salva un LoRA ogni (epoche)')} hint={t('Each save is a file of about 63 MB at rank 16; the ones you do not use can be deleted from the Results tab.',
            'Ogni salvataggio è un file di circa 63 MB a rank 16; quelli che non usi si possono cancellare dalla scheda Risultati.')}>{number('save_every', 0.25, 200, 'any')}</Field>}
          <Field label={t('Check every (epochs)', 'Verifica ogni (epoche)')} hint={t('How often progress is measured, always on the same excerpts. Each check takes a few seconds per song.', 'Ogni quanto misurare i progressi, sempre sugli stessi estratti. Ogni verifica costa qualche secondo per canzone.')}>{number('val_every', 0.25, 200, 'any')}</Field>
        </div> : <div className="grid">
          <Field label={t('Training name', 'Nome del training')} hint={t('Becomes the name of the folder with the results.', 'Diventa il nome della cartella con i risultati.')}>
            <input value={form.name} placeholder={scan ? scan.folder.split(/[\\/]/).pop() : 'my-lora'} onChange={e => updateForm({ name: e.target.value })} spellCheck={false} /></Field>
          <Field label={t('Epochs', 'Epoche')} hint={t('How many times the model goes over all the songs. Automatic follows the number of songs to train on: 16 up to 10 songs, then fewer, down to 6 from 22 songs on. In our tests with 6 to 31 songs the held-out songs were at their best after about 70 to 120 corrections in all, then the model began to memorise; "Keep only the best LoRA" keeps that point. The rule was measured with 1 song per step. Typing a number turns automatic off.',
            'Quante volte il modello ripassa tutte le canzoni. Automatico segue il numero di canzoni da studiare: 16 fino a 10 canzoni, poi meno, fino a 6 da 22 canzoni in su. Nelle nostre prove, con 6-31 canzoni, i brani mai studiati erano al meglio dopo circa 70-120 correzioni in tutto, poi il modello cominciava a imparare a memoria; "Tieni solo il LoRA migliore" conserva quel punto. La regola è misurata con 1 canzone per passo. Se scrivi un numero, l\'automatico si spegne.')}>{epochsField(1, 500, 1)}</Field>
          <Field label={t('LoRA size (rank)', 'Grandezza del LoRA (rank)')} hint={t('How much it can learn. 32 for a few songs, 64 for large datasets. Higher means a bigger file and more risk of memorising.',
            'Quanto può imparare. 32 per pochi brani, 64 per dataset grandi. Più alto = file più grande e più rischio di imparare a memoria.')}>{number('rank', 1, 256)}</Field>
          <Field label={t('Learning rate', 'Velocità di apprendimento')} hint={t('How much it corrects at each step. 0.0001 is the tested value; higher learns faster but less steadily.',
            'Quanto corregge a ogni passo. 0,0001 è il valore collaudato; più alto impara più in fretta ma in modo meno stabile.')}>{number('lr', 0.000001, 0.01, 'any')}</Field>
          <Field label={t('Maximum length (tokens)', 'Lunghezza massima (token)')} hint={t(
            `How much of a song fits in the card's memory. With ${num(Number(form.max_tokens) || 0)} tokens, songs longer than ${limitText} lose their ending. Suggested for your card: ${num(suggested)}.`,
            `Quanto di una canzone entra nella memoria della scheda. Con ${num(Number(form.max_tokens) || 0)} token le canzoni oltre ${limitText} perdono il finale. Proposta per la tua scheda: ${num(suggested)}.`)}>{number('max_tokens', 1500, 24000, 250)}</Field>
          <Field label={t('Keep only the best LoRA', 'Tieni solo il LoRA migliore')} hint={held.length
            ? t('A LoRA is saved only when the held-out songs reach a new best, and the previous one is deleted. Off: one LoRA every few epochs, as set below.',
              'Il LoRA viene salvato solo quando i brani mai studiati migliorano, e il precedente viene cancellato. Spento: un LoRA ogni tot epoche, come impostato sotto.')
            : t('Needs at least one validation song (Songs tab): without one, a LoRA is saved every few epochs.',
              'Serve almeno una canzone di verifica (scheda Canzoni): senza, viene salvato un LoRA ogni tot epoche.')}>
            <div className="inline"><input type="checkbox" checked={!!form.keep_best} onChange={e => updateForm({ keep_best: e.target.checked })} aria-label={t('Keep only the best LoRA', 'Tieni solo il LoRA migliore')} /></div></Field>
          <Field label={t('Stop if no improvement for (epochs)', 'Ferma se non migliora per (epoche)')} hint={held.length
            ? t('Ends the training early when the held-out songs have not improved clearly for this many epochs. 0 = never stop early. Keep it a multiple of "Check every".',
              'Chiude il training in anticipo se i brani mai studiati non migliorano in modo evidente per queste epoche. 0 = non fermare mai in anticipo. Meglio un multiplo di "Verifica ogni".')
            : t('Needs at least one validation song (Songs tab).', 'Serve almeno una canzone di verifica (scheda Canzoni).')}>{number('patience', 0, 500)}</Field>
          {!(form.keep_best && held.length > 0) && <Field label={t('Save a LoRA every (epochs)', 'Salva un LoRA ogni (epoche)')} hint={t('More saves let you pick the best point by ear: in our tests it fell between two saves made 5 epochs apart. Each save is a file of about 120 MB at rank 32, and the ones you do not use can be deleted afterwards.', 'Avere più salvataggi permette di scegliere a orecchio il punto migliore: nelle nostre prove cadeva tra due salvataggi distanti 5 epoche. Ogni salvataggio è un file di circa 120 MB a rank 32, e quelli che non usi si possono cancellare dopo.')}>{number('save_every', 1, 500)}</Field>}
          <Field label={t('Check every (epochs)', 'Verifica ogni (epoche)')} hint={t('How often progress is measured. Each check takes some tens of seconds.', 'Ogni quanto misurare i progressi. Ogni verifica costa qualche decina di secondi.')}>{number('val_every', 1, 500)}</Field>
          <Field label={t('Songs per step', 'Canzoni per passo')} hint={t('1 = one correction after every song (more corrections, best with few songs). 4 = steadier corrections, for large datasets.',
            '1 = una correzione dopo ogni canzone (più correzioni, consigliato con poche canzoni). 4 = correzioni più stabili, per dataset grandi.')}>{number('accum', 1, 16)}</Field>
          {scored > 0 && <Field label={t('Examples with the score (%)', 'Esempi con lo spartito (%)')} hint={t(
            `${scored} of the ${train.length} songs to train on have a score. This share of their examples carries it, the rest does not, so the LoRA learns both ways of working. 0 = as without scores. A score takes the room of 1 to 2 minutes of music, so in those examples a long song loses more of its ending.`,
            `${scored} delle ${train.length} canzoni da studiare hanno lo spartito. Questa parte dei loro esempi lo contiene, il resto no, così il LoRA impara tutti e due i modi di lavorare. 0 = come senza spartiti. Uno spartito occupa il posto di 1-2 minuti di musica, quindi in quegli esempi una canzone lunga perde più finale.`)}>{number('score_share', 0, 100, 5)}</Field>}
        </div>}
        <details>
          <summary>{t('Advanced settings', 'Impostazioni avanzate')}</summary>
          <div className="grid">
            <Field label={t('Memory and speed', 'Memoria e velocità')} hint={t('Automatic: before each song the program looks at how much graphics memory is free and uses it to go faster: a lot for the DiT, a little for the language model. Choose the least memory if you want to use other programs on the card in the meantime. The LoRA does not change.',
              'Automatico: prima di ogni canzone il programma guarda quanta memoria della scheda è libera e la usa per andare più veloce: molto per il DiT, poco per il modello di linguaggio. Scegli il minimo se nel frattempo vuoi usare altri programmi sulla scheda. Il LoRA non cambia.')}>
              <select value={form.checkpointing === 'full' ? 'full' : 'auto'} onChange={e => updateForm({ checkpointing: e.target.value })}>
                <option value="auto">{t('Automatic', 'Automatico')}</option>
                <option value="full">{t('Least memory', 'Meno memoria possibile')}</option>
              </select></Field>
            <Field label={t('Also save for ComfyUI', 'Salva anche per ComfyUI')} hint={dit
              ? t('Each LoRA is also written, under the same name, into the comfyui folder of the training, in the layout ComfyUI reads: put it in ComfyUI\'s models/loras and load it with "Load LoRA" on the model. The file here stays as it is, for "Build model". Each copy is as big as its LoRA.',
                'Ogni LoRA viene scritto anche, con lo stesso nome, nella cartella comfyui del training, nel formato che legge ComfyUI: mettilo in models/loras di ComfyUI e caricalo con "Load LoRA" sul modello. Il file qui resta com\'è, per "Crea modello". Ogni copia pesa quanto il suo LoRA.')
              : t('Each LoRA is also written, under the same name, into the comfyui folder of the training, in the layout ComfyUI reads: put it in ComfyUI\'s models/loras and load it with "Load LoRA (Model and CLIP)". The language model is the CLIP side, so "strength_clip" is its strength, and the caption must start with the trigger word: ComfyUI does not add it. The file here stays as it is, for Lucere Frequenza Studio and "Build model". Each copy is as big as its LoRA.',
                'Ogni LoRA viene scritto anche, con lo stesso nome, nella cartella comfyui del training, nel formato che legge ComfyUI: mettilo in models/loras di ComfyUI e caricalo con "Load LoRA (Model and CLIP)". Il modello di linguaggio è la parte CLIP, quindi la sua intensità è "strength_clip", e la descrizione deve iniziare con la parola chiave: ComfyUI non la aggiunge. Il file qui resta com\'è, per Lucere Frequenza Studio e "Crea modello". Ogni copia pesa quanto il suo LoRA.')}>
              <div className="inline"><input type="checkbox" checked={!!form.comfyui} onChange={e => updateForm({ comfyui: e.target.checked })} aria-label={t('Also save for ComfyUI', 'Salva anche per ComfyUI')} /></div></Field>
            {!dit && <Field label="Dropout" hint={t('A small dose of randomness that reduces memorising. 0.05 is the tested value.', 'Piccola dose di casualità che riduce l\'imparare a memoria. 0,05 è il valore collaudato.')}>{number('dropout', 0, 0.5, 0.01)}</Field>}
            <Field label={t('Clear improvement (minimum)', 'Miglioramento evidente (minimo)')} hint={t(`How much the held-out number must fall to count as an improvement for the early stop. ${dit ? '0.002' : '0.01'} is a good start.`,
              `Di quanto deve scendere il numero dei brani mai studiati perché conti come miglioramento per lo stop anticipato. ${dit ? '0,002' : '0,01'} va bene per iniziare.`)}>{number('min_delta', 0, 1, 'any')}</Field>
            <Field label={t('Random seed', 'Seme casuale')} hint={t('The same seed and settings give the same training.', 'Stesso seme e stesse impostazioni danno lo stesso training.')}>{number('seed', 0, 999999)}</Field>
            <Field label="Alpha" hint={t('How strongly the LoRA acts. Normally equal to the rank: leave it off to use that value.', 'Forza con cui il LoRA agisce. Di norma uguale al rank: lascia spento per usare quel valore.')}>
              <div className="inline"><input type="checkbox" checked={!!f.alpha_custom} onChange={e => update({ alpha_custom: e.target.checked })} aria-label={t('Use an alpha different from the rank', 'Usa un alpha diverso dal rank')} />
                <input type="number" min={0.1} max={512} step="any" disabled={!f.alpha_custom} value={f.alpha_custom ? f.alpha : f.rank} onChange={e => update({ alpha: Number(e.target.value) })} /></div></Field>
          </div>
        </details>
      </section>

      <section className="card">
        <h2>{t('Summary', 'Riepilogo')}</h2>
        <p>{t(<><b>{train.length}</b> songs to train on{held.length ? <>, <b>{held.length}</b> for validation</> : ', none for validation'} · <b>{num(Number(epochs) || 0, Number(epochs) % 1 ? 2 : 0)}</b> epochs{auto && train.length ? ' (automatic)' : ''} · <b>{num(steps)}</b> correction steps in all</>,
          <><b>{train.length}</b> canzoni da studiare{held.length ? <>, <b>{held.length}</b> di verifica</> : ', nessuna di verifica'} · <b>{num(Number(epochs) || 0, Number(epochs) % 1 ? 2 : 0)}</b> epoche{auto && train.length ? ' (automatiche)' : ''} · <b>{num(steps)}</b> passi di correzione in tutto</>)}
          {dit ? t(` · excerpts of ${num(excerpt, 1)} s`, ` · estratti di ${num(excerpt, 1)} s`)
            : form.trigger ? <> · {t('trigger word', 'parola chiave')} <code>{form.trigger}</code></> : t(' · no trigger word', ' · senza parola chiave')}
          {!dit && scored > 0 && Number(form.score_share) > 0 && t(` · ${scored} with their score, in ${num(Number(form.score_share))}% of the examples`, ` · ${scored} con lo spartito, nel ${num(Number(form.score_share))}% degli esempi`)}
          {' · tokenizer '}<b>{tokenizerName(st.tokenizer.selected)}</b>{(dit || st.tokenizer.selected === 'flash-audiotok-lm') && <> · encoder <b>{dit ? st.encoder.label
            : st.encoder.items.find((i: any) => i.id === 'acespec-v2')?.label /* the third tokenizer always reads this one */}</b></>}</p>
        {dit && <p className="soft">{t('The trigger word is not used here: the DiT reads the description the language model writes for itself, and that one never contains it.',
          'La parola chiave qui non si usa: il DiT legge la descrizione che il modello di linguaggio scrive per sé, e quella non la contiene mai.')}</p>}
        {train.length > 0 && !held.length && <p className="warn-text">{t('Without a validation song there is no way to tell whether the model learns the style or memorises the songs. You can set one in the Songs tab.',
          'Senza una canzone di verifica non si può capire se il modello impara lo stile o le canzoni a memoria. Puoi impostarne una nella scheda Canzoni.')}</p>}
        {blockers.length > 0 && <ul className="problems">{blockers.map(([text, tab]) => <li key={text}>{text} <button className="link" onClick={() => goto(tab)}>{t('Fix', 'Sistema')}</button></li>)}</ul>}
        <div className="actions">
          <button className="primary big" disabled={blockers.length > 0 || starting} onClick={start}>{starting ? t('Starting…', 'Avvio…') : t('Start training', 'Avvia il training')}</button>
          <span className="soft">{dit
            ? t('First the songs are converted to tokens and to latents (once per song), then training begins.', 'Prima converte le canzoni in token e in latenti (una volta sola per canzone), poi parte lo studio.')
            : t('First the songs are converted to tokens (once per song), then training begins.', 'Prima converte le canzoni in token (una volta sola per canzone), poi parte lo studio.')}</span>
        </div>
      </section>
    </>
  )
}
