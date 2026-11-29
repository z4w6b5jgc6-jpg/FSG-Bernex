import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useData } from '../lib/data'
import { redactNames, redactSession } from '../lib/redact'
import { libraryForAI } from '../lib/aiLibrary'
import { settings } from '../lib/settings'
import { parseSessionText } from '../lib/sessionText'
import { groupContext } from '../lib/aiContext'
import { proposalDiff, splitProposal, type Proposal } from '../lib/aiProposal'
import { itemPlain } from '../lib/plainText'
import { sessionForAI } from '../lib/sessionAI'
import type { Block, ChatMessage, Session } from '../types'
import { errorMessage } from '../lib/utils'
import { RichText } from './RichText'

export const PERIODS = ['Préparation générale', 'Préparation spécifique', 'Pré-compétition', 'Compétition', 'Récupération / transition']

/** Ancien format (séance écrite en texte, sans bloc ```seance) : on la reconnaît encore pour pouvoir la créer */
function sessionInText(text: string): Proposal | null {
  const lines = text.split('\n').map((l) => l.replace(/\*\*/g, ''))
  const first = lines.findIndex((l) => /^#{1,4}\s+|^[^:]{2,50}:\s*$/.test(l.trim()))
  const body = (first >= 0 ? lines.slice(first) : lines).map((l) => l.replace(/^#{1,4}\s+(.*?)\s*:?\s*$/, '$1 :'))
  const s = parseSessionText(['Mercredi 1 janvier 2031', ...body], 'Séance proposée').sessions[0]
  return s && s.blocks.length >= 2 && s.blocks.reduce((n, b) => n + b.items.length, 0) >= 4
    ? { title: 'Séance proposée', objective: '', focus: '', duration_min: null, blocks: s.blocks } : null
}

/** Séance proposée : aperçu, puis « Créer cette séance » ou « Appliquer au brouillon » (rien sans le clic du coach) */
function ProposalCard({ proposal, session, onApplyBlocks }: { proposal: Proposal; session?: Session | null; onApplyBlocks?: (blocks: Block[]) => void }) {
  const { save } = useData()
  const nav = useNavigate()
  const [created, setCreated] = useState<string | null>(null), [applied, setApplied] = useState(false), [err, setErr] = useState<string | null>(null)
  const count = proposal.blocks.reduce((n, b) => n + b.items.length, 0)
  const diff = session ? proposalDiff(session.blocks, proposal.blocks) : null
  const create = async () => {
    const title = prompt('Nom de la nouvelle séance :', proposal.title)
    if (!title) return
    try {
      const saved = await save('sessions', { title, objective: proposal.objective, focus: proposal.focus || session?.focus || '', duration_min: proposal.duration_min ?? session?.duration_min ?? null, blocks: proposal.blocks })
      setCreated(saved.id)
    } catch (e) { setErr(errorMessage(e)) }
  }
  const apply = () => {
    if (!onApplyBlocks || !diff) return
    if (!confirm(`Remplacer le contenu de la séance par la proposition ?\n\n${diff.added.length} exercice(s) ajouté(s), ${diff.removed.length} retiré(s), ${diff.changed} modifié(s).\nLa séance n’est pas enregistrée tant que tu n’as pas touché « Enregistrer ».`)) return
    onApplyBlocks(proposal.blocks); setApplied(true)
  }
  return (
    <div className="proposal-card">
      <p className="proposal-title"><b>{proposal.title}</b><small>{[proposal.focus, proposal.duration_min && `${proposal.duration_min} min`, `${proposal.blocks.length} parties`, `${count} exercices`].filter(Boolean).join(' · ')}</small></p>
      {proposal.objective && <p className="small">Objectif : {proposal.objective}</p>}
      <details>
        <summary className="small">Voir la séance proposée</summary>
        {proposal.blocks.map((b) => (
          <div key={b.id} className="proposal-block"><b className="small">{b.title}</b>
            <ul>{b.items.map((i) => <li key={i.id} className="small"><b>{i.name}</b>{itemPlain(i) && ` — ${itemPlain(i)}`}{i.notes && <span className="muted"> ({i.notes})</span>}</li>)}</ul>
          </div>
        ))}
      </details>
      {diff && (diff.added.length > 0 || diff.removed.length > 0 || diff.changed > 0) && (
        <p className="tiny muted">Par rapport à la séance actuelle : {diff.added.length ? `ajoute ${diff.added.slice(0, 4).join(', ')}${diff.added.length > 4 ? '…' : ''}` : 'aucun ajout'} · {diff.removed.length ? `retire ${diff.removed.slice(0, 4).join(', ')}${diff.removed.length > 4 ? '…' : ''}` : 'aucun retrait'} · {diff.changed} modifié(s).</p>
      )}
      <div className="row gap wrap">
        {onApplyBlocks && session && (applied
          ? <span className="status green">Appliquée au brouillon : vérifie puis Enregistrer</span>
          : <button className="btn small primary" onClick={apply}>Appliquer à cette séance</button>)}
        {created
          ? <button className="btn small" onClick={() => nav(`/seances/${created}`)}>✓ Séance créée : l’ouvrir</button>
          : <button className={`btn small ${onApplyBlocks ? '' : 'primary'}`} onClick={create}>{onApplyBlocks ? 'En faire une nouvelle séance' : 'Créer cette séance'}</button>}
      </div>
      {err && <p className="alert warn small">{err}</p>}
    </div>
  )
}

function AssistantMessage({ content, session, onApplyBlocks, pendingLabel }: { content: string; session?: Session | null; onApplyBlocks?: (blocks: Block[]) => void; pendingLabel?: boolean }) {
  const { text, proposal, pending } = splitProposal(content)
  const fallback = !proposal && !pending ? sessionInText(text) : null
  return (
    <>
      {text && <RichText text={text} />}
      {pending && <p className="small muted">{pendingLabel ? 'Préparation de la séance…' : 'Séance incomplète : redemande-la.'}</p>}
      {(proposal ?? fallback) && <ProposalCard proposal={(proposal ?? fallback)!} session={session} onApplyBlocks={onApplyBlocks} />}
    </>
  )
}

/** Assistant unique (page Assistant et éditeur de séance) : IA gratuite de Cloudflare, noms masqués avant l'envoi,
 *  contexte anonyme du groupe, séance jointe ; les séances proposées s'appliquent seulement sur clic du coach */
export function ChatPanel({ session, storageKey, onApplyBlocks }: { session?: Session | null; storageKey: string; onApplyBlocks?: (blocks: Block[]) => void }) {
  const data = useData()
  const { athletes, competitions, evidence_library } = data
  const [messages, setMessages] = useState<ChatMessage[]>(() => { try { return JSON.parse(sessionStorage.getItem(storageKey) ?? '[]') } catch { return [] } })
  const [input, setInput] = useState('')
  const [period, setPeriod] = useState(() => { try { return localStorage.getItem('athle-period') ?? '' } catch { return '' } })
  const [busy, setBusy] = useState(false), [live, setLive] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [masked, setMasked] = useState(0)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => { try { sessionStorage.setItem(storageKey, JSON.stringify(messages)) } catch { /* ignore */ } }, [messages, storageKey])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [messages, busy, live])

  const send = async (text: string) => {
    const q = text.trim()
    if (!q || busy) return
    const { text: safe, count } = redactNames(q, athletes)
    setMasked((m) => m + count)
    const nextMsgs: ChatMessage[] = [...messages, { role: 'user', content: safe }]
    setMessages(nextMsgs); setInput(''); setErr(null); setBusy(true); setLive('')
    // contexte anonyme recalculé à chaque question (phase, semaine, ressenti, tests) ; les noms restent masqués
    const contexte = [period && `Période choisie par l’entraîneur : ${period}.`, redactNames(groupContext(data), athletes).text].filter(Boolean).join('\n')
    try {
      const reply = await api.chat({
        messages: nextMsgs.slice(-12),
        session: session ? redactSession(sessionForAI(session), athletes) : null,
        library: libraryForAI(evidence_library, athletes),
        groupe: redactNames(settings().group ?? '', athletes).text,
        contexte,
      }, setLive)
      setMessages([...nextMsgs, { role: 'assistant', content: reply }])
    } catch (e) {
      setErr(errorMessage(e))
    } finally {
      setBusy(false); setLive('')
    }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); send(input) }

  const next = competitions.filter((c) => (c.end_date || c.date) >= new Date().toISOString().slice(0, 10)).sort((a, b) => a.date.localeCompare(b.date))[0]
  const quick = session
    ? ['Analyse cette séance et propose une version améliorée', 'Il pleut : propose un plan B en salle avec la même intention', 'Version allégée pour la veille d’une compétition', 'Les récupérations sont-elles adaptées à l’objectif ?']
    : ['Propose une séance de vitesse adaptée à la phase en cours', 'Il pleut : séance de remplacement en salle (sauts et vitesse)', 'Mon intention : travailler l’impulsion en longueur. Propose une séance', 'Vu les retours récents du groupe, faut-il alléger la semaine ?']

  return (
    <div className="chat">
      <div className="row gap wrap chat-context">
        <select aria-label="Période de préparation" value={period} onChange={(e) => { setPeriod(e.target.value); try { localStorage.setItem('athle-period', e.target.value) } catch { /* ignore */ } }}>
          <option value="">Période (sinon celle de la page Saison)</option>
          {PERIODS.map((p) => <option key={p}>{p}</option>)}
        </select>
        {next && <span className="tiny muted">Prochaine compétition le {new Date(next.date).toLocaleDateString('fr-CH', { day: 'numeric', month: 'short' })} (niveau {next.level})</span>}
        {messages.length > 0 && <button className="btn ghost small" onClick={() => setMessages([])}>Nouvelle discussion</button>}
      </div>

      <div className="chat-list" aria-live="polite">
        {messages.length === 0 && !busy && (
          <div className="chat-empty">
            <p className="small muted">{session ? 'L’assistant voit cette séance, la phase de la saison et le ressenti récent du groupe (sans noms). Il peut proposer une nouvelle version : tu choisis de l’appliquer ou non.' : 'L’assistant connaît la phase de la saison, la semaine prévue et le ressenti récent du groupe (sans noms). Il peut proposer une séance complète, que tu crées en un clic.'}</p>
            <div className="chips-wrap">{quick.map((q) => <button key={q} className="mini-chip" onClick={() => send(q)}>{q}</button>)}</div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`bubble ${m.role}`}>
            {m.role === 'assistant' ? <AssistantMessage content={m.content} session={session} onApplyBlocks={onApplyBlocks} /> : <span>{m.content}</span>}
          </div>
        ))}
        {busy && <div className="bubble assistant">{live ? <AssistantMessage content={live} pendingLabel /> : <span className="muted">L’assistant réfléchit…</span>}</div>}
        <div ref={end} />
      </div>

      {err && <div className="alert warn small">{err}</div>}
      <form className="chat-input" onSubmit={submit}>
        <textarea rows={2} value={input} onChange={(e) => setInput(e.target.value)} aria-label="Question à l’assistant" placeholder={session ? 'Ex. Je veux rester sur piste : adapte la séance en gardant l’objectif' : 'Ex. Il pleut, que faire à la place ?'}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); send(input) } }} />
        <button className="btn primary" disabled={busy || !input.trim()}>Envoyer</button>
      </form>
      <p className="tiny muted">IA gratuite de Cloudflare. Les noms de tes athlètes sont masqués avant l’envoi{masked ? ` (${masked} masqué${masked > 1 ? 's' : ''})` : ''} ; seules des moyennes du groupe sont transmises. Évite d’écrire des informations de santé. Relis toujours les dosages proposés.</p>
    </div>
  )
}
