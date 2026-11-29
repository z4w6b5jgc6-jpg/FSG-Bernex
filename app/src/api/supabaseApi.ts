import { blockExternalAI } from '../lib/privacy'
import { detectRecoveryLink, setRecovering } from '../lib/passwordRecovery'
import { createClient } from '@supabase/supabase-js'
import type { ClubInfo, Me, TableName } from '../types'
import type { Api, Draft, Row } from './types'

const ORDER: Partial<Record<TableName, string>> = { attendance:'updated_at',session_adjustments:'updated_at',exercise_logs:'updated_at',availability:'start_date', assignments: 'date', wellness: 'date', records: 'date', test_results: 'date', test_reports: 'date', competitions: 'date', session_notes: 'updated_at' }

const ERRORS: Record<string, string> = {
  'Invalid login credentials': 'Email ou mot de passe incorrect.',
  'User already registered': 'Un compte existe déjà avec cet email. Connecte-toi.',
  'Email not confirmed': 'Confirme d’abord ton adresse via l’email reçu.',
  privacy_not_ready: 'Le coach doit publier l’information sur les données avant l’inscription.',
  health_consent_required: 'Le suivi de santé facultatif nécessite une information publiée et un accord actif.',
  invalid_code: 'Ce code d’invitation n’existe pas.',
  already_member: 'Ce compte est déjà inscrit dans un club.',
  is_coach: 'Ce compte est un compte entraîneur.',
  already_athlete: 'Ce compte est déjà un compte athlète.',
  target_has_account: 'Ce profil est déjà relié à un autre compte.',
  invalid_invite: 'Ce lien d’invitation n’est plus valable (déjà utilisé ou expiré). Demande un nouveau lien.',
  club_coaches_pkey: 'Cet entraîneur est déjà ajouté.',
  'schema cache': `La base doit être mise à jour : ouvre ${window.location.host}/#/base et suis les étapes.`,
  club_coaches_email_check: 'Adresse email invalide.',
  club_creation_closed: 'La création d’un espace entraîneur est fermée. Demande un lien d’invitation entraîneur au responsable du club.',
  push_device_taken: 'Cet appareil reçoit déjà les notifications d’un autre compte. Désactive-les d’abord depuis ce compte.',
  invalid_push_endpoint: 'Ce navigateur utilise un service de notifications non reconnu.',
}

/** Taille d'une page : Supabase renvoie au plus 1000 lignes par requête (réglage « Max rows ») */
const PAGE = 1000

function fail(message: string): never {
  const key = Object.keys(ERRORS).find((k) => message.includes(k))
  throw new Error(key ? ERRORS[key] : message)
}

export function createSupabaseApi(url: string, key: string): Api {
  detectRecoveryLink() // avant que Supabase n'efface l'adresse du lien reçu par email
  const sb = createClient(url, key)

  const check = <T,>(res: { data: T; error: { message: string } | null }): T => {
    if (res.error) fail(res.error.message)
    return res.data
  }

  const assistantRequest=async(path:string,payload:unknown)=>{
    const {data}=await sb.auth.getSession()
    if(!data.session)throw new Error('Reconnecte-toi pour utiliser l’assistant.')
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),90000)
    try{
      const res=await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${data.session.access_token}`},body:JSON.stringify(payload),signal:controller.signal})
      if(!res.headers.get('content-type')?.includes('application/json'))throw new Error('Le service IA ne répond pas sur cette adresse. Réessaie après le prochain déploiement.')
      const out=await res.json();if(!res.ok)throw new Error(out.error??'Assistant indisponible.');return out
    }catch(e){if(e instanceof DOMException&&e.name==='AbortError')throw new Error('L’IA ne répond pas dans le délai prévu. Aucune modification appliquée.');if(e instanceof TypeError)throw new Error('Connexion au service IA impossible. Vérifie le réseau et le déploiement Cloudflare.');throw e}finally{clearTimeout(timeout)}
  }

  return {
    mode: 'supabase',

    async getMe() {
      const { data } = await sb.auth.getSession()
      const email = data.session?.user.email
      if (!email) return null
      const firstName = (data.session?.user.user_metadata?.first_name as string | undefined) ?? ''
      const who = check(await sb.rpc('whoami')) as Omit<Me, 'email'>
      const { data: privacy } = await sb.rpc('my_privacy_policy')
      return { email, first_name: firstName, ...who, settings: { ...who.settings, privacy: privacy ?? undefined } }
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((event) => {
        if (event === 'PASSWORD_RECOVERY') setRecovering(true)
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED' || event === 'PASSWORD_RECOVERY') cb()
      })
      return () => data.subscription.unsubscribe()
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password })
      if (error) fail(error.message)
    },
    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({
        email, password, options: { emailRedirectTo: window.location.href.split('#')[0] },
      })
      if (error) fail(error.message)
      return !!data.session
    },
    async signOut() {
      await sb.auth.signOut()
    },
    async setFirstName(name) {
      const { error } = await sb.auth.updateUser({ data: { first_name: name.trim().slice(0, 40) } })
      if (error) fail(error.message)
    },
    async sessionPreviews() {
      const { data, error } = await sb.rpc('my_session_previews')
      // base sans le script 6 : pas d'aperçu, l'app fonctionne comme avant
      if (error) return []
      return (data ?? []) as import('../types').SessionPreview[]
    },
    async updatePassword(password) {
      const { error } = await sb.auth.updateUser({ password })
      if (!error) return
      if (/should be different|same/i.test(error.message)) throw new Error('Choisis un mot de passe différent de l’ancien.')
      if (/at least|weak|short/i.test(error.message)) throw new Error('Mot de passe trop court ou trop simple : au moins 8 caractères, avec lettres et chiffres.')
      fail(error.message)
    },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.href.split('#')[0] })
      if (error) fail(error.message)
    },

    async createClub(name) {
      check(await sb.rpc('create_club', { p_name: name }))
    },
    async clubByCode(code) {
      return check(await sb.rpc('club_by_code', { p_code: code })) as ClubInfo | null
    },
    async joinClub(code, p) {
      check(await sb.rpc('join_club', {
        p_code: code, p_first_name: p.first_name, p_last_name: p.last_name, p_birth_year: p.birth_year,
        p_group_id: p.group_id, p_events: p.events, p_phone: p.phone,
      }))
    },
    async mergeAthletes(fromId, intoId) {
      check(await sb.rpc('merge_athletes', { p_from: fromId, p_into: intoId }))
    },
    async regenerateInviteCode() {
      return check(await sb.rpc('regenerate_invite_code')) as string
    },
    async research(options) {
      const {data}=await sb.auth.getSession()
      const res=await fetch('/api/research',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${data.session?.access_token??''}`},body:JSON.stringify(options)})
      const out=await res.json();if(!res.ok)throw new Error(out.error??'Recherche indisponible');return out
    },
    async chat(request, onText) {
      const { data } = await sb.auth.getSession()
      if (!data.session) throw new Error('Reconnecte-toi pour utiliser l’assistant.')
      const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 120000)
      try {
        const res = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify({ ...request, stream: true }), signal: controller.signal })
        const type = res.headers.get('content-type') ?? ''
        if (type.includes('application/json')) { const out = await res.json(); if (!res.ok) throw new Error(out.error ?? 'Assistant indisponible.'); onText?.(out.reply); return out.reply as string }
        if (!res.ok || !res.body || !type.includes('text/plain')) throw new Error('Le service IA ne répond pas sur cette adresse. Réessaie après le prochain déploiement.')
        // réponse au fil de l'eau
        const reader = res.body.getReader(), dec = new TextDecoder()
        let text = ''
        for (;;) { const { value, done } = await reader.read(); if (done) break; text += dec.decode(value, { stream: true }); onText?.(text) }
        return text
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') throw new Error('L’IA ne répond pas dans le délai prévu. Réessaie.')
        if (e instanceof TypeError) throw new Error('Connexion au service IA impossible. Vérifie le réseau.')
        throw e
      } finally { clearTimeout(timeout) }
    },
    async readPlan(_texte) { return blockExternalAI() },
    async improveSession(session, library = []) { return assistantRequest('ameliorer',{session,library}) },
    async saveSettings(settings) {
      check(await sb.rpc('set_club_settings', { p_settings: settings }))
    },
    async saveTrainingInfo(text) {
      check(await sb.rpc('set_training_info', { p_text: text }))
    },
    async listCoaches() {
      const rows = check(await sb.from('club_coaches').select('email, user_id').order('created_at')) as { email: string; user_id: string | null }[]
      return rows.map((r) => ({ email: r.email, linked: !!r.user_id }))
    },
    async addCoach(email) {
      check(await sb.from('club_coaches').insert({ email: email.trim().toLowerCase() }))
    },
    async removeCoach(email) {
      check(await sb.from('club_coaches').delete().eq('email', email))
    },
    async createCoachInvite(token) {
      check(await sb.from('coach_invites').insert({ token }))
    },
    async coachInviteInfo(token) {
      return check(await sb.rpc('coach_invite_info', { p_token: token })) as { name: string } | null
    },
    async acceptCoachInvite(token) {
      check(await sb.rpc('accept_coach_invite', { p_token: token }))
    },

    async list<K extends TableName>(table: K) {
      // Lecture page par page : sans cela, au-delà de 1000 lignes, les plus récentes disparaîtraient sans erreur
      const rows: Row<K>[] = []
      for (let from = 0; ; from += PAGE) {
        const query = table === 'assignments' ? sb.rpc('visible_assignments').order('date').order('id')
          : table === 'competitions' ? sb.rpc('visible_competitions').order('date').order('id')
          : sb.from(table).select('*').order(ORDER[table] ?? 'created_at', { ascending: true }).order('id')
        const page = check(await query.range(from, from + PAGE - 1)) as Row<K>[]
        rows.push(...page)
        if (page.length < PAGE) return rows
      }
    },
    async save<K extends TableName>(table: K, row: Draft<K>) {
      const { id, ...rest } = row as Draft<K> & { id?: string }
      const values: Record<string, unknown> = { ...rest }
      if (table === 'sessions' || table === 'tips') values.updated_at = new Date().toISOString()
      const query = id ? sb.from(table).update(values).eq('id', id) : sb.from(table).insert(values)
      return check(await query.select().single()) as Row<K>
    },
    async saveMany<K extends TableName>(table: K, rows: Draft<K>[]) {
      if (rows.length === 0) return []
      return check(await sb.from(table).insert(rows).select()) as Row<K>[]
    },
    async remove(table, id) {
      // Une ligne protégée par les règles de la base n'est pas supprimée, sans erreur : on le signale
      const gone = check(await sb.from(table).delete().eq('id', id).select('id')) as unknown[]
      if (!gone.length) throw new Error('Suppression impossible : cet élément n’existe plus ou ne peut pas être supprimé depuis ce compte.')
    },
    async retentionPreview(){return check(await sb.rpc('retention_preview')) as Record<string,number>},
    async purgeRetention(expected){return check(await sb.rpc('purge_expired_followup',{p_expected:expected})) as Record<string,number>},
    async archiveImport(file) {
      const club = check(await sb.rpc('my_club')) as string | null
      if (!club) throw new Error('Réservé aux entraîneurs.')
      // Nom de stockage sans accents ni espaces ; le nom d'origine reste dans l'historique
      const safe = file.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80)
      const path = `${club}/${new Date().toISOString().slice(0, 10)}-${crypto.randomUUID().slice(0, 8)}-${safe}`
      const { error } = await sb.storage.from('imports').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false })
      if (error) throw new Error(/bucket/i.test(error.message) ? 'Espace de stockage absent : lance le script 5 sur la page /#/base.' : error.message)
      return path
    },
    async downloadImport(path) {
      const { data, error } = await sb.storage.from('imports').download(path)
      if (error || !data) throw new Error('Fichier d’origine introuvable dans l’espace de stockage.')
      return data
    },
    async pushKey() {
      const res = await fetch('/api/push-key').catch(() => null)
      const out = res?.ok ? await res.json().catch(() => null) : null
      return (out?.key as string | undefined) || null
    },
    async savePush(endpoint, auth) {
      check(await sb.rpc('save_push', { p_endpoint: endpoint, p_auth: auth }))
    },
    async removePush(endpoint) {
      check(await sb.from('push_subscriptions').delete().eq('endpoint', endpoint))
    },
    async notify(kind, id) {
      const { data } = await sb.auth.getSession()
      await fetch('/api/notify', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ kind, id }),
      }).catch(() => null)
    },
    async removeMany(table, ids) {
      for (let i = 0; i < ids.length; i += 100) check(await sb.from(table).delete().in('id', ids.slice(i, i + 100)))
    },
  }
}
