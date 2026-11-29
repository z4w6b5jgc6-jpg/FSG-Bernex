// Lien « Mot de passe oublié » : l'email ouvre l'app avec une session temporaire.
// On retient qu'il faut d'abord choisir un nouveau mot de passe (même après rechargement de la page).
const KEY = 'athle-password-recovery'
const EVENT = 'athle-password-recovery'

/** À appeler avant que Supabase ne lise (et n'efface) l'adresse du lien reçu par email */
export function detectRecoveryLink() {
  try {
    if (/type=recovery/.test(window.location.hash + window.location.search)) sessionStorage.setItem(KEY, '1')
  } catch { /* stockage indisponible : l'événement de Supabase prend le relais */ }
}

export function isRecovering(): boolean {
  try { return sessionStorage.getItem(KEY) === '1' } catch { return false }
}

export function setRecovering(on: boolean) {
  try { if (on) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY) } catch { /* ignore */ }
  window.dispatchEvent(new Event(EVENT))
}

export function onRecoveryChange(cb: () => void): () => void {
  window.addEventListener(EVENT, cb)
  return () => window.removeEventListener(EVENT, cb)
}

/** Oublie la demande sans changer d'écran (le message de confirmation reste affiché) */
export function forgetRecovery() {
  try { sessionStorage.removeItem(KEY) } catch { /* ignore */ }
}
