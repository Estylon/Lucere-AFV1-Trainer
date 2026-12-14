import { useEffect, useState } from 'react'
import { post, duration, minutes, num, examplePath } from './api'
import { t, tr } from './i18n'
import { FolderField } from './Setup'

// The file a song's caption or lyrics came from, without repeating the song's name: "*.caption.txt".
function source(song: any, field: string) {
  const file: string | undefined = song.sources?.[field]
  if (!file) return null
  const same = file.toLowerCase().startsWith(song.name.toLowerCase())
  return <span className="source"> · {same ? '*' + file.slice(song.name.length) : file}</span>
}

const EXAMPLE = `{
  "caption": "80s funk pop, high male vocal, slap bass, drum machine...",
  "lyrics": "[Verse]\\nFirst line of the lyrics\\nSecond line\\n\\n[Chorus]\\n...",
  "bpm": 117,
  "keyscale": "A minor",
  "timesignature": "4",
  "language": "en"
}`

export default function Dataset({ st, scan, setScan, roles, setRoles, form, updateForm, next }: any) {
  const [folder, setFolder] = useState<string>(st.settings.dataset_dir || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const read = async (dir: string) => {
    if (!dir) return
    setBusy(true); setError('')
    try {
      const r = await post('/api/scan', { folder: dir })
      setScan(r); setRoles({})
      post('/api/settings', { dataset_dir: dir }).catch(() => {})
    } catch (e: any) { setError(tr(e.message)); setScan(null) } finally { setBusy(false) }
  }
  useEffect(() => { if (folder && !scan) read(folder) }, [])   // reopen the last folder

  const songs: any[] = scan?.songs || []
  const usable = songs.filter(s => !s.problems.length)
  const role = (s: any) => roles[s.path] || 'train'
  const train = usable.filter(s => role(s) === 'train'), held = usable.filter(s => role(s) === 'held')
  const setRole = (s: any, r: string) => setRoles({ ...roles, [s.path]: r })
  const limitSeconds = (form.max_tokens - 1200) / 25
  const long = train.filter(s => s.seconds > limitSeconds).length

  return (
    <>
      <header className="page"><h1>{t('Songs', 'Canzoni')}</h1>
        <p>{t(<>Choose the folder with the songs the model should learn from. Each song is an audio file plus its caption and lyrics, in a <code>.json</code> file or in <code>.txt</code> files with the same name.</>,
          <>Scegli la cartella con le canzoni da far studiare al modello. Ogni canzone è un file audio più la sua descrizione e il suo testo, in un file <code>.json</code> oppure in file <code>.txt</code> con lo stesso nome.</>)}</p></header>
      {error && <div className="banner bad">{error}</div>}

      <section className="card">
        <h2>{t('Songs folder', 'Cartella delle canzoni')}</h2>
        <FolderField value={folder} title={t('Folder with the songs', 'Cartella con le canzoni')} placeholder={examplePath(t('Example: D:\\music\\my-dataset', 'Esempio: D:\\musica\\mio-dataset'), t('Example: /home/you/music/my-dataset', 'Esempio: /home/tu/musica/mio-dataset'))} onChange={v => { setFolder(v); read(v) }} />
        <div className="row">
          <button onClick={() => read(folder)} disabled={busy || !folder}>{busy ? t('Reading…', 'Leggo…') : t('Read the folder again', 'Rileggi la cartella')}</button>
          {scan && <span className="soft">{t(`${usable.length} usable songs out of ${songs.length} · ${minutes(scan.seconds / 60)} of music`,
            `${usable.length} canzoni utilizzabili su ${songs.length} · ${minutes(scan.seconds / 60)} di musica`)}</span>}
        </div>
        <details>
          <summary>{t('How to write a song\'s caption and lyrics', 'Come scrivere descrizione e testo di una canzone')}</summary>
          <p className="soft">{t(<>Same name as the audio file, for example <code>Song.mp3</code> and <code>Song.json</code>. Only <code>caption</code> is required; without <code>lyrics</code> the song is treated as instrumental. Audio formats read: mp3, wav, flac, ogg.</>,
            <>Stesso nome del file audio, ad esempio <code>Song.mp3</code> e <code>Song.json</code>. Solo <code>caption</code> è obbligatorio; senza <code>lyrics</code> la canzone è trattata come strumentale. Formati audio letti: mp3, wav, flac, ogg.</>)}</p>
          <pre className="log">{EXAMPLE}</pre>
          <p className="soft">{t(<>Or text files, one per thing: <code>Song.caption.txt</code> for the caption (also <code>prompt</code>, <code>description</code>, or <code>tags</code> when there is no caption file) and <code>Song.lyrics.txt</code> for the lyrics (also <code>lyric</code>, <code>testo</code>). A suffix after the word is fine: <code>Song.caption_v2.txt</code>. A plain <code>Song.txt</code> is read as the caption, followed by the lyrics from the first <code>[Section]</code> line on. Inside a text file, lines such as <code>#&nbsp;Lyrics</code>, <code>#&nbsp;Language</code>, <code>#&nbsp;BPM</code> and <code>#&nbsp;Key</code> start a part. If both exist, the <code>.json</code> comes first and the text files fill in what it does not give. Open a song in the table to see which file each part came from.</>,
            <>Oppure file di testo, uno per cosa: <code>Song.caption.txt</code> per la descrizione (anche <code>prompt</code>, <code>description</code>, oppure <code>tags</code> se manca un file di descrizione) e <code>Song.lyrics.txt</code> per il testo (anche <code>lyric</code>, <code>testo</code>). Dopo la parola può esserci un suffisso: <code>Song.caption_v2.txt</code>. Un semplice <code>Song.txt</code> viene letto come descrizione, seguita dal testo a partire dalla prima riga <code>[Sezione]</code>. Dentro un file di testo, righe come <code>#&nbsp;Lyrics</code>, <code>#&nbsp;Language</code>, <code>#&nbsp;BPM</code> e <code>#&nbsp;Key</code> aprono una parte. Se ci sono entrambi, il <code>.json</code> viene prima e i file di testo completano ciò che manca. Apri una canzone nella tabella per vedere da quale file arriva ogni parte.</>)}</p>
        </details>
        {scan?.unsupported?.length > 0 && <p className="warn-text">{t('Audio files in formats that are not read (convert them to mp3, wav or flac): ', 'File audio in formati non letti (convertili in mp3, wav o flac): ')}{scan.unsupported.join(', ')}</p>}
      </section>

      {scan && <section className="card">
        <h2>{t('What to do with each song', 'Cosa fare di ogni canzone')}</h2>
        <p className="soft">{t(<><b>Train</b>: the model learns from this song. <b>Validation</b>: never learned from, only used to measure whether the model is picking up the style in general or memorising the songs (one is recommended if you have at least 6 songs). <b>Exclude</b>: ignored.</>,
          <><b>Studia</b>: il modello impara da questa canzone. <b>Verifica</b>: non la studia mai, serve solo a misurare se sta imparando lo stile in generale o le canzoni a memoria (consigliata una, se hai almeno 6 canzoni). <b>Escludi</b>: ignorata.</>)}</p>
        <div className="tablewrap">
          <table className="songs">
            <thead><tr><th>{t('Song', 'Canzone')}</th><th className="r">{t('Length', 'Durata')}</th><th className="r">{t('Lyrics', 'Testo')}</th><th>{t('Tokens', 'Token')}</th><th>{t('Use', 'Uso')}</th></tr></thead>
            <tbody>
              {songs.map(s => {
                const bad = s.problems.length > 0
                return [
                  <tr key={s.path} className={bad ? 'bad' : role(s) === 'skip' ? 'off' : ''}>
                    <td><button className="link" onClick={() => setOpen(open === s.path ? null : s.path)} aria-expanded={open === s.path}>{s.name}</button>
                      {bad && <div className="bad-text">{s.problems.map(tr).join(' · ')}</div>}
                      {!bad && s.warnings.length > 0 && <div className="warn-text">{s.warnings.map(tr).join(' · ')}</div>}
                      {!bad && role(s) === 'train' && s.seconds > limitSeconds && <div className="warn-text">{t(`Longer than ${duration(limitSeconds)}: the ending is not learned`, `Più lunga di ${duration(limitSeconds)}: il finale non viene studiato`)}</div>}
                    </td>
                    <td className="r">{s.seconds ? duration(s.seconds) : '—'}</td>
                    <td className="r">{s.lyrics_chars ? `${num(s.lyrics_chars)} ${t('chars', 'car.')}` : '—'}</td>
                    <td>{bad ? '—' : s.tokens_ready ? <span className="pill good">{t('ready', 'pronti')}</span> : <span className="pill">{t('to compute', 'da calcolare')}</span>}</td>
                    <td>{bad ? <span className="soft">{t('not usable', 'non utilizzabile')}</span> :
                      <select value={role(s)} onChange={e => setRole(s, e.target.value)} aria-label={t('Use of ', 'Uso di ') + s.name}>
                        <option value="train">{t('Train', 'Studia')}</option><option value="held">{t('Validation', 'Verifica')}</option><option value="skip">{t('Exclude', 'Escludi')}</option>
                      </select>}</td>
                  </tr>,
                  open === s.path && <tr key={s.path + ':detail'} className="detail"><td colSpan={5}>
                    <div className="two">
                      <div><h4>{t('Caption', 'Descrizione')}{source(s, 'caption')}</h4><p>{s.caption || '—'}</p>
                        <p className="soft">{[s.bpm && `${num(s.bpm)} BPM`, s.keyscale, s.timesignature && `${t('time', 'tempo')} ${s.timesignature}/4`, s.language && `${t('language', 'lingua')} ${s.language}`].filter(Boolean).join(' · ')
                          || t('No BPM, key or language given', 'Nessun dato su BPM, tonalità, lingua')}</p></div>
                      <div><h4>{t('Lyrics', 'Testo')}{source(s, 'lyrics')}</h4><pre className="log">{s.lyrics || t('(instrumental)', '(strumentale)')}</pre></div>
                    </div></td></tr>,
                ]
              })}
            </tbody>
          </table>
        </div>
        <p className="summary">{t(<><b>{train.length}</b> to train on · <b>{held.length}</b> for validation · {usable.length - train.length - held.length} excluded · {songs.length - usable.length} not usable</>,
          <><b>{train.length}</b> da studiare · <b>{held.length}</b> di verifica · {usable.length - train.length - held.length} escluse · {songs.length - usable.length} non utilizzabili</>)}
          {long > 0 && <> · {long} {t('longer than the limit', 'più lunghe del limite')}</>}</p>
        {train.length > 0 && train.length < 8 && <p className="warn-text">{t('With few songs the model tends to memorise them. More songs in the same style give a more general result.',
          'Con poche canzoni il modello tende a impararle a memoria. Più canzoni dello stesso stile danno un risultato più generale.')}</p>}
      </section>}

      {scan && <section className="card">
        <h2>{t('Trigger word', 'Parola chiave')}</h2>
        <p className="soft">{t('A made-up word placed in front of every song\'s caption during training. Writing it at the start of the caption when you generate calls up the learned style: in our listening tests the style came through most clearly that way. It is saved inside the LoRA file, so a program that reads it can add it for you. You can leave it empty.',
          'Una parola inventata che viene messa davanti alla descrizione di ogni canzone durante il training. Scrivendola poi all\'inizio della descrizione quando generi, richiami lo stile imparato: nelle nostre prove di ascolto è così che lo stile si sentiva meglio. Viene salvata dentro il file del LoRA, così un programma che la legge può aggiungerla da solo. Puoi lasciarla vuota.')}</p>
        <input className="short" value={form.trigger} placeholder={t('example: mystyle', 'esempio: miostile')} maxLength={40} spellCheck={false} aria-label={t('Trigger word', 'Parola chiave')}
          onChange={e => updateForm({ trigger: e.target.value.replace(/[,\n]/g, '') })} />
      </section>}

      <div className="actions">
        <button className="primary" disabled={!train.length} onClick={next}>{t('Next: set up the training', 'Avanti: imposta il training')}</button>
        {!train.length && <span className="soft">{t('At least one song to train on is needed.', 'Serve almeno una canzone da studiare.')}</span>}
      </div>
    </>
  )
}
