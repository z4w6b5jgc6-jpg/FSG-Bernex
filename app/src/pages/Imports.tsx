import { useState } from 'react'
import { Link } from 'react-router-dom'
import { zipSync } from 'fflate'
import { api } from '../api'
import { BackLink } from '../components/BackLink'
import { Empty } from '../components/ui'
import { useData } from '../lib/data'
import { fileKind, importZipEntries, rebuildSource, sourceShape } from '../lib/importArchive'
import { downloadFile } from '../lib/xlsx'
import { errorMessage } from '../lib/utils'
import type { ImportHistory } from '../types'

const when = (r: ImportHistory) => r.created_at
  ? new Date(r.created_at).toLocaleDateString('fr-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''

/** Texte lu à l'import, présenté comme le document : tableaux par onglet (Excel) ou paragraphes (Word) */
function SourcePreview({ text }: { text: string }) {
  const shape = sourceShape(text)
  if (shape.kind === 'json') return <pre className="import-source">{shape.text}</pre>
  if (shape.kind === 'sheets') return (
    <div className="source-preview">
      {shape.sheets.map((sh, i) => (
        <section key={i}>
          {shape.sheets.length > 1 && <h3>{sh.name}</h3>}
          <div className="source-table-wrap">
            <table className="source-table">
              <thead><tr>{sh.rows[0].map((c, j) => <th key={j}>{c}</th>)}</tr></thead>
              <tbody>{sh.rows.slice(1).map((row, k) => <tr key={k}>{row.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  )
  return (
    <div className="source-preview source-doc">
      {shape.lines.map((l, i) => l.heading ? <h3 key={i}>{l.text}</h3> : l.bullet ? <p key={i} className="bullet">• {l.text}</p> : <p key={i}>{l.text}</p>)}
    </div>
  )
}

/** Sources importées : chaque programme importé, à retélécharger en Word ou Excel */
export function Imports() {
  const { import_history } = useData()
  const [busy, setBusy] = useState<string | null>(null), [err, setErr] = useState<string | null>(null), [info, setInfo] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const list = [...import_history].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))

  const download = async (r: ImportHistory) => {
    setBusy(r.id); setErr(null)
    try {
      if (r.file_path) downloadFile(r.filename, await api.downloadImport(r.file_path))
      else { const f = rebuildSource(r); if (!f) throw new Error('Rien à télécharger pour cet import.'); downloadFile(f.name, f.blob) }
    } catch (e) { setErr(errorMessage(e)) } finally { setBusy(null) }
  }
  const all = async () => {
    setBusy('all'); setErr(null); setInfo(null)
    try {
      const { files, missing } = await importZipEntries(list, async (path) => new Uint8Array(await (await api.downloadImport(path)).arrayBuffer()))
      if (!Object.keys(files).length) throw new Error('Rien à télécharger.')
      downloadFile(`Sources-importees_${new Date().toISOString().slice(0, 10)}.zip`, new Blob([zipSync(files) as BlobPart], { type: 'application/zip' }))
      if (missing.length) setInfo(`Fichier(s) d’origine introuvable(s), remplacé(s) par la version reconstituée : ${missing.join(', ')}.`)
    } catch (e) { setErr(errorMessage(e)) } finally { setBusy(null) }
  }

  return (
    <div className="sources-page">
      <BackLink to="/planning" label="Planning" />
      <div className="row between wrap gap">
        <h1>Sources importées</h1>
        {list.length > 0 && <button className="btn primary" disabled={!!busy} onClick={all}>{busy === 'all' ? 'Préparation…' : 'Tout télécharger (.zip)'}</button>}
      </div>
      <p className="small muted">Les programmes que tu as importés, à retélécharger en Word ou Excel. Sur iPad : le fichier s’ouvre en aperçu, touche Partager puis « Enregistrer dans Fichiers ».</p>
      {err && <div className="alert warn">{err}</div>}
      {info && <div className="alert info">{info}</div>}
      {list.length === 0 ? <Empty>Aucun import pour l’instant. <Link to="/seances/import">Importer un programme</Link></Empty> : (
        <div className="source-list">
          {list.map((r) => {
            const rebuilt = r.file_path ? null : rebuildSource(r)
            const kind = r.file_path ? fileKind(r.filename, r.file_type) : rebuilt?.label
            return (
              <article key={r.id} className="card source-card">
                <div className="source-head">
                  <div>
                    <h2>{r.filename.replace(/\.[^.]+$/, '')}</h2>
                    <p className="small muted">{when(r)} · {r.kind === 'lundi' ? 'Temps cibles' : 'Séances'} · {r.imported_count + r.updated_count} séance(s)</p>
                  </div>
                  {kind && <button className="btn primary" disabled={!!busy} onClick={() => download(r)}>{busy === r.id ? '…' : `Télécharger (${kind})`}</button>}
                </div>
                <p className="tiny muted">{r.file_path ? '✓ Fichier d’origine, tel que tu l’as importé.' : 'Fichier d’origine non conservé (import antérieur à la mise à jour) : version reconstituée à partir du contenu lu.'}</p>
                {r.source_text && <button className="link small" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? 'Masquer l’aperçu' : 'Aperçu du contenu'}</button>}
                {open === r.id && <SourcePreview text={r.source_text} />}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
