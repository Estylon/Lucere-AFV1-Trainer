import { locale, t } from './i18n'

// The computer the program runs on, as the server describes it: the page names the right files and example paths,
// and leaves out the buttons that cannot work there. Until the server answers, or with an older server, it is Windows.
let host = { platform: 'win32', picker: true, opener: true }
export function setHost(system: any) {
  host = { platform: system?.platform || 'win32', picker: system?.picker !== false, opener: system?.opener !== false }
}
export const windows = () => host.platform === 'win32'
export const canBrowse = () => host.picker       // a folder dialog can be shown
export const canOpen = () => host.opener         // a folder can be opened in the file manager
export const installFile = () => (windows() ? 'Install.bat' : 'install.sh')
export const examplePath = (onWindows: string, elsewhere: string) => (windows() ? onWindows : elsewhere)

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

// The graphics cards. With more than one, each has its number in front: two of the same model have the same name.
export const cardName = (cards: any[], uuid?: string | null) => {
  const i = cards.findIndex(c => c.uuid === uuid)
  return i < 0 ? '' : cards.length > 1 ? `${i + 1} · ${cards[i].name}` : cards[i].name
}
// No card left for another job: a training is on each of them.
export const cardsTaken = (st: any) => (st.system.gpus.length ? st.system.gpus.every((c: any) => c.busy === 'training') : st.running.length > 0)

export const num = (v: number, digits = 0) => Number(v).toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits })

// Trainings made before there was a choice have no tokenizer written in them: they used WannabeTokenizer V3.
export const tokenizerName = (id?: string) => (id === 'flash-audiotok-lm' ? 'Flash LM Audio Tokenizer'
  : id === 'flash-audiotok-v1' ? 'Flash Audio Tokenizer v1' : 'WannabeTokenizer V3')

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
