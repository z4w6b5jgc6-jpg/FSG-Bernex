import type { Block, SessionItem } from '../types'
import { uid } from './utils'

/** Séance proposée par l'assistant (bloc ```seance de sa réponse), prête à créer ou à appliquer au brouillon */
export interface Proposal { title: string; objective: string; focus: string; duration_min: number | null; blocks: Block[] }

const FIELDS = ['sets', 'reps', 'distance', 'duration', 'recovery', 'intensity', 'notes', 'load_kg'] as const
const str = (v: unknown, n: number) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').trim().slice(0, n)

/** Contrôle et remise en forme : uniquement des textes courts, des identifiants neufs, des tailles bornées */
export function normalizeProposal(raw: unknown): Proposal | null {
  if (!raw || typeof raw !== 'object') return null
  const x = raw as Record<string, unknown>
  if (!Array.isArray(x.blocks)) return null
  const blocks: Block[] = x.blocks.slice(0, 15).flatMap((b: unknown) => {
    if (!b || typeof b !== 'object') return []
    const bb = b as Record<string, unknown>
    const items: SessionItem[] = (Array.isArray(bb.items) ? bb.items : []).slice(0, 40).flatMap((i: unknown) => {
      if (!i || typeof i !== 'object') return []
      const ii = i as Record<string, unknown>
      const name = str(ii.name, 160)
      if (!name) return []
      const item: SessionItem = { id: uid(), name, sets: '', reps: '', distance: '', duration: '', recovery: '', intensity: '', notes: '' }
      for (const f of FIELDS) { const v = str(ii[f], f === 'notes' ? 600 : 80); if (v) item[f] = v }
      return [item]
    })
    const title = str(bb.title, 80)
    return title || items.length ? [{ id: uid(), title: title || 'Partie', items }] : []
  })
  if (!blocks.length || !blocks.some((b) => b.items.length)) return null
  const d = typeof x.duration_min === 'number' ? x.duration_min : Number.parseInt(str(x.duration_min, 6), 10)
  return { title: str(x.title, 140) || 'Séance proposée', objective: str(x.objective, 400), focus: str(x.focus, 40), duration_min: Number.isFinite(d) && d > 0 && d <= 600 ? Math.round(d) : null, blocks }
}

/** Sépare l'explication et la séance proposée ; pendant l'affichage progressif, le bloc pas encore terminé est masqué */
export function splitProposal(text: string): { text: string; proposal: Proposal | null; pending: boolean } {
  const start = text.search(/```(?:seance|séance|json)\s*\n?/i)
  if (start < 0) return { text, proposal: null, pending: false }
  const open = text.slice(start).match(/^```(?:seance|séance|json)\s*\n?/i)![0]
  const rest = text.slice(start + open.length)
  const end = rest.indexOf('```')
  const before = text.slice(0, start).trim()
  if (end < 0) return { text: before, proposal: null, pending: true }
  let proposal: Proposal | null = null
  try { proposal = normalizeProposal(JSON.parse(rest.slice(0, end).trim())) } catch { proposal = null }
  const after = rest.slice(end + 3).trim()
  return { text: [before, after].filter(Boolean).join('\n\n') || (proposal ? '' : text), proposal, pending: false }
}

const key = (i: SessionItem) => i.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()

/** Ce qui change entre la séance actuelle et la proposition (affiché avant d'appliquer) */
export function proposalDiff(current: Block[], next: Block[]): { added: string[]; removed: string[]; changed: number; before: number; after: number } {
  const a = current.flatMap((b) => b.items), c = next.flatMap((b) => b.items)
  const left = new Map<string, SessionItem[]>()
  for (const i of a) left.set(key(i), [...(left.get(key(i)) ?? []), i])
  const added: string[] = []
  let changed = 0
  for (const i of c) {
    const same = left.get(key(i))
    if (!same?.length) { added.push(i.name); continue }
    const old = same.shift()!
    if (FIELDS.some((f) => (old[f] ?? '') !== (i[f] ?? ''))) changed++
  }
  const removed = [...left.values()].flat().map((i) => i.name)
  return { added, removed, changed, before: a.length, after: c.length }
}
