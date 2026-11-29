import { useState } from 'react'
import { Link } from 'react-router-dom'
import { zipSync } from 'fflate'
import { api } from '../api'
import { BackLink } from '../components/BackLink'
import { Empty } from '../components/ui'
import { useData } from '../lib/data'
import { fileKind, importTextName, importZipEntries } from '../lib/importArchive'
import { downloadFile } from '../lib/xlsx'
import { errorMessage } from '../lib/utils'
import type { ImportHistory } from '../types'

const when = (r: ImportHistory) => r.created_at
  ? new Date(r.created_at).toLocaleString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''

/** Sources importées : fichiers d'origine (Word, Excel) à retélécharger tels quels, et texte extrait de chaque import */
export function Imports() {
  const { import_history } = useData()
  const [busy, setBusy] = useState<string | null>(null), [err, setErr] = useState<string | null>(null), [info, setInfo] = useState<string | null>(null)
  const list = [...import_history].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
  const kept = list.filter((r) => r.file_path).length

  const original = async (r: ImportHistory) => {
    setBusy(r.id); setErr(null)
    try { downloadFile(r.filename, await api.downloadImport(r.file_path!)) } catch (e) { setErr(errorMessage(e)) } finally { setBusy(null) }
  }
  const text = (r: ImportHistory) => downloadFile(importTextName(r.filename), new Blob([r.source_text], { type: 'text/plain;charset=utf-8' }))
  const all = async () => {
    setBusy('all'); setErr(null); setInfo(null)
    try {
      const { files, missing } = await importZipEntries(list, async (path) => new Uint8Array(await (await api.downloadImport(path)).arrayBuffer()))
      if (!Object.keys(files).length) throw new Error('Aucun fichier ni texte à télécharger.')
      downloadFile(`Sources-importees_${new Date().toISOString().slice(0, 10)}.zip`, new Blob([zipSync(files) as BlobPart], { type: 'application/zip' }))
      if (missing.length) setInfo(`Fichier(s) d’origine introuvable(s), seul le texte est inclus : ${missing.join(', ')}.`)
    } catch (e) { setErr(errorMessage(e)) } finally { setBusy(null) }
  }

  return (
    <div>
      <BackLink to="/planning" label="Planning" />
      <h1>Sources importées</h1>
      <p className="small muted">
        Chaque programme importé (Importer des séances, Temps cibles) : le <b>fichier d’origine</b> Word ou Excel, à retélécharger tel quel,
        et le texte lu par l’app. Les fichiers d’origine sont conservés pour les imports faits depuis cette mise à jour.
      </p>
      <div className="row gap wrap">
        <Link className="btn" to="/seances/import">Importer Excel ou Word</Link>
        <Link className="btn" to="/planning/export">Exporter le planning en Excel</Link>
        {list.length > 0 && <button className="btn primary" disabled={!!busy} onClick={all}>{busy === 'all' ? 'Préparation…' : `Tout télécharger (.zip)`}</button>}
      </div>
      {err && <div className="alert warn">{err}</div>}
      {info && <div className="alert info">{info}</div>}
      {list.length > 0 && <p className="tiny muted">{list.length} import(s), dont {kept} avec le fichier d’origine. Sur iPad : touche Partager puis « Enregistrer dans Fichiers ».</p>}
      {list.length === 0 ? <Empty>Aucun import enregistré pour l’instant. Les prochains imports apparaîtront ici, avec leur fichier d’origine.</Empty> : (
        <div className="rows">
          {list.map((r) => (
            <div key={r.id} className="card">
              <div className="row between wrap gap">
                <span className="row-main"><b>{r.filename}</b>
                  <small>{[when(r), r.kind === 'lundi' ? 'Temps cibles' : 'Séances', `${r.imported_count} nouvelle(s), ${r.updated_count} mise(s) à jour`].filter(Boolean).join(' · ')}</small>
                </span>
                <span className="row gap wrap">
                  {r.file_path
                    ? <button className="btn small primary" disabled={!!busy} onClick={() => original(r)}>{busy === r.id ? '…' : `Fichier ${fileKind(r.filename, r.file_type)}`}</button>
                    : <span className="tiny muted">Fichier d’origine non conservé</span>}
                  {r.source_text && <button className="btn small" onClick={() => text(r)}>Texte (.txt)</button>}
                </span>
              </div>
              {r.source_text && <details><summary className="small">Voir le texte lu</summary><pre className="import-source">{r.source_text}</pre></details>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
