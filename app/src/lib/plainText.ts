import type { SessionItem } from '../types'

/** Récupération écrite en clair : 6' → 6 min ; 1'30 → 1 min 30 ; 30" → 30 s */
export function recoveryPlain(text: string): string {
  const t = text.trim()
  let m = t.match(/^(\d+)\s*['’]\s*(\d{1,2})?\s*["”]?(.*)$/)
  if (m) return `${m[1]} min${m[2] ? ` ${m[2]}` : ''}${m[3] ? ' ' + m[3].trim() : ''}`.trim()
  m = t.match(/^(\d+)\s*["”](.*)$/)
  if (m) return `${m[1]} s${m[2] ? ' ' + m[2].trim() : ''}`.trim()
  return t
}

const num = (v: string) => /^\d+$/.test(v.trim())

/** Consigne d'un exercice en français courant, pour les athlètes :
 *  « 3 fois 150 m à 90 % · récupération 6 min », « 4 séries de 6 répétitions à 40 kg » */
export function itemPlain(it: SessionItem): string {
  const sets = it.sets.trim(), reps = it.reps.trim(), dist = it.distance.trim(), dur = it.duration.trim()
  let volume = ''
  if (sets && reps && dist) volume = reps === '1' ? `${sets} fois ${dist}` : `${sets} séries de ${reps} × ${dist}`
  else if (sets && dist) volume = `${sets} fois ${dist}`
  else if (sets && reps) volume = `${sets} séries de ${reps}${num(reps) ? ' répétitions' : ''}`
  else if (reps && dist) volume = `${reps} × ${dist}`
  else if (sets && dur) volume = `${sets} fois ${dur}`
  else volume = dist || (reps ? `${reps}${num(reps) ? ' répétitions' : ''}` : '') || (sets ? `${sets} séries` : '')
  const parts = [
    volume,
    dur && !(sets && dur && !reps && !dist) ? dur : '',
    it.load_kg ? `à ${it.load_kg.replace(/\s*kg\s*$/i, '').trim()} kg` : '',
    it.intensity ? (/^\d/.test(it.intensity.trim()) ? `à ${it.intensity.trim()}` : it.intensity.trim()) : '',
  ].filter(Boolean)
  const main = parts.join(' ').replace(/\s+/g, ' ').trim()
  return [main, it.recovery.trim() ? `récupération ${recoveryPlain(it.recovery)}` : ''].filter(Boolean).join(' · ')
}
