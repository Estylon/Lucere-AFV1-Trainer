import { useState } from 'react'
import { post, num } from './api'
import { t, tr } from './i18n'

export function Status({ ok, children }: { ok: boolean | 'busy', children: any }) {
  return <span className={'pill ' + (ok === 'busy' ? 'info' : ok ? 'good' : 'warn')}>{children}</span>
}

export function FolderField({ value, onChange, title, placeholder }: { value: string, onChange: (v: string) => void, title: string, placeholder: string }) {
  const [text, setText] = useState(value)
  const [busy, setBusy] = useState(false)
  const [last, setLast] = useState(value)
  if (value !== last) { setLast(value); setText(value) }     // the saved value changed elsewhere
  const browse = async () => {
    setBusy(true)
    try { const r = await post('/api/pick-folder', { title }); if (r.path) { setText(r.path); onChange(r.path) } } finally { setBusy(false) }
  }
  return (
    <div className="folder">
      <input value={text} placeholder={placeholder} spellCheck={false} aria-label={title}
        onChange={e => setText(e.target.value)} onBlur={() => text !== value && onChange(text.trim())}
        onKeyDown={e => e.key === 'Enter' && onChange(text.trim())} />
      <button onClick={browse} disabled={busy}>{busy ? t('Choose in the dialog…', 'Scegli nella finestra…') : t('Browse…', 'Sfoglia…')}</button>
    </div>
  )
}

export default function Setup({ st, refresh, next }: any) {
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const torch = st.system.torch, tk = st.tokenizer, m = st.model
  const allReady = torch.cuda && tk.ready && m.usable
  const act = async (fn: () => Promise<any>) => { setError(''); try { await fn(); await refresh() } catch (e: any) { setError(tr(e.message)) } }

  return (
    <>
      <header className="page"><h1>{t('Setup', 'Preparazione')}</h1>
        <p>{t('Three things must be ready before you can train a LoRA. The program installs the first two; you point it at the third.',
          'Tre cose devono essere pronte prima di allenare un LoRA. Le prime due le installa il programma, la terza la indichi tu.')}</p></header>
      {error && <div className="banner bad">{error}</div>}

      <section className="card">
        <h2>1 · {t('Python and PyTorch', 'Python e PyTorch')} <Status ok={!!torch.cuda}>{torch.cuda ? t('ready', 'pronto') : t('needs fixing', 'da sistemare')}</Status></h2>
        {torch.cuda
          ? <p>{t(<>PyTorch {torch.version} sees <b>{torch.gpu}</b> with {num(torch.vram_gb, 1)} GB of memory.</>,
            <>PyTorch {torch.version} vede la scheda <b>{torch.gpu}</b> con {num(torch.vram_gb, 1)} GB di memoria.</>)}</p>
          : <p>{torch.version
            ? t(`PyTorch ${torch.version} is installed but cannot see an NVIDIA graphics card.`, `PyTorch ${torch.version} è installato ma non vede una scheda video NVIDIA.`)
            : t('PyTorch is not installed.', 'PyTorch non risulta installato.')} {t(<>Close the program, run <b>Install.bat</b>, then open it again.</>, <>Chiudi il programma ed esegui <b>Install.bat</b>, poi riapri.</>)}</p>}
        <p className="soft">{t('Installed by Install.bat inside the program folder (.venv); nothing else on the computer is touched.',
          'Installati da Install.bat nella cartella del programma (.venv), senza toccare il resto del computer.')}</p>
        <button disabled={checking} onClick={async () => { setChecking(true); await act(() => post('/api/system/refresh')); setChecking(false) }}>
          {checking ? t('Checking…', 'Controllo…') : t('Check again', 'Ricontrolla')}</button>
      </section>

      <section className="card">
        <h2>2 · {t('Audio tokenizer', 'Tokenizer audio')} <Status ok={tk.downloading ? 'busy' : tk.ready}>
          {tk.downloading ? t('downloading', 'scaricamento') : tk.ready ? t('ready', 'pronto') : t('not downloaded', 'da scaricare')}</Status></h2>
        <p>{t('Turns your songs into the "tokens" Flash\'s model writes when it composes. Without it the model cannot learn from real audio.',
          'Trasforma le tue canzoni nei "token" che il modello di Flash scrive quando compone. Senza, il modello non può studiare audio vero.')}</p>
        {tk.downloading && <>
          <div className="bar"><i style={{ width: `${Math.min(100, 100 * (tk.bytes || 0) / tk.total)}%` }} /></div>
          <p className="soft">{num((tk.bytes || 0) / 1e6)} MB {t('of about', 'di circa')} {num(tk.total / 1e6)} MB</p>
        </>}
        {!tk.ready && !tk.downloading && <button className="primary" onClick={() => act(() => post('/api/tokenizer/download'))}>{t('Download the tokenizer (1.7 GB)', 'Scarica il tokenizer (1,7 GB)')}</button>}
        {tk.error && <pre className="log">{tk.error}</pre>}
        <p className="soft">{t(<>This is the community's WannabeTokenizer V3 ({tk.repo} on Hugging Face), because Flash's own tokenizer has not been released.
          It is unofficial and its page states no licence; it is built on YuE2, whose weights are non-commercial (CC BY-NC 4.0), so treat it as non-commercial.</>,
          <>È il WannabeTokenizer V3 della comunità ({tk.repo} su Hugging Face), perché quello ufficiale di Flash non è stato pubblicato.
          Non è ufficiale e la sua pagina non indica una licenza; si basa su YuE2, i cui pesi sono non commerciali (CC BY-NC 4.0): consideralo non commerciale.</>)}</p>
      </section>

      <section className="card">
        <h2>3 · {t('ACE Music V1 Flash model', 'Modello ACE Music V1 Flash')} <Status ok={m.usable}>{m.usable ? t('ready', 'pronto') : t('not set', 'da indicare')}</Status></h2>
        <p>{t(<>The folder of the original model, the one holding the <code>lm</code>, <code>dit</code> and <code>decoder</code> subfolders. The program only reads it and never changes it.</>,
          <>La cartella del modello originale, quella che contiene le sottocartelle <code>lm</code>, <code>dit</code> e <code>decoder</code>. Il programma la legge soltanto: non la modifica mai.</>)}</p>
        <FolderField value={m.path} title={t('ACE Music V1 Flash model folder', 'Cartella del modello ACE Music V1 Flash')}
          placeholder={t('Example: D:\\models\\ACE-Music-V1-Flash', 'Esempio: D:\\modelli\\ACE-Music-V1-Flash')}
          onChange={v => act(() => post('/api/settings', { model_dir: v }))} />
        {m.path && m.problems.length > 0 && <ul className={'problems' + (m.usable ? ' soft' : '')}>{m.problems.map((p: string) => <li key={p}>{tr(p)}</li>)}</ul>}
      </section>

      <div className="actions">
        <button className="primary" disabled={!allReady} onClick={next}>{t('Next: choose the songs', 'Avanti: scegli le canzoni')}</button>
        {!allReady && <span className="soft">{t('Complete the three points above to continue.', 'Completa i tre punti qui sopra per proseguire.')}</span>}
      </div>
    </>
  )
}
