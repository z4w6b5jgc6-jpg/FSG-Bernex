// Brouillons gardés sur l'appareil (retour de séance, séries notées) : rien n'est perdu sans réseau
const PREFIX = 'athle-draft:'

export function loadDraft<T>(key: string): T | null {
  try { const raw = localStorage.getItem(PREFIX + key); return raw ? JSON.parse(raw) as T : null } catch { return null }
}
export function saveDraft(key: string, value: unknown) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)) } catch { /* stockage plein ou bloqué */ }
}
export function clearDraft(key: string) {
  try { localStorage.removeItem(PREFIX + key) } catch { /* ignore */ }
}
