import { Download, ExternalLink, Music2, Plus, X } from 'lucide-react'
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
  const {
    data: songs,
    error,
    loading
  } = useResource<Song[]>(`/songs?refresh=${refreshKey}`, token, ministryId)

  async function createSong(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const scoreUrl = String(data.get('scoreUrl') ?? '').trim()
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
      await apiRequest('/songs', {
        method: 'POST',
        token,
        ministryId,
        body: data
      })
      form.reset()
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
            Referência YouTube ou Spotify
            <input
              name="referenceUrl"
              type="url"
              placeholder="https://youtu.be/... ou https://open.spotify.com/..."
              required
            />
          </label>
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
      <div className="song-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Música</th>
              <th>Tom</th>
              <th>BPM</th>
              <th>Duração</th>
              <th>Referência e cifra</th>
            </tr>
          </thead>
          <tbody>
            {songs?.map(song => (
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
