import type { Assignment, Athlete, Competition, Feedback, Session, TestDef, TestResult } from '../types'
import { settings } from './settings'
import { dayCycle } from './planningPhases'
import { PHASES } from './season'
import { weekOf } from './macro'
import { addDays, formatDate, todayISO } from './utils'

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const fr = (n: number, d = 1) => n.toLocaleString('fr-CH', { maximumFractionDigits: d })

/** Contexte du groupe pour l'assistant, en données anonymes et agrégées : phase de la saison, semaine prévue,
 *  ressenti récent (moyennes), niveaux aux tests (moyennes). Jamais de nom, de note privée ni de donnée individuelle. */
export function groupContext(d: {
  athletes: Athlete[]; assignments: Assignment[]; sessions: Session[]; feedback: Feedback[]
  tests: TestDef[]; test_results: TestResult[]; competitions: Competition[]
}, today = todayISO()): string {
  const out: string[] = []
  const active = d.athletes.filter((a) => a.active)
  if (active.length) out.push(`Groupe : ${active.length} athlètes actifs.`)

  // phase de la saison (page Saison) et semaine de la macro-planification
  const s = settings()
  const cycle = dayCycle(s.season, today)
  if (cycle.phase) out.push(`Phase en cours : ${PHASES[cycle.phase]?.label ?? cycle.phase}${cycle.blocks[0]?.title ? ` (« ${cycle.blocks[0].title} », jusqu’au ${formatDate(cycle.blocks[0].end, { day: 'numeric', month: 'short' })})` : ''}.`)
  const week = weekOf(s.macro, today)
  if (week) out.push(`Macro-planification, semaine ${week.week || week.monday} : ${[week.phase, week.charge != null && `charge ${week.charge}`, week.volume != null && `volume ${week.volume}`, week.intensity != null && `intensité ${week.intensity}`, week.competition && `compétition : ${week.competition}`].filter(Boolean).join(' · ')}.`)

  // prochaines échéances
  const next = d.competitions.filter((c) => (c.end_date || c.date) >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 2)
  for (const c of next) out.push(`Compétition dans ${Math.round((Date.parse(c.date) - Date.parse(today)) / 864e5)} jours${c.level ? ` (niveau ${c.level})` : ''}.`)

  // séances prévues sur 7 jours
  const title = (a: Assignment) => d.sessions.find((x) => x.id === a.session_id)
  const coming = d.assignments.filter((a) => a.date >= today && a.date <= addDays(today, 7)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 8)
  if (coming.length) out.push('Séances prévues (7 jours) : ' + coming.map((a) => { const x = title(a); return `${formatDate(a.date, { weekday: 'short', day: 'numeric' })} ${x?.title ?? 'séance'}${x?.focus ? ` (${x.focus})` : ''}` }).join(' ; ') + '.')

  // ressenti des 14 derniers jours (moyennes du groupe)
  const recent = new Set(d.assignments.filter((a) => a.date < today && a.date >= addDays(today, -14)).map((a) => a.id))
  const fb = d.feedback.filter((f) => recent.has(f.assignment_id))
  if (fb.length >= 3) {
    const done = fb.filter((f) => f.completed)
    const rpe = avg(done.flatMap((f) => (f.rpe != null ? [f.rpe] : []))), fat = avg(fb.flatMap((f) => (f.fatigue != null ? [f.fatigue] : [])))
    const pain = fb.filter((f) => (f.pain ?? '').trim()).length
    out.push(`Retours des 14 derniers jours : ${fb.length} retours, ${Math.round((100 * done.length) / fb.length)} % de séances faites${rpe != null ? `, difficulté moyenne ${fr(rpe)}/10` : ''}${fat != null ? `, fatigue moyenne ${fr(fat)}/5` : ''}${pain ? `, ${pain} douleur(s) signalée(s)` : ''}.`)
  }

  // niveaux aux tests : moyenne du dernier résultat de chaque athlète (tests passés par au moins 3 athlètes)
  const levels: string[] = []
  for (const t of d.tests) {
    const last = new Map<string, TestResult>()
    for (const r of d.test_results.filter((r) => r.test_id === t.id && r.date >= addDays(today, -365))) { const p = last.get(r.athlete_id); if (!p || r.date > p.date) last.set(r.athlete_id, r) }
    if (last.size < 3) continue
    const m = avg([...last.values()].map((r) => r.value))!
    levels.push(`${t.name} ${fr(m, 2)}${t.unit ? ' ' + t.unit : ''} (${last.size} athlètes)`)
  }
  if (levels.length) out.push('Niveaux moyens aux tests : ' + levels.slice(0, 6).join(' ; ') + '.')
  return out.join('\n').slice(0, 2000)
}
