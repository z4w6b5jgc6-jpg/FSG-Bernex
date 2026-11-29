import type { Assignment, Athlete, Feedback, PersonalRecord, Tip, Wellness } from '../types'
import { BUILTIN_TIPS } from '../data/tips'
import { addDays, athletesFor, todayISO } from './utils'

/** Couleur du club (par défaut) puis couleurs au choix de l'athlète */
export const CLUB_COLOR = '#1a8526'
/** Ancienne couleur par défaut (orange) : affichée comme la couleur du club */
const LEGACY_DEFAULT = '#e85d04'
export const ACCENTS = [CLUB_COLOR, '#ea580c', '#dc2626', '#db2777', '#7c3aed', '#2563eb', '#0891b2', '#059669', '#16a34a', '#ca8a04', '#475569']

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const lum = ([r, g, b]: number[]) => { const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
const contrast = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const hex = (c: number[]) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')

/** Couleur ajustée (même teinte, plus foncée ou plus claire) pour que le texte reste lisible :
 *  contraste ≥ 4,6:1 avec le blanc en mode clair, avec le fond sombre en mode sombre (WCAG AA) */
export function readableAccent(color: string, mode: 'light' | 'dark'): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color
  const ref = mode === 'light' ? [238, 241, 244] : [11, 17, 32]
  let c = rgb(color)
  for (let i = 0; i < 40 && contrast(c, ref) < 4.6; i++) c = mode === 'light' ? c.map((v) => v * 0.94) : c.map((v) => v + (255 - v) * 0.08)
  return hex(c)
}

/** Applique la couleur choisie par l'athlète à toute l'app (ajustée pour rester lisible) */
export function applyAccent(color: string | null) {
  const root = document.documentElement
  const custom = color && color !== LEGACY_DEFAULT && color !== CLUB_COLOR ? color : null
  root.style.removeProperty('--primary')
  if (custom) { root.style.setProperty('--accent-light', readableAccent(custom, 'light')); root.style.setProperty('--accent-dark', readableAccent(custom, 'dark')) }
  else { root.style.removeProperty('--accent-light'); root.style.removeProperty('--accent-dark') }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', custom ?? '#22a02f')
}

/** Couleur affichée comme sélectionnée dans le profil */
export function shownColor(color: string | null | undefined): string {
  return !color || color === LEGACY_DEFAULT ? CLUB_COLOR : color
}

export function myAssignments(assignments: Assignment[], me: Athlete): Assignment[] {
  return assignments.filter((a) => athletesFor(a, [me]).length > 0)
}

/** Nombre de séances passées consécutives (les plus récentes) avec un retour « faite » */
export function feedbackStreak(mine: Assignment[], feedback: Feedback[]): number {
  const today = todayISO()
  const past = mine.filter((a) => a.date <= today).sort((a, b) => b.date.localeCompare(a.date))
  let n = 0
  for (const a of past) {
    const f = feedback.find((x) => x.assignment_id === a.id)
    if (f?.completed) n++
    else if (a.date === today && !f) continue // la séance du jour n'est pas encore faite : elle ne casse pas la série
    else break
  }
  return n
}

/** Nombre de jours consécutifs (jusqu'à aujourd'hui ou hier) avec un check-in */
export function checkinStreak(wellness: Wellness[]): number {
  const dates = new Set(wellness.map((w) => w.date))
  let d = dates.has(todayISO()) ? todayISO() : addDays(todayISO(), -1)
  let n = 0
  while (dates.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export interface Badge { id: string; emoji: string; title: string; desc: string; earned: boolean }

export function computeBadges(p: {
  athlete: Athlete
  done: number
  feedbackCount: number
  streak: number
  records: PersonalRecord[]
  wellness: Wellness[]
}): Badge[] {
  const profileComplete = !!(p.athlete.goals && p.athlete.events)
  const b = (id: string, emoji: string, title: string, desc: string, earned: boolean) => ({ id, emoji, title, desc, earned })
  return [
    b('first', '', 'Premier retour', 'Donner ton ressenti après une séance', p.feedbackCount >= 1),
    b('s5', '', '5 séances', '5 séances réalisées', p.done >= 5),
    b('s15', '', '15 séances', '15 séances réalisées', p.done >= 15),
    b('s30', '', '30 séances', '30 séances réalisées', p.done >= 30),
    b('streak3', '', 'En feu', '3 séances de suite avec retour', p.streak >= 3),
    b('streak10', '', 'Inarrêtable', '10 séances de suite avec retour', p.streak >= 10),
    b('record', '', 'Recordman', 'Ajouter un premier record perso', p.records.length >= 1),
    b('records5', '', 'Collectionneur', '5 records enregistrés', p.records.length >= 5),
    b('checkin', '', 'À l’écoute', 'Faire 7 check-ins bien-être', p.wellness.length >= 7),
    b('sleep', '', 'Gros dormeur', '5 nuits de 8 h ou plus', p.wellness.filter((w) => (w.sleep_hours ?? 0) >= 8).length >= 5),
    b('profile', '', 'Mon style', 'Compléter ton profil (disciplines, objectif)', profileComplete),
    b('fav', '', 'Curieux', 'Mettre 3 conseils en favoris', p.athlete.favorite_tips.length >= 3),
  ]
}

export function allTips(custom: Tip[]): Tip[] {
  return [...custom, ...BUILTIN_TIPS]
}

/** Un conseil différent chaque jour */
export function tipOfTheDay(tips: Tip[]): Tip | null {
  if (tips.length === 0) return null
  const day = Math.floor(Date.now() / 86_400_000)
  return tips[day % tips.length]
}

export function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'Bonne nuit'
  if (h < 12) return 'Bonjour'
  if (h < 18) return 'Salut'
  return 'Bonsoir'
}
