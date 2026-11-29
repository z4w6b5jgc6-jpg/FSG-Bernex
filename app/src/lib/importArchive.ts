import { api, type Draft } from '../api'
import type { ImportHistory } from '../types'

/** Enregistre un import dans l'historique et conserve le fichier d'origine (Word, Excel…) quand il y en a un.
 *  Ne bloque jamais l'import : si le fichier ne peut pas être conservé, l'historique garde au moins le texte extrait. */
export async function recordImport(
  save: (table: 'import_history', row: Draft<'import_history'>) => Promise<ImportHistory>,
  entry: { file: File | null; filename: string; sourceText: string; imported: number; updated: number; kind: 'seances' | 'lundi' },
): Promise<{ archived: boolean }> {
  let path: string | null = null
  if (entry.file) path = await api.archiveImport(entry.file).catch(() => null)
  const base = { filename: entry.filename, source_text: entry.sourceText.slice(0, 250000), imported_count: entry.imported, updated_count: entry.updated }
  try {
    await save('import_history', { ...base, file_path: path, file_type: entry.file?.type ?? '', file_size: entry.file?.size ?? null, kind: entry.kind })
  } catch {
    // base pas encore mise à jour (script 5) : on garde au moins le texte extrait
    await save('import_history', base)
  }
  return { archived: !!path }
}

/** Type de fichier lisible (pour l'affichage et le nom du fichier téléchargé) */
export function fileKind(name: string, type = ''): string {
  if (/\.docx?$/i.test(name) || /word/.test(type)) return 'Word'
  if (/\.xlsx?$/i.test(name) || /sheet|excel/.test(type)) return 'Excel'
  if (/\.json$/i.test(name)) return 'JSON'
  if (/\.txt$/i.test(name)) return 'Texte'
  return 'Fichier'
}

/** Nom de fichier sans caractères refusés par Windows / iPad */
const clean = (name: string) => name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'import'
const textName = (filename: string) => clean(filename).replace(/\.[^.]+$/, '') + '.txt'

/** Contenu du ZIP « Tout télécharger » : les fichiers d'origine conservés, et le texte extrait de chaque import
 *  (dossier « textes-extraits »). Les noms sont préfixés par la date d'import et rendus uniques. */
export async function importZipEntries(
  items: ImportHistory[], original: (path: string) => Promise<Uint8Array>,
): Promise<{ files: Record<string, Uint8Array>; missing: string[] }> {
  const files: Record<string, Uint8Array> = {}, missing: string[] = []
  const unique = (name: string) => {
    let n = name, i = 2
    while (files[n]) n = name.replace(/(\.[^./]+)?$/, (ext) => ` (${i++})${ext}`)
    return n
  }
  const enc = new TextEncoder()
  for (const r of [...items].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))) {
    const day = (r.created_at ?? '').slice(0, 10) || 'sans-date'
    if (r.file_path) {
      try { files[unique(`${day}_${clean(r.filename)}`)] = await original(r.file_path) }
      catch { missing.push(r.filename) }
    }
    if (r.source_text) files[unique(`textes-extraits/${day}_${textName(r.filename)}`)] = enc.encode(r.source_text)
  }
  return { files, missing }
}

export { textName as importTextName }
