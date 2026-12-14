import { useEffect } from 'react'
import { stateLabel, num } from './api'
import { t, locale } from './i18n'
import RunView from './RunView'

export default function Results({ st, selected, setSelected, refresh }: any) {
  const runs: any[] = st.runs
  useEffect(() => { if (runs.length && !runs.some(r => r.name === selected)) setSelected(runs[0].name) }, [runs.length, selected])
  return (
    <>
      <header className="page"><h1>{t('Results', 'Risultati')}</h1>
        <p>{t('Every training made with this program. Pick one to see how it went and to build the model with its LoRA.',
          'Tutti i training fatti con questo programma. Scegline uno per vedere com\'è andato e creare il modello con il LoRA.')}</p></header>
      {!runs.length && <section className="card"><p className="soft">{t('No training yet. When you start one, you will find it here.', 'Ancora nessun training. Quando ne avvii uno, lo trovi qui.')}</p></section>}
      {runs.length > 0 && <div className="runs" role="tablist" aria-label="Training">
        {runs.map(r => {
          const [label, tone] = stateLabel(r.state)
          const last = r.vals[r.vals.length - 1]
          return <button key={r.name} role="tab" aria-selected={selected === r.name} className={'run' + (selected === r.name ? ' on' : '')} onClick={() => setSelected(r.name)}>
            <b>{r.name}</b>{r.config.target === 'dit' && <span className="pill info">DiT</span>}<span className={'pill ' + tone}>{label}</span>
            <small>{new Date(r.created * 1000).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' })} · {r.songs.train} {r.songs.train === 1 ? t('song', 'canzone') : t('songs', 'canzoni')} · {r.checkpoints.length} LoRA{last ? ` · ${num(last.train, r.config.target === 'dit' ? 3 : 2)}` : ''}</small>
          </button>
        })}
      </div>}
      {selected && runs.some(r => r.name === selected) && <RunView name={selected} refresh={refresh} results />}
    </>
  )
}
