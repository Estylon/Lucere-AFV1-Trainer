import { useState } from 'react'
import { post, num, canBrowse, examplePath, installFile } from './api'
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
    try { const r = await post('/api/pick-folder', { title }); if (r.path) { setText(r.path); onChange(r.path) } }
    catch { /* no folder dialog on this computer: the path is written by hand */ }
    finally { setBusy(false) }
  }
  return (
    <div className="folder">
      <input value={text} placeholder={placeholder} spellCheck={false} aria-label={title}
        onChange={e => setText(e.target.value)} onBlur={() => text !== value && onChange(text.trim())}
        onKeyDown={e => e.key === 'Enter' && onChange(text.trim())} />
      {canBrowse() && <button onClick={browse} disabled={busy}>{busy ? t('Choose in the dialog…', 'Scegli nella finestra…') : t('Browse…', 'Sfoglia…')}</button>}
    </div>
  )
}

// What each tokenizer is, in a sentence or two. The figures are measurements, ours and the author's.
const ABOUT: Record<string, () => any> = {
  'flash-audiotok-v1': () => t(
    'WannabeTokenizer V3 retrained by HoppouAI on songs written by Flash itself. On songs made by Flash its tokens match Flash\'s own more often (about 22% identical, against 16-17%); on real recordings we measured no difference between the two. Released under the ACE Music v1 Flash Community License and shared by its author for research, learning and personal projects only.',
    'Il WannabeTokenizer V3 riallenato da HoppouAI su canzoni scritte da Flash stesso. Sulle canzoni fatte da Flash i suoi token coincidono più spesso con quelli veri (circa il 22% identici, contro il 16-17%); sulle registrazioni reali non abbiamo misurato differenze tra i due. Pubblicato con la ACE Music v1 Flash Community License e condiviso dal suo autore solo per ricerca, studio e progetti personali.'),
  'wannabe-v3': () => t(
    'The community tokenizer made for YuE2, the one the first LoRAs for Flash were trained with. Its page states no licence; it is built on YuE2, whose weights are non-commercial (CC BY-NC 4.0), so treat it as non-commercial.',
    'Il tokenizer della comunità nato per YuE2, quello con cui sono stati allenati i primi LoRA per Flash. La sua pagina non indica una licenza; si basa su YuE2, i cui pesi sono non commerciali (CC BY-NC 4.0): consideralo non commerciale.'),
  'flash-audiotok-lm': () => t(
    'Flash\'s own language model with a LoRA and a small projector by HoppouAI, not built on YuE2. It reads each song through the audio encoder (AceSpecEncoder V2, fetched with it when missing) together with its description and lyrics, and writes the tokens; while converting it loads the language part of your Flash model. Its author reports that on songs made by Flash its tokens match Flash\'s own more often than the first tokenizer\'s (25-29% identical, against 22%). Every song it learned from was made by Flash, and we have not measured it on real recordings yet. Released under the ACE Music v1 Flash Community License and shared by its author for research, learning and personal projects only.',
    'Il modello linguistico di Flash stesso con un LoRA e un piccolo adattatore di HoppouAI, non basato su YuE2. Legge ogni canzone attraverso l\'encoder audio (AceSpecEncoder V2, scaricato insieme se manca) con la sua descrizione e il suo testo, e scrive i token; mentre converte carica la parte linguistica del tuo modello di Flash. Il suo autore riporta che sulle canzoni fatte da Flash i suoi token coincidono con quelli veri più spesso di quelli del primo tokenizer (25-29% identici, contro il 22%). Tutte le canzoni da cui ha imparato sono fatte da Flash, e sulle registrazioni reali non l\'abbiamo ancora misurato. Pubblicato con la ACE Music v1 Flash Community License e condiviso dal suo autore solo per ricerca, studio e progetti personali.'),
}

// What each audio encoder is. The figures are their authors' measurements unless said otherwise.
const ABOUT_ENCODER: Record<string, () => any> = {
  'acespec-v2': () => t(
    'By romananderson, Apache-2.0 licence. The one this program has always used, and the one the third tokenizer always reads, whatever is chosen here. On 60 songs made by Flash we measured its latents 94% equal to the real ones (R² 0.942); on real recordings the stereo comes back about 2.3 dB narrower.',
    'Di romananderson, licenza Apache-2.0. Quello che questo programma ha sempre usato, e quello che il terzo tokenizer legge sempre, qualunque sia la scelta qui. Su 60 canzoni fatte da Flash abbiamo misurato i suoi latenti uguali al 94% a quelli veri (R² 0,942); sulle registrazioni reali lo stereo torna più stretto di circa 2,3 dB.'),
  'ms2': () => t(
    'By mcnameface. Its author measures half the error of AceSpecEncoder V2 against the real latents (0.021 against 0.043, on songs made by Flash) and bass notes that stay in tune (0.30 semitones off on average, against 0.53). On 6 songs made by Flash that it was not trained on we measured 97% (R² 0.972) against 94% for AceSpecEncoder V2 on the same songs. While it encodes it also runs the low part of Flash\'s own decoder, from your model folder, so it takes about 1 GB more graphics memory. Code Apache-2.0; the weights are under the ACE Music v1 Flash Community License and shared by their author for research, learning and personal projects only. Not built on YuE2.',
    'Di mcnameface. Il suo autore misura metà dell\'errore di AceSpecEncoder V2 rispetto ai latenti veri (0,021 contro 0,043, su canzoni fatte da Flash) e note del basso che restano intonate (0,30 semitoni di scarto in media, contro 0,53). Su 6 canzoni fatte da Flash su cui non è stato allenato abbiamo misurato 97% (R² 0,972) contro 94% di AceSpecEncoder V2 sulle stesse canzoni. Mentre converte fa girare anche la parte bassa del decoder di Flash, dalla tua cartella del modello, quindi occupa circa 1 GB in più di memoria video. Codice Apache-2.0; i pesi sono sotto la ACE Music v1 Flash Community License e condivisi dal loro autore solo per ricerca, studio e progetti personali. Non basato su YuE2.'),
}

const size = (bytes: number) => bytes >= 1e9 ? `${num(bytes / 1e9, 1)} GB` : bytes >= 1e6 ? `${num(bytes / 1e6)} MB` : `${num(Math.max(1, bytes / 1e6), 1)} MB`

function Download({ item, onClick, disabled, primary }: any) {
  return <>
    {item.downloading && <>
      <div className="bar"><i style={{ width: `${Math.min(100, 100 * (item.bytes || 0) / item.total)}%` }} /></div>
      <p className="soft">{num((item.bytes || 0) / 1e6)} MB {t('of about', 'di circa')} {num(item.total / 1e6)} MB</p>
    </>}
    {!item.ready && !item.downloading && <button className={primary ? 'primary' : ''} disabled={disabled} onClick={onClick}>{t('Download', 'Scarica')} ({size(item.total)})</button>}
    {item.error && <pre className="log">{item.error}</pre>}
  </>
}

// The audio encoders, Hissyfilter, and the listening check that lets you hear what each encoder keeps of a song.
function Encoders({ st, act, songs }: any) {
  const enc = st.encoder, m = st.model, tk = st.tokenizer, hf = enc.hissyfilter, job = enc.listen
  const [song, setSong] = useState('')
  const [from, setFrom] = useState('')
  const running = job.state === 'running'
  const name = (id: string) => enc.items.find((i: any) => i.id === id)?.label || id
  const step: Record<string, string> = {
    loading: t('Starting…', 'Avvio…'), encoders: t('Reading the song…', 'Leggo la canzone…'),
    decoder: t('Turning the latents back into sound…', 'Ritrasformo i latenti in suono…'), hissyfilter: t('Running Hissyfilter…', 'Passo Hissyfilter…'),
  }
  const busyCard = st.system.gpus.length > 0 && st.system.gpus.every((c: any) => c.busy)
  return (
    <section className="card">
      <h2>{t('Optional', 'Facoltativo')} · {t('Audio encoder, to train the DiT', 'Encoder audio, per allenare il DiT')} <Status ok={enc.downloading ? 'busy' : enc.ready}>
        {enc.downloading ? t('downloading', 'scaricamento') : enc.ready ? t('ready', 'pronto') : t('not downloaded', 'da scaricare')}</Status></h2>
      <p>{t('Needed only for the second kind of LoRA, the one on the DiT: the part of Flash that turns the written music into sound. It turns your songs into the "latents" the DiT paints. To train the usual LoRA (voice, melody, style) you can skip it.',
        'Serve solo per il secondo tipo di LoRA, quello sul DiT: la parte di Flash che trasforma la musica scritta in suono. Trasforma le tue canzoni nei "latenti" che il DiT dipinge. Per il LoRA di sempre (voce, melodia, stile) puoi saltarlo.')}</p>
      <p className="soft">{t('Flash\'s own encoder has not been released, so the community made two. Select the one new DiT trainings use; a training keeps the one it was started with, and the latents of each are kept apart. Each is fetched at a fixed revision that was read before being adopted; with the download box ticked the selected one comes by itself, after the tokenizer.',
        'L\'encoder ufficiale di Flash non è stato pubblicato, quindi la comunità ne ha fatti due. Seleziona quello che useranno i nuovi training del DiT; un training tiene quello con cui è partito, e i latenti di ciascuno sono conservati a parte. Ognuno viene scaricato a una revisione fissa, letta prima di adottarla; con la casella dei download spuntata quello selezionato arriva da solo, dopo il tokenizer.')}</p>
      <div className="choices" role="radiogroup" aria-label={t('Audio encoder', 'Encoder audio')}>
        {enc.items.map((item: any) => {
          const on = item.id === enc.selected
          return (
            <div key={item.id} className={'choice' + (on ? ' on' : '')}>
              <label className="pick">
                <input type="radio" name="encoder" checked={on} onChange={() => act(() => post('/api/settings', { encoder: item.id }))} />
                <b>{item.label}</b>
                {item.id === 'ms2' && <span className="pill info">{t('new', 'nuovo')}</span>}
                <Status ok={item.downloading ? 'busy' : item.ready}>{item.downloading ? t('downloading', 'scaricamento') : item.ready ? t('downloaded', 'scaricato') : t('not downloaded', 'da scaricare')}</Status>
              </label>
              <p className="soft">{ABOUT_ENCODER[item.id]?.()} <span className="repo">{item.repo}</span></p>
              <Download item={item} primary={on} disabled={!!tk.busy} onClick={() => act(() => post('/api/encoder/download', { id: item.id }))} />
            </div>
          )
        })}
      </div>
      {m.usable && !m.dit_usable && <p className="warn-text">{t('The dit folder of your Flash model is not complete (weights.safetensors, config.json and the tokenizer folder are needed): a DiT LoRA cannot be trained with it.',
        'La cartella dit del tuo modello di Flash non è completa (servono weights.safetensors, config.json e la cartella tokenizer): con questa non si può allenare un LoRA del DiT.')}</p>}

      <h3>{t('Listen before training', 'Ascolta prima di allenare')}</h3>
      <p className="soft">{t('Pick a song: the program takes 20 seconds of it, has every installed encoder turn them into a latent, and Flash\'s own decoder turn that latent back into sound. That sound is what a DiT LoRA learns to make: here you hear what each encoder keeps of your song and what it loses. It needs the MS2 encoder (its files hold the decoder\'s code) and a graphics card no training is using; it takes less than a minute.',
        'Scegli una canzone: il programma ne prende 20 secondi, li fa trasformare in latente da ogni encoder installato e fa ritrasformare quel latente in suono dal decoder di Flash. Quel suono è ciò che un LoRA del DiT impara a fare: qui senti cosa ogni encoder tiene della tua canzone e cosa perde. Serve l\'encoder MS2 (i suoi file contengono il codice del decoder) e una scheda video che nessun training stia usando; ci vuole meno di un minuto.')}</p>
      <div className="listen-form">
        <input list="listen-songs" value={song} spellCheck={false} onChange={e => setSong(e.target.value)} aria-label={t('Song file', 'File della canzone')}
          placeholder={songs?.length ? t('Choose a song of the Songs page, or write the path of an audio file', 'Scegli una canzone della pagina Canzoni, o scrivi il percorso di un file audio')
            : examplePath(t('Example: D:\\music\\song.flac', 'Esempio: D:\\musica\\canzone.flac'), t('Example: /home/you/music/song.flac', 'Esempio: /home/tu/musica/canzone.flac'))} />
        <datalist id="listen-songs">{(songs || []).map((s: any) => <option key={s.path} value={s.path}>{s.name}</option>)}</datalist>
        <input className="short" value={from} inputMode="decimal" onChange={e => setFrom(e.target.value)} aria-label={t('From second', 'Dal secondo')}
          placeholder={t('from second (empty: a third in)', 'dal secondo (vuoto: a un terzo)')} />
        <button className="primary" disabled={!job.ready || running || !song.trim() || busyCard}
          onClick={() => act(() => post('/api/listen/start', { path: song, start: from.trim() === '' ? null : from.replace(',', '.') }))}>
          {running ? t('Listening…', 'Ascolto…') : t('Listen', 'Ascolta')}</button>
      </div>
      {!job.ready && <p className="soft">{t('Download the MS2 encoder above to use it.', 'Scarica l\'encoder MS2 qui sopra per usarla.')}</p>}
      {job.ready && busyCard && !running && <p className="soft">{t('The graphics card is busy: the check can be made when it is free.', 'La scheda video è occupata: la prova si può fare quando è libera.')}</p>}
      {running && <p className="soft">{job.song}: {step[job.step] || t(`Encoding with ${name(job.step)}…`, `Converto con ${name(job.step)}…`)}</p>}
      {job.error && <pre className="log">{tr(job.error)}</pre>}
      {job.state === 'done' && job.files.length > 0 && <>
        <p className="soft">{t(`${job.song}, from second ${num(job.start ?? 0, 1)}, ${job.seconds} seconds. All the versions have the same gain; the number is each one's loudness against the original.`,
          `${job.song}, dal secondo ${num(job.start ?? 0, 1)}, ${job.seconds} secondi. Tutte le versioni hanno lo stesso guadagno; il numero è il volume di ciascuna rispetto all'originale.`)}</p>
        <ul className="listen">{job.files.map((f: any) => (
          <li key={f.file}>
            <span>{f.encoder ? <><b>{name(f.encoder)}</b>{f.filtered ? ' + Hissyfilter' : ''}</> : <b>{t('Original', 'Originale')}</b>}
              {f.encoder && <small> · {f.level_db > 0 ? '+' : ''}{num(f.level_db, 1)} dB</small>}</span>
            <audio controls preload="none" src={`/api/listen/${f.file}?v=${job.stamp}`} />
          </li>))}</ul>
      </>}

      <h3>Hissyfilter <Status ok={hf.downloading ? 'busy' : hf.ready}>{hf.downloading ? t('downloading', 'scaricamento') : hf.ready ? t('downloaded', 'scaricato') : t('not downloaded', 'da scaricare')}</Status></h3>
      <p className="soft">{t('A small filter by mcnameface for the sound that comes out of Flash\'s decoder: it takes off the crunchy hiss of the high frequencies (raspy voices, crackling reverb tails). Its author found that the hiss comes from the decoder itself, so no encoder can avoid it. The trainer makes no sound of its own, so here it is used only in the listening check, as one more version of each encoder: it changes nothing in a training or in a LoRA. Code Apache-2.0; the weights are under the ACE Music v1 Flash Community License, for research, learning and personal projects only. Never downloaded by itself.',
        'Un piccolo filtro di mcnameface per il suono che esce dal decoder di Flash: toglie il fruscio croccante degli acuti (voci raspose, code di riverbero che scricchiolano). Il suo autore ha trovato che il fruscio nasce dal decoder stesso, quindi nessun encoder può evitarlo. Il trainer non produce suono, quindi qui serve solo nella prova d\'ascolto, come versione in più di ogni encoder: non cambia niente in un training né in un LoRA. Codice Apache-2.0; i pesi sono sotto la ACE Music v1 Flash Community License, solo per ricerca, studio e progetti personali. Non viene mai scaricato da solo.')} <span className="repo">{hf.repo}</span></p>
      <Download item={hf} disabled={!!tk.busy} onClick={() => act(() => post('/api/hissyfilter/download'))} />
    </section>
  )
}

export default function Setup({ st, refresh, next, changed, songs }: any) {
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const torch = st.system.torch, tk = st.tokenizer, m = st.model, cap = st.captioner, tra = st.transcriber, sco = st.scorer
  const chosen = tk.items.find((item: any) => item.id === tk.selected)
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
          ? <>{torch.cards.length > 1
            ? <><p>{t(`PyTorch ${torch.version} sees ${torch.cards.length} graphics cards. Each training runs on one of them, and one can run on each at the same time.`,
              `PyTorch ${torch.version} vede ${torch.cards.length} schede video. Ogni training lavora su una sola scheda, e se ne può avviare uno per scheda nello stesso momento.`)}</p>
              <ul>{torch.cards.map((c: any, i: number) => <li key={i}><b>{i + 1} · {c.name}</b>, {num(c.vram_gb, 1)} GB</li>)}</ul></>
            : <p>{t(<>PyTorch {torch.version} sees <b>{torch.gpu}</b> with {num(torch.vram_gb, 1)} GB of memory.</>,
              <>PyTorch {torch.version} vede la scheda <b>{torch.gpu}</b> con {num(torch.vram_gb, 1)} GB di memoria.</>)}</p>}</>
          : <p>{torch.version
            ? t(`PyTorch ${torch.version} is installed but cannot see an NVIDIA graphics card.`, `PyTorch ${torch.version} è installato ma non vede una scheda video NVIDIA.`)
            : t('PyTorch is not installed.', 'PyTorch non risulta installato.')} {t(<>Close the program, run <b>{installFile()}</b>, then open it again.</>, <>Chiudi il programma ed esegui <b>{installFile()}</b>, poi riapri.</>)}</p>}
        <p className="soft">{t(`Installed by ${installFile()} inside the program folder (.venv); nothing else on the computer is touched.`,
          `Installati da ${installFile()} nella cartella del programma (.venv), senza toccare il resto del computer.`)}</p>
        <button disabled={checking} onClick={async () => { setChecking(true); await act(() => post('/api/system/refresh')); setChecking(false) }}>
          {checking ? t('Checking…', 'Controllo…') : t('Check again', 'Ricontrolla')}</button>
      </section>

      <section className="card">
        <h2>2 · {t('Audio tokenizer', 'Tokenizer audio')} <Status ok={chosen.downloading ? 'busy' : chosen.ready}>
          {chosen.downloading ? t('downloading', 'scaricamento') : chosen.ready ? t('ready', 'pronto') : t('not downloaded', 'da scaricare')}</Status></h2>
        <p>{t('Turns your songs into the "tokens" Flash\'s model writes when it composes. Without it the model cannot learn from real audio.',
          'Trasforma le tue canzoni nei "token" che il modello di Flash scrive quando compone. Senza, il modello non può studiare audio vero.')}</p>
        <p className="soft">{t('Flash\'s own tokenizer has not been released, so the community made three that imitate it. Select the one to use: new trainings use it, and with the box below ticked the program downloads it by itself. The others have their own button.',
          'Il tokenizer ufficiale di Flash non è stato pubblicato, quindi la comunità ne ha fatti tre che lo imitano. Seleziona quello da usare: i nuovi training usano quello, e con la casella qui sotto spuntata il programma lo scarica da solo. Gli altri hanno il loro pulsante.')}</p>
        <label className="inline soft"><input type="checkbox" checked={tk.auto !== false}
          onChange={e => act(() => post('/api/settings', { auto_download: e.target.checked }))} />
          {cap?.available
            ? t('Download by itself what is missing: the selected tokenizer, then the audio encoder, then the captioner and the transcriber', 'Scarica da solo quello che manca: il tokenizer selezionato, poi l\'encoder audio, poi il captioner e il transcriber')
            : t('Download by itself what is missing: the selected tokenizer, then the audio encoder', 'Scarica da solo quello che manca: il tokenizer selezionato, poi l\'encoder audio')}</label>
        <div className="choices" role="radiogroup" aria-label={t('Audio tokenizer', 'Tokenizer audio')}>
          {tk.items.map((item: any) => {
            const on = item.id === tk.selected
            return (
              <div key={item.id} className={'choice' + (on ? ' on' : '')}>
                <label className="pick">
                  <input type="radio" name="tokenizer" checked={on} disabled={st.running.length > 0}
                    onChange={() => act(async () => { await post('/api/settings', { tokenizer: item.id }); changed?.() })} />
                  <b>{item.label}</b>
                  {item.id === 'flash-audiotok-lm' && <span className="pill info">{t('new', 'nuovo')}</span>}
                  <Status ok={item.downloading ? 'busy' : item.ready}>{item.downloading ? t('downloading', 'scaricamento') : item.ready ? t('downloaded', 'scaricato') : t('not downloaded', 'da scaricare')}</Status>
                </label>
                <p className="soft">{ABOUT[item.id]?.()} <span className="repo">{item.repo}</span></p>
                {item.downloading && <>
                  <div className="bar"><i style={{ width: `${Math.min(100, 100 * (item.bytes || 0) / item.total)}%` }} /></div>
                  <p className="soft">{num((item.bytes || 0) / 1e6)} MB {t('of about', 'di circa')} {num(item.total / 1e6)} MB</p>
                </>}
                {!item.ready && !item.downloading && <button className={on ? 'primary' : ''} disabled={!!tk.busy}
                  onClick={() => act(() => post('/api/tokenizer/download', { id: item.id }))}>{t('Download', 'Scarica')} ({item.total >= 1e9 ? `${num(item.total / 1e9, 1)} GB` : `${num(item.total / 1e6)} MB`})</button>}
                {item.error && <pre className="log">{item.error}</pre>}
              </div>
            )
          })}
        </div>
        <p className="soft">{t('All three are unofficial and for non-commercial use. The first two share the same small reading code, fetched with whichever you download first; the third reads the audio encoder instead (169 MB, the one a DiT LoRA needs), fetched with it when missing. The tokens of each song are kept separately for each tokenizer, so you can switch back and forth.',
          'Sono tutti e tre non ufficiali e per uso non commerciale. I primi due usano lo stesso piccolo codice di lettura, scaricato insieme al primo che prendi; il terzo legge invece l\'encoder audio (169 MB, quello che serve per un LoRA del DiT), scaricato insieme se manca. I token di ogni canzone sono conservati separatamente per ciascun tokenizer, quindi puoi passare dall\'uno all\'altro.')}</p>
      </section>

      <section className="card">
        <h2>3 · {t('ACE Music V1 Flash model', 'Modello ACE Music V1 Flash')} <Status ok={m.usable}>{m.usable ? t('ready', 'pronto') : t('not set', 'da indicare')}</Status></h2>
        <p>{t(<>The folder of the original model, the one holding the <code>lm</code>, <code>dit</code> and <code>decoder</code> subfolders. The program only reads it and never changes it.</>,
          <>La cartella del modello originale, quella che contiene le sottocartelle <code>lm</code>, <code>dit</code> e <code>decoder</code>. Il programma la legge soltanto: non la modifica mai.</>)}</p>
        <FolderField value={m.path} title={t('ACE Music V1 Flash model folder', 'Cartella del modello ACE Music V1 Flash')}
          placeholder={examplePath(t('Example: D:\\models\\ACE-Music-V1-Flash', 'Esempio: D:\\modelli\\ACE-Music-V1-Flash'), t('Example: /home/you/models/ACE-Music-V1-Flash', 'Esempio: /home/tu/modelli/ACE-Music-V1-Flash'))}
          onChange={v => act(() => post('/api/settings', { model_dir: v }))} />
        {m.path && m.problems.length > 0 && <ul className={'problems' + (m.usable ? ' soft' : '')}>{m.problems.map((p: string) => <li key={p}>{tr(p)}</li>)}</ul>}
      </section>

      <Encoders st={st} act={act} songs={songs} />

      {cap && <section className="card">
        <h2>{t('Optional', 'Facoltativo')} · {t('Captioner, to write the missing captions', 'Captioner, per scrivere le descrizioni mancanti')} {cap.available && <Status ok={cap.downloading ? 'busy' : cap.ready}>
          {cap.downloading ? t('downloading', 'scaricamento') : cap.ready ? t('ready', 'pronto') : t('not downloaded', 'da scaricare')}</Status>}</h2>
        <p>{t('A model that listens to a song and writes its caption. On the Songs page one button has it write a caption for every song that has none; a caption that is already there is never replaced. If all your songs have their caption you can skip it.',
          'Un modello che ascolta una canzone e ne scrive la descrizione. Nella pagina Canzoni un pulsante gli fa scrivere la descrizione di ogni canzone che non ne ha; una descrizione che c\'è già non viene mai sostituita. Se tutte le tue canzoni hanno la descrizione puoi saltarlo.')}</p>
        <p className="soft">{t('This is the ACE-Step Captioner, the model the ACE-Step team labelled its own training songs with (MIT licence), in the GGUF conversion by dernet. It runs on llama.cpp b10796 with an audio library we built from that version and the three patches of the koda-dernet/acestep-captioner project (MIT), published in this program\'s releases on GitHub: with llama.cpp\'s own library the model hears silence that is not in the song. Every file is used only if its SHA-256 is the expected one. On a card with 12 GB or more it takes about 8 GB of graphics memory while it writes, and frees it at the end; on a smaller card part of the model stays in main memory and it is slower (settings measured by the conversion\'s authors, not tried by us).',
          'È l\'ACE-Step Captioner, il modello con cui il team di ACE-Step ha descritto le canzoni del proprio training (licenza MIT), nella conversione GGUF di dernet. Gira su llama.cpp b10796 con una libreria audio compilata da noi a partire da quella versione e dalle tre patch del progetto koda-dernet/acestep-captioner (MIT), pubblicata nei rilasci di questo programma su GitHub: con la libreria originale di llama.cpp il modello sente un silenzio che nella canzone non c\'è. Ogni file viene usato solo se il suo SHA-256 è quello atteso. Su una scheda da 12 GB o più occupa circa 8 GB di memoria video mentre scrive, e alla fine la libera; su una scheda più piccola parte del modello resta nella memoria principale ed è più lento (impostazioni misurate dagli autori della conversione, non provate da noi).')} <span className="repo">{cap.repo} · {cap.engine_repo}</span></p>
        {!cap.available && <p className="warn-text">{t('Available on Windows only for now. On Linux the captions are written by hand or with another tool, in the files the Songs page describes.',
          'Per ora disponibile solo su Windows. Su Linux le descrizioni si scrivono a mano o con un altro strumento, nei file descritti nella pagina Canzoni.')}</p>}
        {cap.downloading && <>
          <div className="bar"><i style={{ width: `${Math.min(100, 100 * (cap.bytes || 0) / cap.total)}%` }} /></div>
          <p className="soft">{num((cap.bytes || 0) / 1e6)} MB {t('of about', 'di circa')} {num(cap.total / 1e6)} MB</p>
        </>}
        {cap.available && !cap.ready && !cap.downloading && <button disabled={!!tk.busy} onClick={() => act(() => post('/api/captioner/download'))}>{t('Download', 'Scarica')} ({num(cap.total / 1e9, 1)} GB)</button>}
        {cap.error && <pre className="log">{cap.error}</pre>}
      </section>}

      {cap && tra?.offered && <section className="card">
        <h2>{t('Optional', 'Facoltativo')} · {t('Transcriber, to write the missing lyrics', 'Transcriber, per scrivere i testi mancanti')} <Status ok={tra.downloading ? 'busy' : tra.ready}>
          {tra.downloading ? t('downloading', 'scaricamento') : tra.ready ? t('ready', 'pronto') : tra.present ? t('needs the captioner', 'serve il captioner') : t('not downloaded', 'da scaricare')}</Status></h2>
        <p>{t('A model that listens to a song and writes its lyrics, with the section marks and the language. A song without lyrics is trained as instrumental, even when it is sung: on the Songs page one button has the transcriber write the lyrics of every song that has none. Lyrics that are already there are never replaced. If all your songs have their lyrics you can skip it.',
          'Un modello che ascolta una canzone e ne scrive il testo, con i segni delle sezioni e la lingua. Una canzone senza testo viene studiata come strumentale, anche se è cantata: nella pagina Canzoni un pulsante fa scrivere al transcriber il testo di ogni canzone che non ne ha. Un testo che c\'è già non viene mai sostituito. Se tutte le tue canzoni hanno il testo puoi saltarlo.')}</p>
        <p className="soft">{t('This is the ACE-Step Transcriber by the ACE-Step team (MIT licence), converted by us to the same compact form as the captioner with the tools of llama.cpp b10796 and published on Hugging Face. It runs on the captioner\'s engine and takes about 8 GB of graphics memory while it writes; a song takes a few seconds. Every file is used only if its SHA-256 is the expected one. It can mishear words, and now and then it gets stuck repeating a passage: the trainer notices, asks it again, and lists the songs to check.',
          'È l\'ACE-Step Transcriber del team di ACE-Step (licenza MIT), convertito da noi nella stessa forma compatta del captioner con gli strumenti di llama.cpp b10796 e pubblicato su Hugging Face. Gira sul motore del captioner e occupa circa 8 GB di memoria video mentre scrive; una canzone richiede pochi secondi. Ogni file viene usato solo se il suo SHA-256 è quello atteso. Può capire male delle parole, e ogni tanto si incanta a ripetere un passaggio: il trainer se ne accorge, glielo richiede, ed elenca le canzoni da controllare.')} <span className="repo">{tra.repo} · {tra.gguf_repo}</span></p>
        {tra.present && !cap.ready && !tra.downloading && <p className="warn-text">{t('Its files are here, but it runs on the captioner\'s engine: download the captioner in the box above.',
          'I suoi file ci sono, ma gira sul motore del captioner: scarica il captioner nel riquadro qui sopra.')}</p>}
        {tra.downloading && <>
          <div className="bar"><i style={{ width: `${Math.min(100, 100 * (tra.bytes || 0) / tra.total)}%` }} /></div>
          <p className="soft">{num((tra.bytes || 0) / 1e6)} MB {t('of about', 'di circa')} {num(tra.total / 1e6)} MB</p>
        </>}
        {!tra.present && !tra.downloading && tra.downloadable && <button disabled={!!tk.busy || cap.downloading} onClick={() => act(() => post('/api/transcriber/download'))}>{t('Download', 'Scarica')} ({num(tra.total / 1e9, 1)} GB)</button>}
        {tra.error && <pre className="log">{tra.error}</pre>}
      </section>}

      {sco && <section className="card">
        <h2>{t('Optional', 'Facoltativo')} · {t('SheetSage2-Refined, to write the scores', 'SheetSage2-Refined, per scrivere gli spartiti')} <Status ok={sco.downloading ? 'busy' : sco.ready}>
          {sco.downloading ? t('downloading', 'scaricamento') : sco.ready ? t('ready', 'pronto') : t('not downloaded', 'da scaricare')}</Status></h2>
        <p>{t('A model that listens to a song and writes its score: bars, sections, key, chords and melody. Flash can compose with a score, and with this your LoRA can be trained that way too. New and still being tried: we have not shown yet that a LoRA trained with scores is better. You can skip it.',
          'Un modello che ascolta una canzone e ne scrive lo spartito: battute, sezioni, tonalità, accordi e melodia. Flash può comporre con uno spartito, e con questo anche il tuo LoRA può essere allenato così. È una novità ancora in prova: non abbiamo ancora dimostrato che un LoRA allenato con gli spartiti sia migliore. Puoi saltarlo.')}</p>
        <p className="warn-text">{t('Its model is for non-commercial use only (CC BY-NC 4.0). That is why it is never downloaded by itself: press the button only if that suits you.',
          'Il suo modello è solo per uso non commerciale (CC BY-NC 4.0). Per questo non viene mai scaricato da solo: premi il pulsante solo se ti va bene.')}</p>
        <p className="soft">{t('It is anime-song\'s fine-tune of SheetSage2 by m-a-p; its code is MIT. The program fetches only the files it uses, at fixed revisions, and uses each only if its SHA-256 is the expected one. It takes about 5 GB of graphics memory while it works and 5 to 10 seconds a song on an RTX 4090. On 8 songs made by Flash, whose real score we had, it got the key right in all 8, 95% of the chords and, in 7, 97% or more of the sung notes; on real recordings expect more mistakes.',
          'È la versione di anime-song di SheetSage2, di m-a-p; il suo codice è MIT. Il programma scarica solo i file che usa, a revisioni fisse, e usa ognuno solo se il suo SHA-256 è quello atteso. Occupa circa 5 GB di memoria video mentre lavora e impiega 5-10 secondi a canzone su una RTX 4090. Su 8 canzoni fatte da Flash, di cui avevamo lo spartito vero, ha azzeccato la tonalità in tutte e 8, il 95% degli accordi e, in 7, almeno il 97% delle note cantate; sulle registrazioni reali aspettati più errori.')} <span className="repo">{sco.repo}</span></p>
        {sco.downloading && <>
          <div className="bar"><i style={{ width: `${Math.min(100, 100 * (sco.bytes || 0) / sco.total)}%` }} /></div>
          <p className="soft">{num((sco.bytes || 0) / 1e6)} MB {t('of about', 'di circa')} {num(sco.total / 1e6)} MB</p>
        </>}
        {!sco.ready && !sco.downloading && <button disabled={!!tk.busy} onClick={() => act(() => post('/api/scorer/download'))}>{t('Download', 'Scarica')} ({num(sco.total / 1e9, 1)} GB)</button>}
        {sco.error && <pre className="log">{sco.error}</pre>}
      </section>}

      <div className="actions">
        <button className="primary" disabled={!allReady} onClick={next}>{t('Next: choose the songs', 'Avanti: scegli le canzoni')}</button>
        {!allReady && <span className="soft">{t('Complete the three points above to continue.', 'Completa i tre punti qui sopra per proseguire.')}</span>}
      </div>
    </>
  )
}
