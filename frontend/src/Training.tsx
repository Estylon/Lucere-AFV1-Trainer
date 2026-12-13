import { useState } from 'react'
import { post, num, duration, tokenizerName } from './api'
import { t, tr } from './i18n'
import RunView from './RunView'

function Field({ label, hint, children }: { label: string, hint: string, children: any }) {
  return <label className="field"><span>{label}</span>{children}<small>{hint}</small></label>
}

export default function Training({ st, ready, scan, roles, form, updateForm, refresh, goto, openRun }: any) {
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)

  if (st.running) return <>
    <header className="page"><h1>Training</h1><p>{t('You can close this window: the training carries on. Leave the black Start.bat window open; if it gets closed, start the program again: a training that is still running is found and shown here.',
      'Puoi chiudere questa finestra: il training continua. Lascia aperta la finestra nera di Start.bat; se viene chiusa, riavvia il programma: un training ancora in corso viene ritrovato e mostrato qui.')}</p></header>
    <RunView name={st.running} refresh={refresh} />
  </>

  const usable = (scan?.songs || []).filter((s: any) => !s.problems.length)
  const role = (s: any) => roles[s.path] || 'train'
  const train = usable.filter((s: any) => role(s) === 'train'), held = usable.filter((s: any) => role(s) === 'held')
  const blockers = [
    !ready.system && [t('PyTorch cannot see the graphics card', 'PyTorch non vede la scheda video'), 'setup'],
    !ready.tokenizer && [t('The audio tokenizer is not installed', 'Il tokenizer audio non è installato'), 'setup'],
    !ready.model && [t('The Flash model folder is missing', 'Manca la cartella del modello di Flash'), 'setup'],
    !train.length && [t('No song to train on', 'Nessuna canzone da studiare'), 'dataset'],
  ].filter(Boolean) as [string, string][]
  const number = (key: string, min: number, max: number, step: number | string = 1) =>
    <input type="number" min={min} max={max} step={step} value={form[key]} onChange={e => updateForm({ [key]: e.target.value === '' ? '' : Number(e.target.value) })} />
  const steps = Math.ceil(train.length * (Number(form.epochs) || 0) / Math.max(1, Number(form.accum) || 1))
  const limit = ((Number(form.max_tokens) || 0) - 1200) / 25
  const limitText = limit > 0 ? duration(limit) : '0:00'
  const last = st.runs[0]

  const start = async () => {
    setStarting(true); setError('')
    try {
      await post('/api/train/start', { ...form, alpha: form.alpha_custom ? form.alpha : null, dataset_dir: scan.folder,
        songs: [...train, ...held].map((s: any) => ({ path: s.path, role: role(s) })) })
      await refresh()
    } catch (e: any) { setError(tr(e.message)) } finally { setStarting(false) }
  }

  return (
    <>
      <header className="page"><h1>Training</h1><p>{t('The suggested settings are a good place to start. Each one says what it changes.', 'Le impostazioni proposte vanno bene per iniziare. Ogni voce spiega cosa cambia.')}</p></header>
      {error && <div className="banner bad">{error}</div>}
      {last && last.state !== 'running' && <div className="banner">{t('Last training', 'Ultimo training')}: <b>{last.name}</b>. <button className="link" onClick={() => openRun(last.name)}>{t('See the results', 'Vedi i risultati')}</button></div>}

      <section className="card">
        <h2>{t('Settings', 'Impostazioni')}</h2>
        <div className="grid">
          <Field label={t('Training name', 'Nome del training')} hint={t('Becomes the name of the folder with the results.', 'Diventa il nome della cartella con i risultati.')}>
            <input value={form.name} placeholder={scan ? scan.folder.split(/[\\/]/).pop() : 'my-lora'} onChange={e => updateForm({ name: e.target.value })} spellCheck={false} /></Field>
          <Field label={t('Epochs', 'Epoche')} hint={t('How many times the model goes over all the songs. Few songs: 20-30. Many songs (100 or more): 4-8.',
            'Quante volte il modello ripassa tutte le canzoni. Poche canzoni: 20-30. Molte canzoni (100 o più): 4-8.')}>{number('epochs', 1, 500)}</Field>
          <Field label={t('LoRA size (rank)', 'Grandezza del LoRA (rank)')} hint={t('How much it can learn. 32 for a few songs, 64 for large datasets. Higher means a bigger file and more risk of memorising.',
            'Quanto può imparare. 32 per pochi brani, 64 per dataset grandi. Più alto = file più grande e più rischio di imparare a memoria.')}>{number('rank', 1, 256)}</Field>
          <Field label={t('Learning rate', 'Velocità di apprendimento')} hint={t('How much it corrects at each step. 0.0001 is the tested value; higher learns faster but less steadily.',
            'Quanto corregge a ogni passo. 0,0001 è il valore collaudato; più alto impara più in fretta ma in modo meno stabile.')}>{number('lr', 0.000001, 0.01, 'any')}</Field>
          <Field label={t('Maximum length (tokens)', 'Lunghezza massima (token)')} hint={t(
            `How much of a song fits in the card's memory. With ${num(Number(form.max_tokens) || 0)} tokens, songs longer than ${limitText} lose their ending. Suggested for your card: ${num(st.system.suggested_max_tokens)}.`,
            `Quanto di una canzone entra nella memoria della scheda. Con ${num(Number(form.max_tokens) || 0)} token le canzoni oltre ${limitText} perdono il finale. Proposta per la tua scheda: ${num(st.system.suggested_max_tokens)}.`)}>{number('max_tokens', 1500, 24000, 250)}</Field>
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
        </div>
        <details>
          <summary>{t('Advanced settings', 'Impostazioni avanzate')}</summary>
          <div className="grid">
            <Field label="Dropout" hint={t('A small dose of randomness that reduces memorising. 0.05 is the tested value.', 'Piccola dose di casualità che riduce l\'imparare a memoria. 0,05 è il valore collaudato.')}>{number('dropout', 0, 0.5, 0.01)}</Field>
            <Field label={t('Clear improvement (minimum)', 'Miglioramento evidente (minimo)')} hint={t('How much the held-out number must fall to count as an improvement for the early stop. 0.01 is a good start.',
              'Di quanto deve scendere il numero dei brani mai studiati perché conti come miglioramento per lo stop anticipato. 0,01 va bene per iniziare.')}>{number('min_delta', 0, 1, 0.005)}</Field>
            <Field label={t('Random seed', 'Seme casuale')} hint={t('The same seed and settings give the same training.', 'Stesso seme e stesse impostazioni danno lo stesso training.')}>{number('seed', 0, 999999)}</Field>
            <Field label="Alpha" hint={t('How strongly the LoRA acts. Normally equal to the rank: leave it off to use that value.', 'Forza con cui il LoRA agisce. Di norma uguale al rank: lascia spento per usare quel valore.')}>
              <div className="inline"><input type="checkbox" checked={!!form.alpha_custom} onChange={e => updateForm({ alpha_custom: e.target.checked })} aria-label={t('Use an alpha different from the rank', 'Usa un alpha diverso dal rank')} />
                <input type="number" min={0.1} max={512} step="any" disabled={!form.alpha_custom} value={form.alpha_custom ? form.alpha : form.rank} onChange={e => updateForm({ alpha: Number(e.target.value) })} /></div></Field>
          </div>
        </details>
      </section>

      <section className="card">
        <h2>{t('Summary', 'Riepilogo')}</h2>
        <p>{t(<><b>{train.length}</b> songs to train on{held.length ? <>, <b>{held.length}</b> for validation</> : ', none for validation'} · <b>{num(steps)}</b> correction steps in all</>,
          <><b>{train.length}</b> canzoni da studiare{held.length ? <>, <b>{held.length}</b> di verifica</> : ', nessuna di verifica'} · <b>{num(steps)}</b> passi di correzione in tutto</>)}
          {form.trigger ? <> · {t('trigger word', 'parola chiave')} <code>{form.trigger}</code></> : t(' · no trigger word', ' · senza parola chiave')}
          {' · tokenizer '}<b>{tokenizerName(st.tokenizer.selected)}</b></p>
        {train.length > 0 && !held.length && <p className="warn-text">{t('Without a validation song there is no way to tell whether the model learns the style or memorises the songs. You can set one in the Songs tab.',
          'Senza una canzone di verifica non si può capire se il modello impara lo stile o le canzoni a memoria. Puoi impostarne una nella scheda Canzoni.')}</p>}
        {blockers.length > 0 && <ul className="problems">{blockers.map(([text, tab]) => <li key={text}>{text} <button className="link" onClick={() => goto(tab)}>{t('Fix', 'Sistema')}</button></li>)}</ul>}
        <div className="actions">
          <button className="primary big" disabled={blockers.length > 0 || starting} onClick={start}>{starting ? t('Starting…', 'Avvio…') : t('Start training', 'Avvia il training')}</button>
          <span className="soft">{t('First the songs are converted to tokens (once per song), then training begins.', 'Prima converte le canzoni in token (una volta sola per canzone), poi parte lo studio.')}</span>
        </div>
      </section>
    </>
  )
}
