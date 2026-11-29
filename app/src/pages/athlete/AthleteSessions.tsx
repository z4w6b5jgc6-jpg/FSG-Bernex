import { isReleased, releaseAt, releaseText } from '../../lib/release'
import { useEffect, useState, type FormEvent } from 'react'
import { BackLink } from '../../components/BackLink'
import { TrainingInfo } from '../../components/TrainingInfo'
import { Link, useParams } from 'react-router-dom'
import { useData, useMyAthlete } from '../../lib/data'
import { WorkoutTracker } from '../../components/WorkoutTracker'
import { MyTargets } from '../../components/TargetTable'
import { Thread } from '../../components/Thread'
import { api } from '../../api'
import { feedbackWorthNotice } from '../../lib/messages'
import { FeedbackScores } from '../../components/FeedbackCard'
import { Empty, Field, FATIGUE_TEXT, MOOD_TEXT, RECOVERY_TEXT, RPE_LABELS, Scale } from '../../components/ui'
import type { Assignment, Feedback } from '../../types'
import { myAssignments } from '../../lib/athlete'
import { addDays, errorMessage, formatDate, todayISO } from '../../lib/utils'
import { SessionView } from '../../components/SessionView'
import { useSessionPreviews } from '../../lib/previews'
import { latestVma } from '../../lib/vma'
import { sprintReference } from '../../lib/sprint'
import { clearDraft, loadDraft, saveDraft } from '../../lib/drafts'

export function AthleteSessions() {
  const me = useMyAthlete()
  const { assignments, sessions, feedback } = useData()
  const previews = useSessionPreviews()
  const [tab, setTab] = useState<'next' | 'past'>('next')
  const [more, setMore] = useState(false)
  if (!me) return null
  const today = todayISO()
  const mine = myAssignments(assignments, me)
  const upcoming = mine.filter((a) => a.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  const past = mine.filter((a) => a.date < today).sort((a, b) => b.date.localeCompare(a.date))
  // titre connu même avant l'ouverture du contenu (aperçu), sinon « Entraînement »
  const title = (a: Assignment) => (isReleased(a) && sessions.find((s) => s.id === a.session_id)?.title) || previews.get(a.id)?.title || 'Entraînement'
  // semaines : lundi de la date
  const monday = (d: string) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toISOString().slice(0, 10) }
  const thisWeek = monday(today)
  const weekLabel = (m: string) => m === thisWeek ? 'Cette semaine' : m === addDays(thisWeek, 7) ? 'Semaine prochaine' : `Semaine du ${formatDate(m, { day: 'numeric', month: 'long' })}`
  const shown = more ? upcoming : upcoming.filter((a) => a.date < addDays(thisWeek, 28))
  const weeks = [...new Set(shown.map((a) => monday(a.date)))]

  const Row = ({ a }: { a: Assignment }) => {
    const f = feedback.find((x) => x.assignment_id === a.id)
    const status = a.date >= today ? null : f ? (f.completed ? ['green', 'Fait'] : ['grey', 'Absent']) : ['orange', 'Retour']
    return (
      <Link to={`/seances/${a.id}`} className="row-item">
        <span className="day-chip"><b>{Number(a.date.slice(-2))}</b><small>{formatDate(a.date, { weekday: 'short' })}</small></span>
        <span className="row-main">{title(a)}<small>{[a.date === today ? 'Aujourd’hui' : '', a.time, a.location].filter(Boolean).join(' · ')}</small></span>
        {status && <span className={`status ${status[0]}`}>{status[1]}</span>}
        <span className="chev" aria-hidden>›</span>
      </Link>
    )
  }

  return (
    <div>
      <h1>Mes séances</h1>
      <div className="tabs plan-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'next'} className={tab === 'next' ? 'active' : ''} onClick={() => setTab('next')}>À venir</button>
        <button role="tab" aria-selected={tab === 'past'} className={tab === 'past' ? 'active' : ''} onClick={() => setTab('past')}>Passées</button>
      </div>
      {tab === 'next' && (upcoming.length === 0 ? <Empty>Pas de séance prévue pour l’instant.</Empty> : <>
        {weeks.map((w) => (
          <section key={w}>
            <h2 className="section-title">{weekLabel(w)}</h2>
            <div className="rows">{shown.filter((a) => monday(a.date) === w).map((a) => <Row key={a.id} a={a} />)}</div>
          </section>
        ))}
        {!more && shown.length < upcoming.length && <button className="btn block" onClick={() => setMore(true)}>Voir les {upcoming.length - shown.length} suivantes</button>}
      </>)}
      {tab === 'past' && (past.length === 0 ? <Empty>Rien pour l’instant.</Empty> : <div className="rows">{past.slice(0, more ? undefined : 15).map((a) => <Row key={a.id} a={a} />)}</div>)}
      {tab === 'past' && !more && past.length > 15 && <button className="btn block" onClick={() => setMore(true)}>Voir tout</button>}
      <details className="section-fold"><summary>Organisation des entraînements</summary><TrainingInfo /></details>
    </div>
  )
}

const nowMs = () => Date.now()

export function AthleteSessionDetail() {
  const { id } = useParams()
  const me = useMyAthlete()
  const { assignments, sessions, session_adjustments, feedback, loading, tests, test_results, records } = useData()
  const previews = useSessionPreviews()
  const [view, setView] = useState<'read' | 'log'>('read')
  const a = assignments.find((x) => x.id === id)
  const common = a && sessions.find((x) => x.id === a.session_id)
  const adjustment = a && me && session_adjustments.find((x) => x.assignment_id === a.id && x.athlete_id === me.id)
  const s = a && common && isReleased(a) ? { ...common, ...adjustment?.content } : undefined
  const { reload } = useData()
  // contenu pas encore visible (règle du groupe) : on recharge tout seul à l'heure prévue
  const at = a && !s ? releaseAt(a) : null
  const atMs = at ? at.getTime() : 0
  useEffect(() => {
    if (!atMs) return
    const ms = atMs - nowMs()
    if (ms > 6 * 3600e3) return
    const t = setTimeout(() => reload(), Math.max(ms, 0) + 3000)
    return () => clearTimeout(t)
  }, [atMs, reload])
  if (!me || !a) return loading ? <p className="muted">Chargement…</p> : <Empty>Séance introuvable. <Link to="/seances">Retour</Link></Empty>
  const fb = feedback.find((f) => f.assignment_id === a.id)
  const preview = previews.get(a.id)
  const myResults = test_results.filter((r) => r.athlete_id === me.id)
  const vma = latestVma(tests, myResults)?.value ?? null
  const sprintLevel = sprintReference(tests, myResults, records.filter((r) => r.athlete_id === me.id))?.level ?? null
  // Les « Remarques » du plan sont des notes de coach (elles citent parfois d'autres athlètes) : pas affichées ici

  return (
    <div className="athlete-session-workspace">
      <BackLink to="/seances" label="Mes séances" />
      <div className="athlete-workout-heading"><p className="eyebrow">{(s?.focus || preview?.focus) ? `MA SÉANCE · ${(s?.focus || preview?.focus || '').toUpperCase()}` : 'MA SÉANCE'}</p><h1>{s?.title ?? preview?.title ?? 'Séance'}</h1>{(s?.duration_min ?? preview?.duration_min) != null && <span className="pill">{s?.duration_min ?? preview?.duration_min} min prévues</span>}</div>
      <p className="muted">{formatDate(a.date)}{a.time && ` · ${a.time}`}{a.location && ` · ${a.location}`}</p>
      {s && a.note && <div className="alert info">{a.note}</div>}
      {s ? (
        <>
          {adjustment && <div className="alert info"><b>Ton programme a été adapté par ton coach.</b><p>{adjustment.rationale}</p></div>}
          {!!s.targets?.length && <MyTargets targets={s.targets} athleteId={me.id} />}
          <div className="tabs plan-tabs" role="tablist" aria-label="Affichage de la séance">
            <button role="tab" aria-selected={view === 'read'} className={view === 'read' ? 'active' : ''} onClick={() => setView('read')}>Programme</button>
            <button role="tab" aria-selected={view === 'log'} className={view === 'log' ? 'active' : ''} onClick={() => setView('log')}>Noter mes séries</button>
          </div>
          {view === 'read'
            ? <div className="card"><SessionView session={s} vma={vma} sprintLevel={sprintLevel} athlete />
                <p className="small muted">Pour garder tes charges, chronos ou répétitions, ouvre « Noter mes séries ». Après la séance, donne ton retour plus bas.</p></div>
            : <WorkoutTracker session={s} assignmentId={a.id} athleteId={me.id} />}
        </>
      ) : (
        <div className="card content-locked">
          <b>Le détail de la séance sera visible {at ? releaseText(at) : 'bientôt'}.</b>
          <p className="small muted">Ton coach le dévoile juste avant l’entraînement. En attendant, tu peux lui écrire ci-dessous.</p>
          <button className="btn small" onClick={() => reload()}>Actualiser</button>
        </div>
      )}
      <section id="workout-feedback" className="workout-feedback">
        <p className="eyebrow">APRÈS L’EFFORT</p><h2>Mon retour</h2>
        {a.date <= todayISO() ? (
          <FeedbackForm key={fb?.id ?? 'new'} athleteId={me.id} assignmentId={a.id} fb={fb} />
        ) : (
          <p className="muted">Tu pourras donner ton ressenti le jour de la séance.</p>
        )}
      </section>
      <section>
        <h2>Échanger avec ton coach</h2>
        <div className="card"><Thread assignmentId={a.id} athleteId={me.id} fb={fb} coach={false} /></div>
      </section>
    </div>
  )
}

function FeedbackForm({ athleteId, assignmentId, fb }: { athleteId: string; assignmentId: string; fb?: Feedback }) {
  const { save } = useData()
  const draftKey = `feedback:${assignmentId}`
  const initial = {
    completed: fb?.completed ?? true, rpe: fb?.rpe ?? null, fatigue: fb?.fatigue ?? null,
    duration_min: fb?.duration_min ?? null, mood: fb?.mood ?? null, recovery_fit: fb?.recovery_fit ?? null, pain: fb?.pain ?? '', comment: fb?.comment ?? '',
  }
  // brouillon gardé sur l'appareil (stade sans réseau, app fermée par erreur)
  const draft = loadDraft<typeof initial>(draftKey)
  const [editing, setEditing] = useState(!fb || !!draft)
  const [f, setF] = useState(draft ?? initial)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(draft ? 'Retour pas encore envoyé : vérifie puis touche « Envoyer mon retour ».' : null)
  const set = (p: Partial<typeof f>) => { const next = { ...f, ...p }; setF(next); saveDraft(draftKey, next) }
  // réseau revenu : on renvoie automatiquement un retour resté en attente
  useEffect(() => {
    const retry = () => { if (loadDraft(draftKey) && !busy) document.getElementById('feedback-send')?.click() }
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [draftKey, busy])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (f.duration_min != null && (!Number.isFinite(f.duration_min) || f.duration_min < 0 || f.duration_min > 600)) return setErr('La durée doit être comprise entre 0 et 600 minutes.')
    if (f.completed && f.rpe == null) return setErr('Indique la difficulté de la séance.')
    setBusy(true)
    setErr(null)
    try {
      const row = { ...f, id: fb?.id, assignment_id: assignmentId, athlete_id: athleteId }
      // base pas encore mise à jour (#/base) : le retour part quand même, sans la question sur la récup
      const saved = await save('feedback', row).catch((e2) => {
        if (/recovery_fit/.test(errorMessage(e2))) { const { recovery_fit: _r, ...rest } = row; void _r; return save('feedback', rest) }
        throw e2
      })
      // le coach est prévenu s'il y a un commentaire, une douleur, une forte fatigue ou un gros effort
      if (feedbackWorthNotice(f)) api.notify('feedback', saved.id)
      clearDraft(draftKey)
      setEditing(false)
    } catch (e2) {
      const offline = !navigator.onLine || /fetch|network|réseau/i.test(errorMessage(e2))
      setErr(offline ? 'Pas de réseau : ton retour est gardé sur ce téléphone. Il partira tout seul dès que le réseau revient (ou touche à nouveau « Envoyer »).' : errorMessage(e2))
    } finally {
      setBusy(false)
    }
  }

  if (!editing && fb) {
    return (
      <div className="card">
        <p className="ok-text">✓ Merci, ton retour a bien été envoyé !</p>
        <FeedbackScores fb={fb} athlete />
        {fb.pain && <p className="small">{fb.pain}</p>}
        {fb.comment && <p className="comment">« {fb.comment} »</p>}
        <button className="btn small" onClick={() => setEditing(true)}>Modifier mon retour</button>
      </div>
    )
  }

  return (
    <form className="card form" onSubmit={submit}>
      <p className="privacy-note">🔒 Ton retour est visible seulement par tes coachs. Sois franc·he : c’est ce qui leur permet d’adapter tes séances.</p>
      <div className="field">
        <span className="field-label" id="fb-done">As-tu fait la séance ?</span>
        <div className="scale" role="group" aria-labelledby="fb-done">
          <button type="button" aria-pressed={f.completed} className={`scale-btn wide ${f.completed ? 'active' : ''}`} onClick={() => set({ completed: true })}>Oui</button>
          <button type="button" aria-pressed={!f.completed} className={`scale-btn wide ${!f.completed ? 'active' : ''}`} onClick={() => set({ completed: false })}>Non</button>
        </div>
      </div>
      {f.completed && <Field label="Durée réellement effectuée (minutes)" hint="Inclure l’échauffement et le retour au calme. Laisser vide si inconnue."><input type="number" min="0" max="600" value={f.duration_min??''} onChange={e=>set({duration_min:e.target.value===''?null:Number(e.target.value)})}/></Field>}
      {f.completed && (
        <div className="field">
          <span className="field-label">C’était dur ? (1 = très facile, 10 = maximal)</span>
          <Scale label="C’était dur ?" min={1} max={10} value={f.rpe} onChange={(rpe) => set({ rpe })} labels={RPE_LABELS} />
          {f.rpe != null && <span className="hint">{RPE_LABELS[f.rpe]}</span>}
        </div>
      )}
      <div className="field">
        <span className="field-label">Ta forme après la séance (1 = pleine forme, 5 = épuisé·e)</span>
        <Scale label="Ta forme après la séance" min={1} max={5} value={f.fatigue} onChange={(fatigue) => set({ fatigue })} labels={FATIGUE_TEXT} />
        {f.fatigue != null && <span className="hint">{FATIGUE_TEXT[f.fatigue]}</span>}
      </div>

      {f.completed && (
        <div className="field">
          <span className="field-label">Les temps de récupération étaient…</span>
          <div className="scale" role="group" aria-label="Les temps de récupération étaient">
            {[1, 2, 3].map((v) => (
              <button key={v} type="button" aria-pressed={f.recovery_fit === v} className={`scale-btn wide ${f.recovery_fit === v ? 'active' : ''}`} onClick={() => set({ recovery_fit: f.recovery_fit === v ? null : v })}>
                {RECOVERY_TEXT[v]}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="field">
        <span className="field-label">Ton plaisir (1 = pas bien, 5 = super)</span>
        <Scale label="Ton plaisir" min={1} max={5} value={f.mood} onChange={(mood) => set({ mood })} labels={MOOD_TEXT} />
        {f.mood != null && <span className="hint">{MOOD_TEXT[f.mood]}</span>}
      </div>
      <label className="field">
        <span className="field-label">As-tu mal quelque part ? (facultatif)</span>
        <input value={f.pain} onChange={(e) => set({ pain: e.target.value })} placeholder="Ex. un peu mal au genou gauche" />
      </label>
      <label className="field">
        <span className="field-label">Ton commentaire (facultatif)</span>
        <textarea rows={3} value={f.comment} onChange={(e) => set({ comment: e.target.value })}
          placeholder={f.completed ? 'Ce qui était bien, ce qui était difficile…' : 'Pourquoi tu n’as pas pu venir ?'} />
      </label>
      {err && <div className="alert warn">{err}</div>}
      <button id="feedback-send" className="btn primary block" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer mon retour'}</button>
    </form>
  )
}
