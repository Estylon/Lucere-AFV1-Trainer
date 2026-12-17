import { useEffect, useState } from 'react'
import { get, post, num, minutes, stateLabel, tokenizerName, canOpen } from './api'
import { t, tr } from './i18n'
import LossChart from './LossChart'

/** What can be done with a training that ended half way and whose state is still on disk. */
export function Resume({ run, act, short }: { run: any, act: (fn: () => Promise<any>) => void, short?: boolean }) {
  const [asked, setAsked] = useState(false)
  const r = run.resumable
  const where = r.step > 0 ? t(`step ${num(r.step)}${run.step ? ` of ${num(run.step.total)}` : ''}, epoch ${num(r.epoch, 1)}`, `passo ${num(r.step)}${run.step ? ` di ${num(run.step.total)}` : ''}, epoca ${num(r.epoch, 1)}`)
    : t('the beginning: no step had been saved yet', "dall'inizio: nessun passo era ancora stato salvato")
  return <>
    <p>{t(`This training can go on from where it was: ${where}. Same songs, same settings, same chart.`,
      r.step > 0 ? `Questo training può continuare da dov'era: ${where}. Stesse canzoni, stesse impostazioni, stesso grafico.` : `Questo training può ripartire ${where}. Stesse canzoni, stesse impostazioni.`)}</p>
    <div className="row">
      <button className="primary" disabled={asked} onClick={() => { setAsked(true); act(() => post('/api/train/resume', { name: run.name }).finally(() => setAsked(false))) }}>{t('Resume training', 'Riprendi il training')}</button>
      {!short && <button className="danger" disabled={asked} onClick={() => { if (confirm(t(`Delete the state of this training and free ${num(r.mb)} MB? It can no longer be resumed. The saved LoRAs stay.`, `Cancellare lo stato di questo training e liberare ${num(r.mb)} MB? Non si potrà più riprendere. I LoRA salvati restano.`))) act(() => post('/api/train/forget', { name: run.name })) }}>{t(`Delete the state (${num(r.mb)} MB)`, `Cancella lo stato (${num(r.mb)} MB)`)}</button>}
    </div>
  </>
}

export default function RunView({ name, refresh, results, card }: { name: string, refresh: () => void, results?: boolean, card?: string }) {
  const [run, setRun] = useState<any>(null)
  const [error, setError] = useState('')
  const [strength, setStrength] = useState<Record<string, string>>({})
  const [stopping, setStopping] = useState(false)

  useEffect(() => {
    let alive = true
    const load = async () => { try { const r = await get('/api/run?name=' + encodeURIComponent(name)); if (alive) setRun(r) } catch (e: any) { if (alive) setError(tr(e.message)) } }
    setRun(null); setError(''); setStopping(false); load()
    const timer = setInterval(load, 2000)
    return () => { alive = false; clearInterval(timer) }
  }, [name])

  if (error && !run) return <div className="banner bad">{error}</div>
  if (!run) return <p className="soft">{t('Loading…', 'Carico…')}</p>
  const act = async (fn: () => Promise<any>) => { setError(''); try { await fn(); refresh() } catch (e: any) { setError(tr(e.message)) } }
  const STAGES: Record<string, string> = {
    tokens: t('Converting the songs to tokens', 'Converto le canzoni in token'), tokenizer: t('Loading the audio tokenizer', 'Carico il tokenizer audio'),
    model: t('Loading the Flash model', 'Carico il modello di Flash'), training: t('Training in progress', 'Training in corso'),
    latents: t('Converting the songs to latents', 'Converto le canzoni in latenti'), encoder: t('Loading the audio encoder', "Carico l'encoder audio"),
    conditions: t('Reading captions and lyrics', 'Leggo descrizioni e testi'),
  }
  const [label, tone] = run.state === 'running' && run.pause === 'paused' ? [t('paused', 'in pausa'), 'warn'] : stateLabel(run.state)
  const c = run.config, s = run.step, live = run.state === 'running'
  const dit = c.target === 'dit'                 // a LoRA for the DiT (sound) instead of the language model
  const digits = dit ? 3 : 2
  const stage = run.stage?.stage
  const tok = run.tokenized?.[0]
  const first = run.vals[0], last = run.vals[run.vals.length - 1]
  const vram = run.gpu?.vram_gb
  const merging = (file: string) => run.merges.find((m: any) => m.checkpoint === file && m.state === 'running')
  const epoch = (e: number) => num(e, e % 1 ? 1 : 0)
  // the saved LoRA closest to the check where the held-out songs scored best: past it the model is memorising
  const heldVals = run.vals.filter((v: any) => v.held != null)
  const bestVal = heldVals.length > 1 ? heldVals.reduce((a: any, b: any) => (b.held < a.held ? b : a)) : null
  const bestFile = bestVal && run.checkpoints.length > 1
    ? run.checkpoints.reduce((a: any, b: any) => (Math.abs(b.epoch - bestVal.epoch) < Math.abs(a.epoch - bestVal.epoch) ? b : a)).file : null
  const size = (mb: number) => (mb >= 1000 ? `${num(mb / 1000, 1)} GB` : `${num(mb)} MB`)
  const loraMb = run.checkpoints.reduce((a: number, k: any) => a + (k.mb || 0) + (k.comfyui_mb || 0), 0)
  const comfyCopies = run.checkpoints.some((k: any) => k.comfyui_mb != null)
  const modelsGb = run.merged.reduce((a: number, m: any) => a + (m.gb || 0), 0)

  return (
    <>
      {error && <div className="banner bad">{error}</div>}
      <section className="card">
        <h2>{run.name} <span className={'pill ' + tone}>{label}</span></h2>
        <p className="soft">{run.songs.train === 1 ? t('1 song trained on', '1 canzone studiata') : t(`${run.songs.train} songs trained on`, `${run.songs.train} canzoni studiate`)}{run.songs.held ? t(` · ${run.songs.held} for validation`, ` · ${run.songs.held} di verifica`) : ''} · rank {c.rank} · {num(c.epochs)} {t('epochs', 'epoche')} · {t('learning rate', 'velocità di apprendimento')} {c.lr}
          {card ? <> · {t('graphics card', 'scheda video')} <b>{card}</b></> : ''}{c.trigger ? <> · {t('trigger word', 'parola chiave')} <code>{c.trigger}</code></> : ''} · {dit
            ? t(`DiT · excerpts of ${num(c.window / 25, 1)} s`, `DiT · estratti di ${num(c.window / 25, 1)} s`)
            : t(`up to ${num(c.max_tokens)} tokens per song`, `fino a ${num(c.max_tokens)} token per canzone`)} · {tokenizerName(c.tokenizer)}{!dit && run.songs.score > 0 && c.score_share > 0 ? t(` · score in ${num(c.score_share)}% of the examples`, ` · spartito nel ${num(c.score_share)}% degli esempi`) : ''}</p>
          {run.stage?.score_too_long > 0 && <p className="warn-text">{t(`${run.stage.score_too_long} scores are too long for the maximum length and are not used: those songs are studied without.`, `${run.stage.score_too_long} spartiti sono troppo lunghi per la lunghezza massima e non vengono usati: quelle canzoni sono studiate senza.`)}</p>}

        {live && <>
          <p className="stage">{run.pause === 'paused' ? t('Training paused', 'Training in pausa') : STAGES[stage] || t('Preparing', 'Preparazione')}{stopping ? t(' · stop requested, saving and closing…', ' · arresto richiesto, salvo e chiudo…') : ''}</p>
          {stage !== 'training' && tok && <><div className="bar"><i style={{ width: `${100 * tok.i / tok.n}%` }} /></div>
            <p className="soft">{t(`Song ${tok.i} of ${tok.n}`, `Canzone ${tok.i} di ${tok.n}`)}: {tok.name}</p></>}
          {stage === 'training' && s && <>
            <div className="bar"><i style={{ width: `${100 * s.step / s.total}%` }} /></div>
            {run.pause === 'paused' && <p className="soft">{t(`Step ${num(s.step)} of ${num(s.total)} · epoch ${num(s.epoch, 1)}`, `Passo ${num(s.step)} di ${num(s.total)} · epoca ${num(s.epoch, 1)}`)}</p>}
            {run.pause !== 'paused' && <p className="soft">{t(`Step ${num(s.step)} of ${num(s.total)} · epoch ${num(s.epoch, 1)} · about ${minutes(s.eta_min)} left · ${dit ? `${num(s.tok_s / 25, 1)} seconds of music per second` : `${num(s.tok_s)} tokens per second`} · memory in use ${num(s.reserved_gb, 1)} GB${vram ? ` of ${num(vram, 1)}` : ''}`,
              `Passo ${num(s.step)} di ${num(s.total)} · epoca ${num(s.epoch, 1)} · mancano circa ${minutes(s.eta_min)} · ${dit ? `${num(s.tok_s / 25, 1)} secondi di musica al secondo` : `${num(s.tok_s)} token al secondo`} · memoria usata ${num(s.reserved_gb, 1)} GB${vram ? ` su ${num(vram, 1)}` : ''}`)}</p>}
            {run.pause !== 'paused' && s.kept > 0 && <p className="soft">{t(`There is memory to spare: ${s.kept} of the ${s.layers} layers are computed once instead of twice, which saves time.`,
              `C'è memoria libera: ${s.kept} strati su ${s.layers} vengono calcolati una volta sola invece di due, e si risparmia tempo.`)}</p>}
            {run.pause !== 'paused' && vram && s.reserved_gb > vram && <p className="warn-text">{t(dit ? 'The memory needed is more than the card has: training slows down a lot. Stop it and start again with shorter excerpts.' : 'The memory needed is more than the card has: training slows down a lot. Stop it and start again with a lower maximum length.',
              dit ? 'La memoria richiesta supera quella della scheda: il training rallenta molto. Fermalo e riparti con estratti più corti.' : 'La memoria richiesta supera quella della scheda: il training rallenta molto. Fermalo e riparti con una lunghezza massima più bassa.')}</p>}
          </>}
          {stage === 'training' && !s && <p className="soft">{t('First check in progress, then the training steps begin…', 'Prima verifica in corso, poi partono i passi di training…')}</p>}
          {run.pause === 'pausing' && <p className="soft">{t('Pause requested: the graphics memory is freed as soon as the song in progress is done (before the training steps begin, once they start).',
            'Pausa richiesta: la memoria della scheda video viene liberata appena finisce la canzone in corso (se i passi di training non sono ancora partiti, appena partono).')}</p>}
          {run.pause === 'paused' && <p className="banner good">{t('Training paused: the model is out of the graphics memory, which other programs can use now (this program keeps a few hundred MB). Nothing is lost: Reload and continue takes up from the same step.',
            'Training in pausa: il modello è fuori dalla memoria della scheda video, che ora possono usare altri programmi (questo programma ne tiene qualche centinaio di MB). Non si perde niente: Ricarica e riprendi riparte dallo stesso passo.')}</p>}
          {run.pause === 'paused' && run.pause_message && <p className="warn-text">{tr(run.pause_message)}</p>}
          {run.pause === 'paused' && run.kept && <p className="soft">{t('Its state is on disk too: you can even turn the computer off, then resume it from Results.',
            'Il suo stato è anche su disco: puoi perfino spegnere il computer e riprenderlo poi da Risultati.')}</p>}
          {run.unkept && <p className="warn-text">{tr(run.unkept)}</p>}
          {run.pause === 'resuming' && <p className="soft">{t('Loading the model back into the graphics memory…', 'Ricarico il modello nella memoria della scheda video…')}</p>}
          <div className="row">
            {!run.pause && <button disabled={stopping} title={t('Takes the model out of the graphics memory and waits, so that you can open other programs. The training is not lost.', 'Toglie il modello dalla memoria della scheda video e aspetta, così puoi aprire altri programmi. Il training non si perde.')}
              onClick={() => act(() => post('/api/train/pause', { name, on: true }))}>{t('Pause and free VRAM', 'Pausa e libera VRAM')}</button>}
            {(run.pause === 'paused' || run.pause === 'pausing') && <button className="primary" disabled={stopping}
              onClick={() => act(() => post('/api/train/pause', { name, on: false }))}>{run.pause === 'paused' ? t('Reload and continue', 'Ricarica e riprendi') : t('Cancel the pause', 'Annulla la pausa')}</button>}
            <button disabled={stopping} onClick={() => { setStopping(true); act(() => post('/api/train/stop', { name })) }}>{t('Stop and save', 'Ferma e salva')}</button>
            <button className="danger" onClick={() => { if (confirm(t('Stop right now? The last minutes of work are lost (five at most); from there it can be resumed later.', 'Fermare subito? Si perdono gli ultimi minuti di lavoro (cinque al massimo); da lì si potrà riprendere in seguito.'))) act(() => post('/api/train/stop', { name, force: true })) }}>{t('Stop now', 'Ferma subito')}</button>
          </div>
        </>}
        {run.state === 'done' && <p>{t(`Training completed in ${minutes(run.minutes)}.`, `Training completato in ${minutes(run.minutes)}.`)}</p>}
        {run.message && <p>{tr(run.message)}</p>}
        {run.error && <div className="banner bad">{tr(run.error)}</div>}
        {run.state === 'interrupted' && <p className="warn-text">{t('The training ended without finishing (computer turned off, or stopped at once). The LoRAs already saved can still be used.',
          'Il training si è interrotto senza concludere (computer spento o arresto immediato). I LoRA già salvati restano utilizzabili.')}</p>}
        {!live && run.resumable && <Resume run={run} act={act} />}
        {run.skipped.length > 0 && <details open><summary>{t(`${run.skipped.length} songs skipped`, `${run.skipped.length} canzoni saltate`)}</summary>
          <ul className="problems">{run.skipped.map((k: any, i: number) => <li key={i}><b>{k.name}</b>: {tr(k.reason)}</li>)}</ul></details>}
      </section>

      <section className="card">
        <h2>{t('How it is learning', 'Come sta imparando')}</h2>
        {first && last && <div className="facts">
          <div className="fact"><span>{t('Trained songs', 'Brani studiati')}</span><b>{num(first.train, digits)} → {num(last.train, digits)}</b></div>
          {last.held != null && <div className="fact"><span>{t('Held-out songs', 'Brani mai studiati')}</span><b>{num(first.held, digits)} → {num(last.held, digits)}</b></div>}
          {last.held_given_score != null && <div className="fact"><span>{t('Held-out, score given', 'Mai studiati, con spartito')}</span><b>{num(first.held_given_score, digits)} → {num(last.held_given_score, digits)}</b></div>}
          {last.held_score != null && <div className="fact"><span>{t('Their scores', 'I loro spartiti')}</span><b>{num(first.held_score, digits)} → {num(last.held_score, digits)}</b></div>}
        </div>}
        <LossChart steps={dit ? [] : run.steps || []} vals={run.vals} fine={dit} />
        <p className="soft">{dit ? t('The number is how far the sound the model paints is from the real recording, measured every time on the same excerpts with the same noise: the lower, the closer. It moves little (a few hundredths over a whole training). If "trained songs" keeps falling while "held-out songs" stops falling or rises, the model is memorising the songs: a LoRA from an earlier epoch is the better pick.',
          'Il numero dice quanto il suono dipinto dal modello è lontano dalla registrazione vera, misurato ogni volta sugli stessi estratti con lo stesso rumore: più è basso, più è vicino. Si muove poco (qualche centesimo in tutto un training). Se "brani studiati" scende ma "brani mai studiati" smette di scendere o risale, il modello sta imparando le canzoni a memoria: conviene usare un LoRA di un\'epoca precedente.') : t('The number is how "surprised" the model is by the music: the lower it is, the more natural the music seems to it. If "trained songs" keeps falling while "held-out songs" stops falling or rises, the model is memorising the songs: a LoRA from an earlier epoch is the better pick.',
          'Il numero dice quanto il modello "si sorprende" davanti alla musica: più è basso, più la trova naturale. Se "brani studiati" scende ma "brani mai studiati" smette di scendere o risale, il modello sta imparando le canzoni a memoria: conviene usare un LoRA di un\'epoca precedente.')}</p>
        {run.vals.length > 0 && <details><summary>{t('Table of the checks', 'Tabella delle verifiche')}</summary>
          <table className="plain"><thead><tr><th>{t('Epoch', 'Epoca')}</th><th className="r">{t('Trained songs', 'Brani studiati')}</th>{last.held != null && <th className="r">{t('Held-out songs', 'Brani mai studiati')}</th>}</tr></thead>
            <tbody>{run.vals.map((v: any) => <tr key={v.step}><td>{epoch(v.epoch)}</td><td className="r">{num(v.train, digits + 1)}</td>{last.held != null && <td className="r">{v.held != null ? num(v.held, digits + 1) : '—'}</td>}</tr>)}</tbody></table>
        </details>}
      </section>

      {(results || run.checkpoints.length > 0) && <section className="card">
        <h2>{t('Saved LoRAs', 'LoRA salvati')}</h2>
        {!run.checkpoints.length && <p className="soft">{t('Nothing saved yet.', 'Ancora nessun salvataggio.')}</p>}
        {run.checkpoints.length > 0 && <>
          {dit && <><p className="soft">{t(<>Each row is the LoRA at one point of the training: a small file, and the only thing you need to keep. It changes the DiT, the part of Flash that turns the written song into sound. No program loads a DiT LoRA as a file yet (Lucere Frequenza Studio included): "Build model" makes a complete Flash model folder with the LoRA merged in (about 6 GB, rebuilt in a minute from the small file), to give as the models folder to the program you use with Flash.</>,
            <>Ogni riga è il LoRA a un certo punto del training: un file piccolo, ed è l'unica cosa da conservare. Modifica il DiT, la parte di Flash che trasforma la canzone scritta in suono. Nessun programma carica ancora un LoRA del DiT come file (nemmeno Lucere Frequenza Studio): "Crea modello" produce una cartella modello completa di Flash con il LoRA fuso dentro (circa 6 GB, si ricrea in un minuto dal file piccolo), da indicare come cartella dei modelli al programma che usi con Flash.</>)}</p>
          <p className="soft">{t('Strength 1 is the LoRA as trained, and in our listening tests it was the clean one: the change is small. At 2 we heard artifacts, at 3 the sound turned metallic. Its effect is on the sound; a voice and a style come from a language-model LoRA.',
            'L\'intensità 1 è il LoRA così com\'è, e nelle nostre prove di ascolto è quella pulita: il cambiamento è piccolo. A 2 abbiamo sentito artefatti, a 3 il suono è diventato metallico. Il suo effetto è sul suono; una voce e uno stile arrivano da un LoRA del modello di linguaggio.')}</p></>}
          {!dit && <><p className="soft">{t(<>Each row is the LoRA at one point of the training: a small file, and the only thing you need to keep. <a href="https://github.com/Estylon/Lucere-Frequenza-Studio" target="_blank" rel="noreferrer">Lucere Frequenza Studio</a> loads the file as it is (Load LoRA) and adds its trigger word by itself. The official engine alone cannot load a LoRA: for it, "Build model" makes a complete Flash folder with that LoRA merged in. It takes a few seconds and about 4 GB, and you can delete it and build it again whenever you like.</>,
            <>Ogni riga è il LoRA a un certo punto del training: un file piccolo, ed è l'unica cosa da conservare. <a href="https://github.com/Estylon/Lucere-Frequenza-Studio" target="_blank" rel="noreferrer">Lucere Frequenza Studio</a> carica il file così com'è (Carica LoRA) e aggiunge da solo la sua parola chiave. Il motore ufficiale da solo non sa caricare un LoRA: per quello, "Crea modello" produce una cartella completa di Flash con quel LoRA fuso dentro. Richiede pochi secondi e circa 4 GB, e si può cancellare e ricreare quando vuoi.</>)}</p>
          <p className="soft">{t('Strength 1 is the LoRA as trained. Higher values push its effect, but they also make the model drop the lyrics: in our tests the words held up to about 1.2, from 1.5 the voice drifted into wordless singing, and near 3 songs failed to generate. Raise it in small steps and listen.',
            'L\'intensità 1 è il LoRA così com\'è. Valori più alti ne accentuano l\'effetto, ma fanno anche perdere il testo: nelle nostre prove le parole hanno retto fino a circa 1,2, da 1,5 la voce scivolava in vocalizzi senza parole e vicino a 3 le canzoni non venivano generate. Alzala a piccoli passi e ascolta.')}</p></>}
          {comfyCopies && <p className="soft">{t(<>A copy of each LoRA for ComfyUI, with the same name, is in <code>{run.comfyui_folder}</code>: put it in ComfyUI's models/loras. {dit
            ? <>Load it with "Load LoRA" on the model.</>
            : <>Load it with "Load LoRA (Model and CLIP)": the language model is the CLIP side, so "strength_clip" is its strength, and the caption must start with the trigger word.</>} Deleting a LoRA here deletes its copy too.</>,
            <>Una copia di ogni LoRA per ComfyUI, con lo stesso nome, è in <code>{run.comfyui_folder}</code>: mettila in models/loras di ComfyUI. {dit
            ? <>Caricala con "Load LoRA" sul modello.</>
            : <>Caricala con "Load LoRA (Model and CLIP)": il modello di linguaggio è la parte CLIP, quindi la sua intensità è "strength_clip", e la descrizione deve iniziare con la parola chiave.</>} Cancellando un LoRA qui si cancella anche la sua copia.</>)}</p>}
          <table className="plain checkpoints"><thead><tr><th>LoRA</th><th className="r">{t('Epoch', 'Epoca')}</th><th className="r">{t('Size', 'Peso')}</th><th>{t('Strength', 'Intensità')}</th><th></th></tr></thead>
            <tbody>{run.checkpoints.map((k: any) => <tr key={k.file}>
              <td><code>{k.file}</code>{k.file === bestFile && <> <span className="pill good" title={t('The save closest to the check where the held-out songs scored best', 'Il salvataggio più vicino alla verifica in cui i brani mai studiati sono andati meglio')}>{t('best check', 'verifica migliore')}</span></>}</td>
              <td className="r">{epoch(k.epoch)}</td><td className="r">{size(k.mb)}</td>
              <td><input className="tiny" type="number" min={0.1} max={3} step={0.05} value={strength[k.file] ?? '1'} aria-label={t('Strength for ', 'Intensità per ') + k.file}
                onChange={e => setStrength({ ...strength, [k.file]: e.target.value })} /></td>
              <td><button disabled={!!merging(k.file)} onClick={() => act(() => post('/api/merge', { run: run.name, checkpoint: k.file, strength: Number(strength[k.file] ?? 1) || 1 }))}>
                {merging(k.file) ? t('Building the model…', 'Creo il modello…') : t('Build model', 'Crea modello')}</button>
                {' '}<button className="danger" disabled={!!merging(k.file)} onClick={() => { if (confirm(t(`Delete ${k.file}? It cannot be recovered. Models already built from it keep working.`, `Cancellare ${k.file}? Non si può recuperare. I modelli già creati da questo LoRA continuano a funzionare.`))) act(() => post('/api/checkpoint/delete', { run: run.name, file: k.file })) }}>{t('Delete', 'Cancella')}</button></td>
            </tr>)}</tbody></table>
          <p className="soft">{t(`On disk: ${size(loraMb)} of LoRA files`, `Su disco: ${size(loraMb)} di file LoRA`)}{run.merged.length > 0 ? t(` · ${num(modelsGb, 1)} GB of built models`, ` · ${num(modelsGb, 1)} GB di modelli creati`) : ''}.
            {run.checkpoints.length > 1 ? t(' The saves you will not use can be deleted: one LoRA is enough.', ' I salvataggi che non userai si possono cancellare: basta un solo LoRA.') : ''}</p>
        </>}
        {run.merges.filter((m: any) => m.state === 'error').map((m: any, i: number) => <div key={i} className="banner bad">{t('Model not built', 'Modello non creato')} ({m.checkpoint}): {m.error}</div>)}
        {run.merged.length > 0 && <>
          <h3>{t('Models ready', 'Modelli pronti')}</h3>
          <ul className="models">{run.merged.map((m: any) => <li key={m.folder}>
            <div><b>{m.checkpoint}</b> · {t('strength', 'intensità')} {num(m.strength, 2)} · {num(m.gb, 1)} GB<br /><code>{m.folder}</code></div>
            <div className="row">{canOpen() && <button onClick={() => post('/api/open', { path: m.folder })}>{t('Open folder', 'Apri cartella')}</button>}
              <button className="danger" onClick={() => { if (confirm(t(`Delete this built model and free ${num(m.gb, 1)} GB? The LoRA file and the original Flash model are not touched; you can build it again in a few seconds.`, `Cancellare questo modello e liberare ${num(m.gb, 1)} GB? Il file del LoRA e il modello originale di Flash non vengono toccati; puoi ricrearlo in pochi secondi.`))) act(() => post('/api/model/delete', { run: run.name, name: m.name })) }}>{t('Delete', 'Cancella')}</button></div>
          </li>)}</ul>
          <p className="soft">{dit ? t(<>To generate with the LoRA, give one of these folders as the models folder to the program you use with Flash (for the official engine: <code>acemusic serve --models "folder"</code>). Inside, <code>dit</code> holds the merged LoRA; <code>lm</code> and <code>decoder</code> are links to the originals.</>,
            <>Per generare con il LoRA, indica una di queste cartelle come cartella dei modelli al programma che usi con Flash (per il motore ufficiale: <code>acemusic serve --models "cartella"</code>). Dentro, <code>dit</code> contiene il LoRA fuso; <code>lm</code> e <code>decoder</code> sono collegamenti agli originali.</>)
            : t(<>To generate with the LoRA, give one of these folders as the models folder to the program you use with Flash (for the official engine: <code>acemusic serve --models "folder"</code>). Inside, <code>lm</code> holds the merged LoRA; <code>dit</code> and <code>decoder</code> are links to the originals.</>,
            <>Per generare con il LoRA, indica una di queste cartelle come cartella dei modelli al programma che usi con Flash (per il motore ufficiale: <code>acemusic serve --models "cartella"</code>). Dentro, <code>lm</code> contiene il LoRA fuso; <code>dit</code> e <code>decoder</code> sono collegamenti agli originali.</>)}</p>
        </>}
        {canOpen()
          ? <div className="row"><button onClick={() => post('/api/open', { path: run.folder })}>{t('Open the training folder', 'Apri la cartella del training')}</button></div>
          : <p className="soft">{t('Training folder', 'Cartella del training')}: <code>{run.folder}</code></p>}
      </section>}

      {run.log && <section className="card"><details><summary>{t('Technical messages', 'Messaggi tecnici')}</summary><pre className="log">{run.log}</pre></details></section>}
    </>
  )
}
