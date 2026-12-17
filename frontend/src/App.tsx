import { useCallback, useEffect, useRef, useState } from 'react'
import { get, post, num, setHost, windows, cardName } from './api'
import { lang, setLang, t, Lang } from './i18n'
import Setup from './Setup'
import Dataset from './Dataset'
import Training from './Training'
import Results from './Results'

export type Roles = Record<string, 'train' | 'held' | 'skip'>
type Tab = 'setup' | 'dataset' | 'training' | 'results'

export default function App() {
  const [st, setSt] = useState<any>(null)
  const [offline, setOffline] = useState(false)
  const [tab, setTab] = useState<Tab>('setup')
  const [scan, setScan] = useState<any>(null)
  const [roles, setRoles] = useState<Roles>({})
  const [form, setForm] = useState<any>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [language, setLanguage] = useState<Lang>(lang())
  const started = useRef(false)

  const refresh = useCallback(async () => {
    try { setSt(await get('/api/state')); setOffline(false) } catch { setOffline(true) }
  }, [])
  useEffect(() => { refresh(); const timer = setInterval(refresh, 2000); return () => clearInterval(timer) }, [refresh])

  // First answer from the server: restore the last form and open the tab that needs attention.
  useEffect(() => {
    if (!st || started.current) return
    started.current = true
    const saved = st.settings.form || {}
    setForm({ ...st.defaults, max_tokens: st.system.suggested_max_tokens, name: '', trigger: '', target: 'lm', ...saved,
      dit: { ...st.dit_defaults, ...(saved.dit || {}) } })
    if (!st.system.gpus) return
    const ready = st.system.torch.cuda && st.tokenizer.ready && st.model.usable
    setTab(st.running.length ? 'training' : ready ? 'dataset' : 'setup')
  }, [st])

  const updateForm = (patch: any) => setForm((f: any) => {
    const next = { ...f, ...patch }
    post('/api/settings', { form: next }).catch(() => {})
    return next
  })
  const switchLanguage = (l: Lang) => { setLang(l); setLanguage(l) }

  if (!st || !form) return <div className="boot">{offline
    ? t('The program is not answering. Check that the window it was started from is still open: the black Start.bat window on Windows, the terminal of start.sh on Linux.',
      'Il programma non risponde. Controlla che la finestra da cui è stato avviato sia ancora aperta: la finestra nera di Start.bat su Windows, il terminale di start.sh su Linux.')
    : t('Starting…', 'Avvio…')}</div>
  setHost(st.system)
  // The program was updated while it was open: these pages are new, the server that answers them is still the old one.
  if (!st.system.gpus) return <div className="boot">{t('The program has been updated. Close it and start it again to go on: a training in progress is not lost, it is found again at the next start.',
    'Il programma è stato aggiornato. Chiudilo e riavvialo per continuare: un training in corso non si perde, viene ritrovato al prossimo avvio.')}</div>

  const TABS: { id: Tab, label: string, hint: string }[] = [
    { id: 'setup', label: t('Setup', 'Preparazione'), hint: t('What you need to begin', 'Cosa serve per partire') },
    { id: 'dataset', label: t('Songs', 'Canzoni'), hint: t('The material to learn from', 'Il materiale da studiare') },
    { id: 'training', label: 'Training', hint: t('Start and progress', 'Avvio e avanzamento') },
    { id: 'results', label: t('Results', 'Risultati'), hint: t('The LoRAs you made', 'I LoRA ottenuti') },
  ]
  const ready = { system: !!st.system.torch.cuda, tokenizer: !!st.tokenizer.ready, model: !!st.model.usable,
    encoder: !!st.encoder.ready, dit: !!st.model.dit_usable }
  const songs = (scan?.songs || []).filter((s: any) => !s.problems.length)
  const marks: Record<Tab, string> = {
    setup: ready.system && ready.tokenizer && ready.model ? 'ok' : 'todo',
    dataset: songs.some((s: any) => (roles[s.path] || 'train') === 'train') ? 'ok' : 'todo',
    training: st.running.length ? 'live' : '',
    results: st.runs.length ? String(st.runs.length) : '',
  }
  const gpus: any[] = st.system.gpus

  return (
    <div className="shell" key={language}>
      <nav className="side">
        <div className="brand">Lucere <b>AFV1 Trainer</b><span>{t('LoRA training for ACE Music V1 Flash', 'LoRA per ACE Music V1 Flash')}</span></div>
        {TABS.map((item, i) => (
          <button key={item.id} className={'step' + (tab === item.id ? ' on' : '')} onClick={() => setTab(item.id)} aria-current={tab === item.id ? 'page' : undefined}>
            <span className="n">{i + 1}</span>
            <span className="txt"><b>{item.label}</b><small>{item.hint}</small></span>
            {marks[item.id] === 'ok' && <span className="mark good" title={t('Ready', 'Pronto')}>✓</span>}
            {marks[item.id] === 'todo' && <span className="mark todo" title={t('To complete', 'Da completare')}>•</span>}
            {marks[item.id] === 'live' && <span className="mark live" title={t('Training in progress', 'Training in corso')} />}
            {/^\d+$/.test(marks[item.id]) && <span className="mark count">{marks[item.id]}</span>}
          </button>
        ))}
        <div className="gpu">
          {gpus.map(gpu => <div className="one" key={gpu.uuid}>
            <div>{cardName(gpus, gpu.uuid)}</div>
            {gpu.used_gb != null && gpu.total_gb != null && <div className="meter"><i style={{ width: `${100 * gpu.used_gb / gpu.total_gb}%` }} /></div>}
            <small>{[gpu.used_gb != null && gpu.total_gb != null && `${num(gpu.used_gb, 1)} ${t('of', 'di')} ${num(gpu.total_gb, 0)} GB`,
              gpu.util != null && `${num(gpu.util)}%`, gpu.temp != null && `${num(gpu.temp)}°C`].filter(Boolean).join(' · ')}</small>
          </div>)}
          {!gpus.length && <small>{t('Graphics card not detected', 'Scheda video non rilevata')}</small>}
          <div className="credit">{t('Made for', 'Fatto per')} <a href="https://acemusic.ai" target="_blank" rel="noreferrer">ACE Music</a> v1 Flash</div>
          <div className="lang" role="group" aria-label="Language">
            <button className={language === 'en' ? 'on' : ''} aria-pressed={language === 'en'} onClick={() => switchLanguage('en')}>English</button>
            <button className={language === 'it' ? 'on' : ''} aria-pressed={language === 'it'} onClick={() => switchLanguage('it')}>Italiano</button>
          </div>
        </div>
      </nav>
      <main>
        {offline && <div className="banner bad">{windows()
          ? t('The program is not answering: was the black Start.bat window closed?', 'Il programma non risponde: la finestra nera di Start.bat è stata chiusa?')
          : t('The program is not answering: was the terminal where start.sh runs closed?', 'Il programma non risponde: il terminale in cui gira start.sh è stato chiuso?')}</div>}
        {tab === 'setup' && <Setup st={st} refresh={refresh} next={() => setTab('dataset')} songs={songs}
          changed={() => { if (scan) post('/api/scan', { folder: scan.folder }).then(setScan).catch(() => setScan(null)) }} />}
        {tab === 'dataset' && <Dataset st={st} scan={scan} setScan={setScan} roles={roles} setRoles={setRoles} form={form} updateForm={updateForm} next={() => setTab('training')} refresh={refresh} />}
        {tab === 'training' && <Training st={st} ready={ready} scan={scan} roles={roles} form={form} updateForm={updateForm} refresh={refresh}
          goto={setTab} openRun={(name: string) => { setSelected(name); setTab('results') }} />}
        {tab === 'results' && <Results st={st} selected={selected} setSelected={setSelected} refresh={refresh} />}
      </main>
    </div>
  )
}
