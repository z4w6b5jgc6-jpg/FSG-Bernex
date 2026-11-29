import { useEffect, useState } from 'react'
import { api } from '../api'
import { useData } from './data'
import type { SessionPreview } from '../types'

/** Titres, types et durées des séances de l'athlète, connus avant l'ouverture du contenu */
export function useSessionPreviews(): Map<string, SessionPreview> {
  const { me, assignments } = useData()
  const [map, setMap] = useState<Map<string, SessionPreview>>(new Map())
  const key = me?.role === 'athlete' ? assignments.map((a) => a.id).join(',') : ''
  useEffect(() => {
    if (!key) return
    let live = true
    api.sessionPreviews().then((rows) => { if (live) setMap(new Map(rows.map((r) => [r.assignment_id, r]))) }).catch(() => {})
    return () => { live = false }
  }, [key])
  return map
}
