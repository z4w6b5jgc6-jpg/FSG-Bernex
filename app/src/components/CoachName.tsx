import { useState } from 'react'
import { api } from '../api'
import { useData } from '../lib/data'
import { errorMessage } from '../lib/utils'

/** Prénom du coach affiché aux athlètes dans les messages (sinon le début de son adresse email) */
export function CoachName() {
  const { me, refreshMe } = useData()
  const [name, setName] = useState(me?.first_name ?? '')
  const [msg, setMsg] = useState<string | null>(null), [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true); setMsg(null)
    try { await api.setFirstName(name); await refreshMe(); setMsg('Enregistré : tes prochains messages seront signés ainsi.') } catch (e) { setMsg(errorMessage(e)) } finally { setBusy(false) }
  }
  return (
    <section className="card form">
      <label className="field"><span className="field-label">Mon prénom, affiché aux athlètes dans les messages</span>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Ex. Walter" /></label>
      <button className="btn small" disabled={busy || !name.trim() || name.trim() === (me?.first_name ?? '')} onClick={save}>Enregistrer</button>
      {msg && <p className="small" role="status">{msg}</p>}
    </section>
  )
}
