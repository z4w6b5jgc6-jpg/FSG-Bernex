import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { Logo } from '../components/Logo'
import { forgetRecovery, setRecovering } from '../lib/passwordRecovery'
import { errorMessage } from '../lib/utils'

/** Choix d'un nouveau mot de passe (lien « Mot de passe oublié » reçu par email, ou depuis les réglages) */
export function NewPassword({ email }: { email: string }) {
  const [pw, setPw] = useState(''), [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), [done, setDone] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(null)
    if (pw.length < 8) return setErr('Au moins 8 caractères.')
    if (pw !== pw2) return setErr('Les deux mots de passe ne sont pas identiques.')
    setBusy(true)
    try { await api.updatePassword(pw); forgetRecovery(); setDone(true) } catch (e2) { setErr(errorMessage(e2)) } finally { setBusy(false) }
  }
  return (
    <div className="login">
      <div className="login-hero"><Logo kind="club" className="club-logo" alt="FSG Bernex-Confignon" /><h1>Nouveau mot de passe</h1></div>
      {done ? (
        <div className="card login-card form">
          <p><b>Mot de passe changé.</b></p>
          <p className="small">Si tu utilises l’app depuis l’écran d’accueil de ton iPad ou téléphone, ouvre-la et connecte-toi avec <b>{email}</b> et ce nouveau mot de passe : elle ne partage pas la connexion de Safari.</p>
          <button className="btn primary block" onClick={() => setRecovering(false)}>Continuer</button>
        </div>
      ) : (
        <form className="card login-card form" onSubmit={submit}>
          <p className="small">Compte : <b>{email}</b></p>
          <label className="field"><span className="field-label">Nouveau mot de passe</span>
            <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} required /></label>
          <label className="field"><span className="field-label">Confirmer</span>
            <input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} minLength={8} required /></label>
          {err && <div className="alert warn">{err}</div>}
          <button className="btn primary block" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer le mot de passe'}</button>
          <button type="button" className="link small center" onClick={() => setRecovering(false)}>Annuler</button>
        </form>
      )}
    </div>
  )
}
