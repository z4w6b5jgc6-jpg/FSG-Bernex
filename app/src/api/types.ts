import type { AiAdvice, ChatMessage, ClubInfo, CoachInvite, JoinProfile, Me, Session, TableName, Tables } from '../types'

export type Row<K extends TableName> = Tables[K]
export type Draft<K extends TableName> = Partial<Tables[K]> & { id?: string }

export interface Api {
  mode: 'demo' | 'supabase'
  research(options:import('../lib/research').ResearchRequest):Promise<import('../lib/research').ResearchResult>

  // Comptes
  getMe(): Promise<Me | null>
  onAuthChange(cb: () => void): () => void
  signIn(email: string, password: string): Promise<void>
  /** Retourne false si l'email doit d'abord être confirmé */
  signUp(email: string, password: string): Promise<boolean>
  signOut(): Promise<void>
  resetPassword(email: string): Promise<void>
  /** Prénom du coach affiché aux athlètes dans les messages */
  setFirstName(name: string): Promise<void>
  /** Athlète : titre, type et durée de ses séances, même avant l'ouverture du contenu */
  sessionPreviews(): Promise<import('../types').SessionPreview[]>
  /** Nouveau mot de passe pour le compte connecté (après le lien « Mot de passe oublié », ou depuis les réglages) */
  updatePassword(password: string): Promise<void>

  // Club
  createClub(name: string): Promise<void>
  clubByCode(code: string): Promise<ClubInfo | null>
  joinClub(code: string, profile: JoinProfile): Promise<void>
  regenerateInviteCode(): Promise<string>
  saveTrainingInfo(text: string): Promise<void>
  saveSettings(settings: import('../lib/settings').ClubSettings): Promise<void>
  /** Suggestions de l'IA (contenu de la séance seulement, aucune donnée d'athlète) */
  improveSession(session: Pick<Session, 'title' | 'objective' | 'focus' | 'duration_min' | 'blocks'>, library?: import('../lib/aiLibrary').LibraryRef[]): Promise<AiAdvice>
  /** Lecture intelligente d'un morceau de plan (noms déjà masqués) */
  readPlan(texte: string): Promise<import('../lib/smartImport').RawSeance[]>
  /** Conversation avec l'assistant (noms déjà masqués), éventuellement à propos d'une séance */
  /** Assistant IA : réponse complète ; onText reçoit le texte au fil de l'eau (affichage progressif) */
  chat(request: ChatRequest, onText?: (text: string) => void): Promise<string>
  /** Relie une inscription (from) au profil créé par l'entraîneur (into) et supprime le doublon */
  mergeAthletes(fromId: string, intoId: string): Promise<void>

  // Entraîneurs associés (même club, mêmes droits)
  listCoaches(): Promise<CoachInvite[]>
  addCoach(email: string): Promise<void>
  removeCoach(email: string): Promise<void>
  /** Lien d'invitation entraîneur à usage unique (le jeton est créé côté app) */
  createCoachInvite(token: string): Promise<void>
  coachInviteInfo(token: string): Promise<{ name: string } | null>
  acceptCoachInvite(token: string): Promise<void>

  // Données (filtrées selon le rôle par la base)
  list<K extends TableName>(table: K): Promise<Row<K>[]>
  save<K extends TableName>(table: K, row: Draft<K>): Promise<Row<K>>
  saveMany<K extends TableName>(table: K, rows: Draft<K>[]): Promise<Row<K>[]>
  remove(table: TableName, id: string): Promise<void>
  removeMany(table: TableName, ids: string[]): Promise<void>

  retentionPreview():Promise<Record<string,number>>
  purgeRetention(expected:Record<string,number>):Promise<Record<string,number>>

  // Notifications sur le téléphone (Web Push, sans contenu : seulement « nouveau message »)
  /** clé publique du serveur, null si les notifications ne sont pas configurées */
  /** Conserve le fichier d'origine d'un import (Word, Excel…) ; renvoie son chemin dans l'espace de stockage du club */
  archiveImport(file: File): Promise<string>
  /** Retélécharge un fichier d'origine conservé */
  downloadImport(path: string): Promise<Blob>
  pushKey(): Promise<string | null>
  /** auth : clé secrète de l'abonnement (prouve que l'appareil appartient bien à ce navigateur) */
  savePush(endpoint: string, auth: string): Promise<void>
  removePush(endpoint: string): Promise<void>
  /** prévient les destinataires d'un message ou d'un retour qu'on vient d'écrire (sans erreur si indisponible) */
  notify(kind: 'message' | 'feedback' | 'test', id?: string): Promise<void>
}

/** Demande à l'assistant : discussion, séance jointe (sans noms), contexte anonyme du groupe */
export interface ChatRequest {
  messages: ChatMessage[]
  session?: Pick<Session, 'title' | 'objective' | 'focus' | 'duration_min' | 'blocks'> | null
  library?: import('../lib/aiLibrary').LibraryRef[]
  groupe?: string
  contexte?: string
}
