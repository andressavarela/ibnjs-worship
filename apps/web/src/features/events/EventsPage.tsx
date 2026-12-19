import { CalendarDays, Clock3, MapPin, Music2 } from 'lucide-react'
import { useResource } from '../../lib/use-resource.js'

type EventRecord = {
  id: string
  title: string
  startsAt: string
  location: string | null
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED'
  assignments: {
    id: string
    status: 'CONFIRMED' | 'PENDING' | 'DECLINED'
    skill: { name: string }
    membership: { user: { name: string } }
  }[]
  setlist: {
    id: string
    song: { title: string; key: string | null; bpm: number | null }
  }[]
  schedule: { id: string; title: string; startsAt: string | null }[]
}

const statusLabel = {
  DRAFT: 'Rascunho',
  PUBLISHED: 'Publicado',
  CANCELLED: 'Cancelado'
}

export function EventsPage({
  token,
  ministryId
}: {
  token: string
  ministryId: string
}) {
  const {
    data: events,
    error,
    loading
  } = useResource<EventRecord[]>('/events', token, ministryId)

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Programação</p>
          <h1>Agenda de cultos</h1>
          <p className="subtitle">Escalas, roteiro e setlist em um só lugar.</p>
        </div>
        <span className="date-stamp">
          <CalendarDays size={16} /> Próximos eventos
        </span>
      </div>
      {loading && <p className="notice">Carregando agenda...</p>}
      {error && <p className="notice error">{error}</p>}
      {!loading && !error && !events?.length && (
        <EmptyState text="Nenhum evento cadastrado neste ministério." />
      )}
      <div className="event-list">
        {events?.map(event => {
          const date = new Date(event.startsAt)
          const confirmed = event.assignments.filter(
            item => item.status === 'CONFIRMED'
          ).length
          return (
            <article className="event-row" key={event.id}>
              <div className="event-date">
                <strong>
                  {new Intl.DateTimeFormat('pt-BR', { day: '2-digit' }).format(
                    date
                  )}
                </strong>
                <span>
                  {new Intl.DateTimeFormat('pt-BR', { month: 'short' })
                    .format(date)
                    .replace('.', '')}
                </span>
              </div>
              <div className="event-main">
                <div className="event-title-line">
                  <h2>{event.title}</h2>
                  <span className={`tag status-${event.status.toLowerCase()}`}>
                    {statusLabel[event.status]}
                  </span>
                </div>
                <div className="event-meta">
                  <span>
                    <Clock3 size={14} />
                    {new Intl.DateTimeFormat('pt-BR', {
                      weekday: 'long',
                      hour: '2-digit',
                      minute: '2-digit'
                    }).format(date)}
                  </span>
                  {event.location && (
                    <span>
                      <MapPin size={14} />
                      {event.location}
                    </span>
                  )}
                </div>
                <div className="event-summary">
                  <span>
                    {confirmed}/{event.assignments.length} confirmações
                  </span>
                  <span>
                    <Music2 size={14} />
                    {event.setlist.length} músicas
                  </span>
                </div>
                {!!event.assignments.length && (
                  <div className="event-detail">
                    <strong>Equipe</strong>
                    <div className="detail-items">
                      {event.assignments.map(item => (
                        <span key={item.id}>
                          {item.membership.user.name} · {item.skill.name}
                          <i
                            className={`assignment-${item.status.toLowerCase()}`}
                          >
                            {item.status === 'CONFIRMED'
                              ? 'Confirmado'
                              : item.status === 'PENDING'
                                ? 'Pendente'
                                : 'Recusado'}
                          </i>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {!!event.schedule.length && (
                  <div className="event-detail">
                    <strong>Roteiro</strong>
                    <div className="detail-items">
                      {event.schedule.map(item => (
                        <span key={item.id}>
                          {item.startsAt
                            ? `${new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(item.startsAt))} · `
                            : ''}
                          {item.title}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {!!event.setlist.length && (
                  <div className="event-detail">
                    <strong>Setlist</strong>
                    <div className="setlist-preview">
                      {event.setlist.map((item, index) => (
                        <span key={item.id}>
                          {index + 1}. {item.song.title}
                          {item.song.key ? ` · ${item.song.key}` : ''}
                          {item.song.bpm ? ` · ${item.song.bpm} BPM` : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="empty-state">
      <CalendarDays size={22} />
      <p>{text}</p>
    </div>
  )
}
