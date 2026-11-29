import { api, type Draft } from '../api'
import { strToU8, zipSync } from 'fflate'
import type { ImportHistory } from '../types'
import { writeXlsx } from './xlsx'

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

/** Contenu du ZIP « Tout télécharger » : les fichiers d'origine conservés, sinon un fichier reconstitué
 *  (Excel ou Word) à partir du texte lu. Les noms sont préfixés par la date d'import et rendus uniques. */
export async function importZipEntries(
  items: ImportHistory[], original: (path: string) => Promise<Uint8Array>,
): Promise<{ files: Record<string, Uint8Array>; missing: string[] }> {
  const files: Record<string, Uint8Array> = {}, missing: string[] = []
  const unique = (name: string) => {
    let n = name, i = 2
    while (files[n]) n = name.replace(/(\.[^./]+)?$/, (ext) => ` (${i++})${ext}`)
    return n
  }
  for (const r of [...items].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))) {
    const day = (r.created_at ?? '').slice(0, 10) || 'sans-date'
    let kept = false
    if (r.file_path) {
      try { files[unique(`${day}_${clean(r.filename)}`)] = await original(r.file_path); kept = true }
      catch { missing.push(r.filename) }
    }
    // sans fichier d'origine (ou s'il est introuvable) : fichier reconstitué à partir du texte lu
    const rebuilt = kept ? null : rebuildSource(r)
    if (rebuilt) files[unique(`${day}_${rebuilt.name}`)] = new Uint8Array(await rebuilt.blob.arrayBuffer())
  }
  return { files, missing }
}

export { textName as importTextName }

/** Texte lu à l'import, remis en forme : onglets Excel (lignes × colonnes) ou paragraphes Word */
export type SourceShape =
  | { kind: 'sheets'; sheets: { name: string; rows: string[][] }[] }
  | { kind: 'lines'; lines: { text: string; bullet: boolean; heading: boolean }[] }
  | { kind: 'json'; text: string }

const DAY = /^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b|^\d{1,2}[./]\d{1,2}([./]\d{2,4})?\b|^(semaine|cycle|séance|seance|corps de séance|corps de seance|échauffement|echauffement|éducatifs|educatifs|retour au calme)\b/i

export function sourceShape(text: string): SourceShape {
  const t = text.trim()
  if (/^[[{]/.test(t)) { try { return { kind: 'json', text: JSON.stringify(JSON.parse(t), null, 2) } } catch { /* texte ordinaire */ } }
  if (/^## Onglet/m.test(t)) {
    const sheets: { name: string; rows: string[][] }[] = []
    for (const line of t.split('\n')) {
      const m = line.match(/^## Onglet « (.*) »$/)
      if (m) { sheets.push({ name: m[1], rows: [] }); continue }
      if (!sheets.length) sheets.push({ name: 'Feuille 1', rows: [] })
      if (line.trim()) sheets[sheets.length - 1].rows.push(line.split(/ ?\| ?/).map((c) => c.trim()))
    }
    // même nombre de colonnes sur chaque ligne (tableau rectangulaire)
    for (const sh of sheets) { const n = Math.max(0, ...sh.rows.map((r) => r.length)); sh.rows = sh.rows.map((r) => [...r, ...Array(n - r.length).fill('')]) }
    return { kind: 'sheets', sheets: sheets.filter((sh) => sh.rows.length) }
  }
  return {
    kind: 'lines',
    lines: t.split('\n').filter((l) => l.trim()).map((l) => {
      const bullet = l.startsWith('• '), text = bullet ? l.slice(2) : l.trim()
      return { text, bullet, heading: !bullet && text.length <= 80 && DAY.test(text) }
    }),
  }
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(new RegExp('[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11, 12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']', 'g'), '')

/** Document Word (.docx) minimal : titre, puis un paragraphe par ligne (titres de jour en gras, puces conservées) */
export function writeDocx(title: string, lines: { text: string; bullet: boolean; heading: boolean }[]): Uint8Array {
  const para = (text: string, o: { bold?: boolean; size?: number; indent?: boolean; space?: number } = {}) =>
    `<w:p><w:pPr>${o.space ? `<w:spacing w:before="${o.space}" w:after="80"/>` : '<w:spacing w:after="60"/>'}${o.indent ? '<w:ind w:left="360" w:hanging="240"/>' : ''}</w:pPr>`
    + `<w:r><w:rPr>${o.bold ? '<w:b/>' : ''}${o.size ? `<w:sz w:val="${o.size}"/>` : ''}</w:rPr><w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`
  const body = [para(title, { bold: true, size: 32 }),
    ...lines.map((l) => l.heading ? para(l.text, { bold: true, size: 26, space: 240 }) : l.bullet ? para('•\t' + l.text, { indent: true }) : para(l.text))].join('')
  return zipSync({
    '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`),
  })
}

/** Fichier reconstitué à partir du texte lu (imports dont le fichier d'origine n'a pas été conservé) :
 *  Excel avec ses onglets et colonnes, Word avec ses paragraphes, ou JSON mis en forme */
export function rebuildSource(r: Pick<ImportHistory, 'filename' | 'source_text'>): { name: string; label: string; blob: Blob } | null {
  if (!r.source_text?.trim()) return null
  const base = clean(r.filename).replace(/\.[^.]+$/, '') + ' (reconstitué)'
  const shape = sourceShape(r.source_text)
  if (shape.kind === 'sheets') {
    const sheets = shape.sheets.map((sh) => ({
      name: sh.name,
      rows: sh.rows,
      widths: sh.rows[0].map((_, c) => Math.min(60, Math.max(10, ...sh.rows.map((row) => Math.min(60, (row[c] ?? '').length + 2))))),
    }))
    return { name: base + '.xlsx', label: 'Excel', blob: new Blob([writeXlsx(sheets) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) }
  }
  if (shape.kind === 'json') return { name: base + '.json', label: 'JSON', blob: new Blob([shape.text], { type: 'application/json' }) }
  return { name: base + '.docx', label: 'Word', blob: new Blob([writeDocx(r.filename.replace(/\.[^.]+$/, ''), shape.lines) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }) }
}
