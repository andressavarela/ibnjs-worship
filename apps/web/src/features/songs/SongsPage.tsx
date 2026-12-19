import {
  ArrowDownAZ,
  ArrowUpAZ,
  Download,
  ExternalLink,
  FileDown,
  FileUp,
  Music2,
  Plus,
  Search,
  X
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { apiRequest, downloadFile } from '../../lib/api.js'
import { useResource } from '../../lib/use-resource.js'

type Song = {
  id: string
  title: string
  artist: string | null
  key: string | null
  bpm: number | null
  durationSeconds: number | null
  tags: string[]
  links: { id: string; type: string; url: string; label: string | null }[]
  scoreFile: { id: string; fileName: string; contentType: string } | null
}
type SongLibraryItem = {
  title: string
  artist?: string
  key?: string
  bpm?: number
  durationSeconds?: number
  tags: string[]
  links: {
    type: 'CHORDS' | 'LYRICS' | 'VIDEO' | 'AUDIO' | 'OTHER'
    url: string
    label?: string
  }[]
  scoreFile?: { fileName: string; contentType: string; dataBase64: string }
}
type SongLibrary = {
  format: 'ibnjs-worship-song-library'
  version: 1
  exportedAt?: string
  songs: SongLibraryItem[]
}
type AdditionalLink = {
  type: 'CHORDS' | 'LYRICS' | 'VIDEO' | 'AUDIO' | 'OTHER'
  label: string
  url: string
}
const songLinkTypes: AdditionalLink['type'][] = [
  'CHORDS',
  'LYRICS',
  'VIDEO',
  'AUDIO',
  'OTHER'
]
const songLinkLabels: Record<AdditionalLink['type'], string> = {
  CHORDS: 'Cifra',
  LYRICS: 'Letra',
  VIDEO: 'Vídeo',
  AUDIO: 'Áudio',
  OTHER: 'Outro'
}

export function SongsPage({
  token,
  ministryId,
  canWrite
}: {
  token: string
  ministryId: string
  canWrite: boolean
}) {
  const [refreshKey, setRefreshKey] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [downloadError, setDownloadError] = useState('')
  const [query, setQuery] = useState('')
  const [sortAscending, setSortAscending] = useState(true)
  const [importExportError, setImportExportError] = useState('')
  const [importExportNotice, setImportExportNotice] = useState('')
  const [transferring, setTransferring] = useState(false)
  const [additionalLinks, setAdditionalLinks] = useState<AdditionalLink[]>([])
  const {
    data: songs,
    error,
    loading
  } = useResource<Song[]>(`/songs?refresh=${refreshKey}`, token, ministryId)

  const visibleSongs = (songs ?? [])
    .filter(song =>
      `${song.title} ${song.artist ?? ''}`
        .toLocaleLowerCase('pt-BR')
        .includes(query.trim().toLocaleLowerCase('pt-BR'))
    )
    .sort((left, right) => {
      const byTitle = left.title.localeCompare(right.title, 'pt-BR', {
        sensitivity: 'base',
        numeric: true
      })
      return sortAscending ? byTitle : -byTitle
    })

  async function createSong(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const scoreUrl = String(data.get('scoreUrl') ?? '').trim()
    const youtubeUrl = String(data.get('youtubeUrl') ?? '').trim()
    const spotifyUrl = String(data.get('spotifyUrl') ?? '').trim()
    const file = data.get('scoreFile')
    if (scoreUrl && file instanceof File && file.size > 0) {
      setFormError(
        'Informe o link ou envie um arquivo de cifra/partitura, não ambos.'
      )
      return
    }
    if (file instanceof File && file.size > 3 * 1024 * 1024) {
      setFormError('O arquivo deve ter no máximo 3 MB.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      for (const field of ['scoreUrl', 'youtubeUrl', 'spotifyUrl']) {
        if (!String(data.get(field) ?? '').trim()) data.delete(field)
      }
      data.set(
        'links',
        JSON.stringify(
          additionalLinks
            .filter(link => link.url.trim())
            .map(link => ({
              type: link.type,
              label: link.label.trim() || songLinkLabels[link.type],
              url: link.url.trim()
            }))
        )
      )
      await apiRequest('/songs', {
        method: 'POST',
        token,
        ministryId,
        body: data
      })
      form.reset()
      setAdditionalLinks([])
      setFormOpen(false)
      setRefreshKey(value => value + 1)
    } catch (cause) {
      setFormError(
        cause instanceof Error
          ? cause.message
          : 'Não foi possível adicionar a música.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function saveScoreFile(song: Song) {
    setDownloadError('')
    try {
      await downloadFile(`/songs/${song.id}/score-file`, {
        token,
        ministryId,
        fileName: song.scoreFile?.fileName ?? 'partitura'
      })
    } catch (cause) {
      setDownloadError(
        cause instanceof Error
          ? cause.message
          : 'Não foi possível baixar o arquivo.'
      )
    }
  }

  async function exportLibrary() {
    if (!songs) return
    setTransferring(true)
    setImportExportError('')
    setImportExportNotice('')
    try {
      const exportSongs: SongLibraryItem[] = []
      for (const song of songs) {
        if (song.scoreFile) {
          exportSongs.push(
            await apiRequest<SongLibraryItem>(`/songs/export/${song.id}`, {
              token,
              ministryId
            })
          )
        } else {
          exportSongs.push({
            title: song.title,
            ...(song.artist ? { artist: song.artist } : {}),
            ...(song.key ? { key: song.key } : {}),
            ...(song.bpm ? { bpm: song.bpm } : {}),
            ...(song.durationSeconds
              ? { durationSeconds: song.durationSeconds }
              : {}),
            tags: song.tags,
            links: song.links.map(({ type, url, label }) => ({
              type: type as SongLibraryItem['links'][number]['type'],
              url,
              ...(label ? { label } : {})
            }))
          })
        }
      }
      const library: SongLibrary = {
        format: 'ibnjs-worship-song-library',
        version: 1,
        exportedAt: new Date().toISOString(),
        songs: exportSongs
      }
      const blobUrl = URL.createObjectURL(
        new Blob([JSON.stringify(library, null, 2)], {
          type: 'application/json'
        })
      )
      const anchor = document.createElement('a')
      anchor.href = blobUrl
      anchor.download = `ibnjs-worship-repertorio-${new Date().toISOString().slice(0, 10)}.json`
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
      setImportExportNotice(`${exportSongs.length} música(s) exportada(s).`)
    } catch (cause) {
      setImportExportError(
        cause instanceof Error
          ? cause.message
          : 'Não foi possível exportar o repertório.'
      )
    } finally {
      setTransferring(false)
    }
  }

  async function importLibrary(event: FormEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setTransferring(true)
    setImportExportError('')
    setImportExportNotice('')
    let imported = 0
    try {
      const library = JSON.parse(await file.text()) as SongLibrary
      if (
        library.format !== 'ibnjs-worship-song-library' ||
        library.version !== 1 ||
        !Array.isArray(library.songs)
      ) {
        throw new Error(
          'Arquivo inválido. Selecione um JSON exportado pelo IBNJS Worship.'
        )
      }
      for (const song of library.songs) {
        await apiRequest('/songs/import', {
          method: 'POST',
          token,
          ministryId,
          body: {
            format: library.format,
            version: library.version,
            songs: [song]
          }
        })
        imported += 1
      }
      setRefreshKey(value => value + 1)
      setImportExportNotice(`${imported} música(s) importada(s).`)
    } catch (cause) {
      setImportExportError(
        `${cause instanceof Error ? cause.message : 'Não foi possível importar o repertório.'}${imported ? ` ${imported} música(s) já foram importadas.` : ''}`
      )
    } finally {
      setTransferring(false)
    }
  }

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Biblioteca musical</p>
          <h1>Repertório</h1>
          <p className="subtitle">
            Tons, andamento, duração e referências da equipe.
          </p>
        </div>
        {canWrite && (
          <button
            className="primary-button add-song-button"
            type="button"
            onClick={() => setFormOpen(value => !value)}
          >
            {formOpen ? <X size={16} /> : <Plus size={16} />}
            {formOpen ? 'Fechar' : 'Adicionar música'}
          </button>
        )}
        <span className="count-stamp">{songs?.length ?? 0} músicas</span>
      </div>
      <div className="song-toolbar">
        <label className="song-search">
          <Search size={16} aria-hidden="true" />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Pesquisar por música ou artista"
            aria-label="Pesquisar por música ou artista"
          />
        </label>
        <button
          className="small-action"
          type="button"
          title={sortAscending ? 'Ordenar de Z a A' : 'Ordenar de A a Z'}
          onClick={() => setSortAscending(value => !value)}
        >
          {sortAscending ? <ArrowDownAZ size={15} /> : <ArrowUpAZ size={15} />}
          {sortAscending ? 'A–Z' : 'Z–A'}
        </button>
        <button
          className="small-action"
          type="button"
          disabled={transferring || !songs?.length}
          onClick={() => void exportLibrary()}
        >
          <FileDown size={15} />
          {transferring ? 'Processando...' : 'Exportar JSON'}
        </button>
        {canWrite && (
          <label className="small-action file-import-action">
            <FileUp size={15} />
            Importar JSON
            <input
              type="file"
              accept=".json,application/json"
              onChange={importLibrary}
              disabled={transferring}
            />
          </label>
        )}
      </div>
      {importExportError && (
        <p className="notice error" role="alert">
          {importExportError}
        </p>
      )}
      {importExportNotice && (
        <p className="notice" role="status">
          {importExportNotice}
        </p>
      )}
      {formOpen && (
        <form className="song-create-form" onSubmit={createSong}>
          <label>
            Nome da música
            <input name="title" maxLength={160} required />
          </label>
          <label>
            Artista (opcional)
            <input name="artist" maxLength={120} />
          </label>
          <label>
            YouTube (opcional)
            <input
              name="youtubeUrl"
              type="url"
              placeholder="https://youtu.be/..."
            />
          </label>
          <label>
            Spotify (opcional)
            <input
              name="spotifyUrl"
              type="url"
              placeholder="https://open.spotify.com/..."
            />
          </label>
          {!!additionalLinks.length && (
            <div className="additional-links">
              <strong>Outros links</strong>
              {additionalLinks.map((link, index) => (
                <div className="additional-link-row" key={index}>
                  <select
                    aria-label={`Tipo do link adicional ${index + 1}`}
                    value={link.type}
                    onChange={event =>
                      setAdditionalLinks(current =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? {
                                ...item,
                                type: event.target
                                  .value as AdditionalLink['type']
                              }
                            : item
                        )
                      )
                    }
                  >
                    {songLinkTypes.map(type => (
                      <option value={type} key={type}>
                        {songLinkLabels[type]}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label={`Nome do link adicional ${index + 1}`}
                    value={link.label}
                    onChange={event =>
                      setAdditionalLinks(current =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, label: event.target.value }
                            : item
                        )
                      )
                    }
                    placeholder="Rótulo (opcional)"
                  />
                  <input
                    aria-label={`URL do link adicional ${index + 1}`}
                    type="url"
                    value={link.url}
                    onChange={event =>
                      setAdditionalLinks(current =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, url: event.target.value }
                            : item
                        )
                      )
                    }
                    placeholder="https://..."
                  />
                  <button
                    className="small-action remove-action"
                    type="button"
                    aria-label="Remover link"
                    onClick={() =>
                      setAdditionalLinks(current =>
                        current.filter((_, itemIndex) => itemIndex !== index)
                      )
                    }
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <button
            className="small-action add-reference-button"
            type="button"
            onClick={() =>
              setAdditionalLinks(current => [
                ...current,
                { type: 'OTHER', label: '', url: '' }
              ])
            }
          >
            <Plus size={14} />
            Adicionar outro link
          </button>
          <label>
            Link da cifra/partitura (opcional)
            <input name="scoreUrl" type="url" placeholder="https://..." />
          </label>
          <label>
            Ou envie cifra/partitura em PDF, DOC ou DOCX
            <input
              name="scoreFile"
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            />
            <small>
              Máximo 3 MB. O arquivo fica armazenado no banco da equipe.
            </small>
          </label>
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <button className="primary-button" type="submit" disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar música'}
          </button>
        </form>
      )}
      {loading && <p className="notice">Carregando repertório...</p>}
      {error && <p className="notice error">{error}</p>}
      {downloadError && (
        <p className="notice error" role="alert">
          {downloadError}
        </p>
      )}
      {!loading && !error && !songs?.length && (
        <div className="empty-state">
          <Music2 size={22} />
          <p>Nenhuma música cadastrada nesta equipe.</p>
        </div>
      )}
      {!loading && !error && !!songs?.length && !visibleSongs.length && (
        <div className="empty-state">
          <Search size={22} />
          <p>Nenhuma música ou artista corresponde à pesquisa.</p>
        </div>
      )}
      <div className="song-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Música</th>
              <th>Tom</th>
              <th>BPM</th>
              <th>Duração</th>
              <th>Referências e cifra</th>
            </tr>
          </thead>
          <tbody>
            {visibleSongs.map(song => (
              <tr key={song.id}>
                <td>
                  <strong>{song.title}</strong>
                  <small>{song.artist ?? 'Artista não informado'}</small>
                  <div className="tag-list">
                    {song.tags.map(tag => (
                      <span className="tag" key={tag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </td>
                <td>{song.key ?? '—'}</td>
                <td>{song.bpm ?? '—'}</td>
                <td>
                  {song.durationSeconds
                    ? `${Math.floor(song.durationSeconds / 60)}:${String(song.durationSeconds % 60).padStart(2, '0')}`
                    : '—'}
                </td>
                <td>
                  <div className="link-list">
                    {song.links.map(link => (
                      <a
                        key={link.id}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink size={13} />
                        {link.label ?? link.type}
                      </a>
                    ))}
                    {song.scoreFile && (
                      <button
                        className="file-download"
                        type="button"
                        onClick={() => void saveScoreFile(song)}
                      >
                        <Download size={13} />
                        {song.scoreFile.fileName}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
