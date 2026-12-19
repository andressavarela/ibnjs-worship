import { ExternalLink, Music2 } from 'lucide-react'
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
}

export function SongsPage({
  token,
  ministryId
}: {
  token: string
  ministryId: string
}) {
  const {
    data: songs,
    error,
    loading
  } = useResource<Song[]>('/songs', token, ministryId)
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
        <span className="count-stamp">{songs?.length ?? 0} músicas</span>
      </div>
      {loading && <p className="notice">Carregando repertório...</p>}
      {error && <p className="notice error">{error}</p>}
      {!loading && !error && !songs?.length && (
        <div className="empty-state">
          <Music2 size={22} />
          <p>Nenhuma música cadastrada neste ministério.</p>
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
              <th>Referências</th>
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
