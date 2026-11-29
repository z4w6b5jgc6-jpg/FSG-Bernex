import { Link } from 'react-router-dom'
import { ChatPanel } from '../components/ChatPanel'

/** Assistant entraîneur : discussion libre avec l'IA (noms d'athlètes masqués avant l'envoi) */
export function Assistant() {
  return (
    <div>
      <h1>Assistant</h1>
      <p className="small muted">Pose une question ou demande une séance (intention, météo, veille de compétition…). L’assistant tient compte de la phase de la saison et du ressenti récent du groupe, sans aucun nom. Pour retravailler une séance existante : ouvre-la dans Séances, rubrique « Assistant IA ».</p>
      <ChatPanel storageKey="athle-chat-general" />
      <p className="small"><Link to="/sources">Références de l’IA (publications utilisées) →</Link></p>
    </div>
  )
}
