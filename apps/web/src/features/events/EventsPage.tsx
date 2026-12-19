import {
  CalendarDays,
  Clock3,
  MapPin,
  Music2,
  Plus,
  UsersRound,
  X
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { apiRequest } from '../../lib/api.js'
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
    skill: { name: string } | null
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
const memberRoleLabel: Record<string, string> = {
  ADMIN: 'Administrador',
  LEADER: 'Líder',
  MUSICIAN: 'Músico',
  VISITOR: 'Visitante',
  READ_ONLY: 'Somente leitura'
}

type SongOption = {
  id: string
  title: string
  key: string | null
  bpm: number | null
}
type MemberOption = {
  id: string
  role: string
  status: 'PENDING' | 'ACTIVE' | 'BLOCKED'
  user: { name: string }
}

function localDateInputValue(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function suggestedEventTitle(dateValue: string) {
  if (!dateValue) return ''
  const date = new Date(`${dateValue}T12:00:00`)
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(
    date
  )
  const capitalizedWeekday =
    weekday[0].toLocaleUpperCase('pt-BR') + weekday.slice(1)
  const formattedDate = new Intl.DateTimeFormat('pt-BR').format(date)
  return `Culto ${capitalizedWeekday} - ${formattedDate}`
}

function localDateTimeToIso(dateValue: string, timeValue: string) {
  const [year, month, day] = dateValue.split('-').map(Number)
  const [hour, minute] = timeValue.split(':').map(Number)
  return new Date(year, month - 1, day, hour, minute).toISOString()
}

export function EventsPage({
  token,
  ministryId,
  canWrite
}: {
  token: string
  ministryId: string
  canWrite: boolean
}) {
  const [refreshKey, setRefreshKey] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [createError, setCreateError] = useState('')
  const [optionsError, setOptionsError] = useState('')
  const [optionsLoading, setOptionsLoading] = useState(false)
  const [songOptions, setSongOptions] = useState<SongOption[]>([])
  const [memberOptions, setMemberOptions] = useState<MemberOption[]>([])
  const [selectedDate, setSelectedDate] = useState(() =>
    localDateInputValue(new Date())
  )
  const [selectedTime, setSelectedTime] = useState('19:00')
  const [eventTitle, setEventTitle] = useState(() =>
    suggestedEventTitle(localDateInputValue(new Date()))
  )
  const [titleEdited, setTitleEdited] = useState(false)
  const [location, setLocation] = useState('')
  const [selectedSongIds, setSelectedSongIds] = useState<string[]>([])
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([])
  const {
    data: events,
    error,
    loading
  } = useResource<EventRecord[]>(
    `/events?refresh=${refreshKey}`,
    token,
    ministryId
  )

  useEffect(() => {
    if (!canWrite || !createOpen) return
    let active = true
    setOptionsLoading(true)
    setOptionsError('')
    Promise.all([
      apiRequest<SongOption[]>('/songs', { token, ministryId }),
      apiRequest<MemberOption[]>('/members', { token, ministryId })
    ])
      .then(([songs, members]) => {
        if (!active) return
        setSongOptions(songs)
        setMemberOptions(
          members.filter(
            member => member.status === 'ACTIVE' && member.role !== 'READ_ONLY'
          )
        )
      })
      .catch(cause => {
        if (active)
          setOptionsError(
            cause instanceof Error
              ? cause.message
              : 'Não foi possível carregar músicas e integrantes.'
          )
      })
      .finally(() => {
        if (active) setOptionsLoading(false)
      })
    return () => {
      active = false
    }
  }, [canWrite, createOpen, token, ministryId])

  useEffect(() => {
    if (!titleEdited) setEventTitle(suggestedEventTitle(selectedDate))
  }, [selectedDate, titleEdited])

  function toggleSelection(
    id: string,
    selected: string[],
    setSelected: (ids: string[]) => void
  ) {
    setSelected(
      selected.includes(id)
        ? selected.filter(value => value !== id)
        : [...selected, id]
    )
  }

  async function createEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setCreateError('')
    try {
      await apiRequest('/events', {
        method: 'POST',
        token,
        ministryId,
        body: {
          title: eventTitle.trim(),
          startsAt: localDateTimeToIso(selectedDate, selectedTime),
          ...(location.trim() ? { location: location.trim() } : {}),
          status: 'PUBLISHED',
          songIds: selectedSongIds,
          memberIds: selectedMemberIds
        }
      })
      setCreateOpen(false)
      setSelectedSongIds([])
      setSelectedMemberIds([])
      setLocation('')
      setTitleEdited(false)
      setRefreshKey(value => value + 1)
    } catch (cause) {
      setCreateError(
        cause instanceof Error
          ? cause.message
          : 'Não foi possível criar o evento.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Programação</p>
          <h1>Agenda de cultos</h1>
          <p className="subtitle">Escalas, roteiro e setlist em um só lugar.</p>
        </div>
        {canWrite && (
          <button
            className="primary-button event-create-button"
            type="button"
            onClick={() => setCreateOpen(true)}
          >
            <Plus size={16} />
            Criar evento
          </button>
        )}
        <span className="date-stamp">
          <CalendarDays size={16} /> Próximos eventos
        </span>
      </div>
      {createOpen && (
        <div
          className="event-dialog-backdrop"
          role="presentation"
          onMouseDown={event => {
            if (event.currentTarget === event.target) setCreateOpen(false)
          }}
        >
          <section
            className="event-create-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-create-title"
          >
            <header className="event-create-header">
              <div>
                <p className="eyebrow">Nova programação</p>
                <h2 id="event-create-title">Criar evento</h2>
              </div>
              <button
                className="icon-button event-close-button"
                type="button"
                aria-label="Fechar"
                onClick={() => setCreateOpen(false)}
              >
                <X size={18} />
              </button>
            </header>
            <form className="event-create-form" onSubmit={createEvent}>
              <div className="event-date-fields">
                <label>
                  Data
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={event => setSelectedDate(event.target.value)}
                    required
                  />
                </label>
                <label>
                  Horário
                  <input
                    type="time"
                    value={selectedTime}
                    onChange={event => setSelectedTime(event.target.value)}
                    required
                  />
                </label>
              </div>
              <label>
                Nome do evento
                <input
                  value={eventTitle}
                  onChange={event => {
                    setEventTitle(event.target.value)
                    setTitleEdited(true)
                  }}
                  maxLength={160}
                  required
                />
              </label>
              <label>
                Local (opcional)
                <input
                  value={location}
                  onChange={event => setLocation(event.target.value)}
                  maxLength={160}
                  placeholder="Templo Central"
                />
              </label>
              {optionsError && (
                <p className="notice error" role="alert">
                  {optionsError}
                </p>
              )}
              <fieldset className="event-choice-fieldset">
                <legend>Setlist</legend>
                {optionsLoading ? (
                  <p className="muted text-sm">Carregando repertório...</p>
                ) : songOptions.length ? (
                  <div className="event-choice-list">
                    {songOptions.map(song => (
                      <label className="event-choice" key={song.id}>
                        <input
                          type="checkbox"
                          checked={selectedSongIds.includes(song.id)}
                          onChange={() =>
                            toggleSelection(
                              song.id,
                              selectedSongIds,
                              setSelectedSongIds
                            )
                          }
                        />
                        <span>
                          <strong>{song.title}</strong>
                          <small>
                            {[song.key, song.bpm ? `${song.bpm} BPM` : '']
                              .filter(Boolean)
                              .join(' · ') || 'Sem detalhes adicionais'}
                          </small>
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="muted text-sm">
                    Cadastre músicas no repertório antes de criar o setlist.
                  </p>
                )}
              </fieldset>
              <fieldset className="event-choice-fieldset">
                <legend>Participantes</legend>
                {optionsLoading ? (
                  <p className="muted text-sm">Carregando integrantes...</p>
                ) : memberOptions.length ? (
                  <div className="event-choice-list">
                    {memberOptions.map(member => (
                      <label className="event-choice" key={member.id}>
                        <input
                          type="checkbox"
                          checked={selectedMemberIds.includes(member.id)}
                          onChange={() =>
                            toggleSelection(
                              member.id,
                              selectedMemberIds,
                              setSelectedMemberIds
                            )
                          }
                        />
                        <span>
                          <strong>{member.user.name}</strong>
                          <small>
                            {memberRoleLabel[member.role] ?? member.role}
                          </small>
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="muted text-sm">
                    Não há integrantes ativos disponíveis nesta equipe.
                  </p>
                )}
              </fieldset>
              {createError && (
                <p className="form-error" role="alert">
                  {createError}
                </p>
              )}
              <footer className="event-create-footer">
                <span className="muted text-xs">
                  {selectedSongIds.length} músicas · {selectedMemberIds.length}{' '}
                  participantes
                </span>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={
                    saving ||
                    optionsLoading ||
                    !songOptions.length ||
                    !memberOptions.length
                  }
                >
                  {saving ? 'Criando...' : 'Criar evento'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
      {loading && <p className="notice">Carregando agenda...</p>}
      {error && <p className="notice error">{error}</p>}
      {!loading && !error && !events?.length && (
        <EmptyState text="Nenhum evento cadastrado nesta equipe." />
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
                          {item.membership.user.name}
                          {item.skill ? ` · ${item.skill.name}` : ''}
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
