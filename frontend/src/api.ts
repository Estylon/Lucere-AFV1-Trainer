import { locale, t } from './i18n'

export async function get(path: string) {
  const r = await fetch(path)
  const j = await r.json()
  if (!r.ok) throw new Error(j.error || 'Error')
  return j
}

export async function post(path: string, body: any = {}) {
  // the custom header is what lets the server tell its own page from any other web page
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Lucere-Trainer': '1' }, body: JSON.stringify(body) })
  const j = await r.json()
  if (!r.ok) throw new Error(j.error || 'Error')
  return j
}

export const num = (v: number, digits = 0) => Number(v).toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits })

// Trainings made before there was a choice have no tokenizer written in them: they used WannabeTokenizer V3.
export const tokenizerName = (id?: string) => (id === 'flash-audiotok-v1' ? 'Flash Audio Tokenizer v1' : 'WannabeTokenizer V3')

export function duration(seconds: number) {
  const total = Math.round(seconds), m = Math.floor(total / 60), s = total % 60     // rounded first: 59.9 s is 1:00, not 0:60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function minutes(min: number) {
  if (min < 1) return t('under a minute', 'meno di un minuto')
  if (min < 60) return `${Math.round(min)} min`
  return `${Math.floor(min / 60)} h ${Math.round(min % 60)} min`
}

export function stateLabel(state: string): [string, string] {
  const all: Record<string, [string, string]> = {
    running: [t('running', 'in corso'), 'info'], done: [t('finished', 'finito'), 'good'], stopped: [t('stopped', 'fermato'), 'warn'],
    error: [t('error', 'errore'), 'bad'], interrupted: [t('interrupted', 'interrotto'), 'warn'],
  }
  return all[state] || [state, '']
}
