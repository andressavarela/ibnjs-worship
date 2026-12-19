import { useEffect, useState, type FormEvent } from 'react'
import {
  Building2,
  Check,
  Pencil,
  ShieldCheck,
  Trash2,
  UsersRound,
  X
} from 'lucide-react'
import { apiRequest } from '../../lib/api.js'

type Team = {
  id: string
  name: string
  slug: string
  createdAt: string
  memberships: { user: { id: string; name: string; email: string } }[]
  _count: { memberships: number }
}

type TeamMembership = {
  id: string
  role: 'ADMIN' | 'LEADER' | 'MUSICIAN' | 'VISITOR' | 'READ_ONLY'
  status: 'PENDING' | 'ACTIVE' | 'BLOCKED'
  createdAt: string
  user: { id: string; name: string; email: string }
  ministry: { id: string; name: string }
}

const roles = [
  ['ADMIN', 'Administrador'],
  ['LEADER', 'Líder'],
  ['MUSICIAN', 'Músico'],
  ['VISITOR', 'Visitante'],
  ['READ_ONLY', 'Somente leitura']
] as const
const statusLabels = {
  PENDING: 'Pendente',
  ACTIVE: 'Ativo',
  BLOCKED: 'Bloqueado'
}
const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' })

export function AdminPage({ token }: { token: string }) {
  const [tab, setTab] = useState<'teams' | 'users'>('teams')
  const [teams, setTeams] = useState<Team[]>([])
  const [memberships, setMemberships] = useState<TeamMembership[]>([])
  const [selectedRoles, setSelectedRoles] = useState<Record<string, string>>({})
  const [editingTeam, setEditingTeam] = useState('')
  const [teamName, setTeamName] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      apiRequest<Team[]>('/ministries/admin', { token }),
      apiRequest<TeamMembership[]>('/members/admin', { token })
    ])
      .then(([nextTeams, nextMemberships]) => {
        if (!active) return
        setTeams(nextTeams)
        setMemberships(nextMemberships)
        setSelectedRoles(
          Object.fromEntries(nextMemberships.map(item => [item.id, item.role]))
        )
        setError('')
      })
      .catch(cause => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Não foi possível carregar a administração global.'
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token, refreshKey])

  async function renameTeam(event: FormEvent<HTMLFormElement>, teamId: string) {
    event.preventDefault()
    setBusyId(teamId)
    setError('')
    setNotice('')
    try {
      await apiRequest(`/ministries/admin/${teamId}`, {
        method: 'PATCH',
        token,
        body: { name: teamName }
      })
      setEditingTeam('')
      setNotice('Equipe renomeada.')
      setRefreshKey(value => value + 1)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Não foi possível renomear a equipe.'
      )
    } finally {
      setBusyId('')
    }
  }

  async function deleteTeam(team: Team) {
    if (
      !window.confirm(
        `Apagar a equipe “${team.name}” e todos os seus integrantes, cultos e repertório? Esta ação não pode ser desfeita.`
      )
    )
      return
    setBusyId(team.id)
    setError('')
    setNotice('')
    try {
      await apiRequest<void>(`/ministries/admin/${team.id}`, {
        method: 'DELETE',
        token
      })
      setNotice(`Equipe “${team.name}” apagada.`)
      setRefreshKey(value => value + 1)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Não foi possível apagar a equipe.'
      )
    } finally {
      setBusyId('')
    }
  }

  async function updateMembership(
    membership: TeamMembership,
    action: 'APPROVE' | 'BLOCK' | 'REMOVE'
  ) {
    const actionText =
      action === 'REMOVE'
        ? 'remover este usuário desta equipe'
        : action === 'BLOCK'
          ? 'bloquear este usuário nesta equipe'
          : 'ativar o acesso deste usuário'
    if (!window.confirm(`Deseja ${actionText}?`)) return
    setBusyId(membership.id)
    setError('')
    setNotice('')
    try {
      if (action === 'REMOVE') {
        await apiRequest<void>(`/members/admin/${membership.id}`, {
          method: 'DELETE',
          token
        })
      } else {
        await apiRequest(`/members/admin/${membership.id}/access`, {
          method: 'PATCH',
          token,
          body: {
            action,
            ...(action === 'APPROVE'
              ? { role: selectedRoles[membership.id] ?? 'MUSICIAN' }
              : {})
          }
        })
      }
      setNotice('Acesso atualizado.')
      setRefreshKey(value => value + 1)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Não foi possível atualizar o acesso.'
      )
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Acesso global</p>
          <h1>Administração</h1>
          <p className="subtitle">
            Equipes, administradores e acessos de usuários.
          </p>
        </div>
        <span className="count-stamp">
          <ShieldCheck size={15} /> Administradora global
        </span>
      </div>
      <div
        className="admin-tabs"
        role="tablist"
        aria-label="Seções de administração"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'teams'}
          onClick={() => setTab('teams')}
        >
          <Building2 size={16} />
          Equipes <span>{teams.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'users'}
          onClick={() => setTab('users')}
        >
          <UsersRound size={16} />
          Usuários <span>{memberships.length}</span>
        </button>
      </div>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {loading ? (
        <p className="notice">Carregando dados globais...</p>
      ) : tab === 'teams' ? (
        <div className="admin-list">
          {teams.map(team => (
            <article className="admin-card" key={team.id}>
              <div className="admin-card-heading">
                <div className="admin-icon">
                  <Building2 size={18} />
                </div>
                <div className="admin-card-title">
                  <strong>{team.name}</strong>
                  <small>{team.slug}</small>
                </div>
                <span className="count-stamp">
                  {team._count.memberships} usuários
                </span>
              </div>
              <div className="admin-card-meta">
                <span>
                  Criada em {dateFormatter.format(new Date(team.createdAt))}
                </span>
              </div>
              <div className="admin-current-admins">
                <strong>Administradores atuais</strong>
                <span>
                  {team.memberships.length
                    ? team.memberships
                        .map(item => `${item.user.name} (${item.user.email})`)
                        .join(', ')
                    : 'Nenhum administrador ativo'}
                </span>
              </div>
              {editingTeam === team.id ? (
                <form
                  className="admin-rename-form"
                  onSubmit={event => void renameTeam(event, team.id)}
                >
                  <label>
                    Nome da equipe
                    <input
                      autoFocus
                      minLength={2}
                      maxLength={100}
                      value={teamName}
                      onChange={event => setTeamName(event.target.value)}
                      required
                    />
                  </label>
                  <button
                    className="small-action approve-action"
                    type="submit"
                    disabled={busyId === team.id}
                  >
                    <Check size={14} />
                    Salvar
                  </button>
                  <button
                    className="small-action"
                    type="button"
                    onClick={() => setEditingTeam('')}
                  >
                    <X size={14} />
                    Cancelar
                  </button>
                </form>
              ) : (
                <div className="admin-actions">
                  <button
                    className="small-action"
                    type="button"
                    onClick={() => {
                      setEditingTeam(team.id)
                      setTeamName(team.name)
                    }}
                  >
                    <Pencil size={14} />
                    Renomear
                  </button>
                  <button
                    className="small-action remove-action"
                    type="button"
                    disabled={busyId === team.id}
                    onClick={() => void deleteTeam(team)}
                  >
                    <Trash2 size={14} />
                    Apagar equipe
                  </button>
                </div>
              )}
            </article>
          ))}
          {!teams.length && (
            <div className="empty-state">
              <Building2 size={22} />
              <p>Nenhuma equipe cadastrada.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="admin-list">
          {memberships.map(membership => (
            <article className="admin-user-row" key={membership.id}>
              <div className="member-initials" aria-hidden="true">
                {membership.user.name
                  .split(' ')
                  .slice(0, 2)
                  .map(part => part[0])
                  .join('')
                  .toUpperCase()}
              </div>
              <div className="admin-card-title">
                <strong>{membership.user.name}</strong>
                <small>{membership.user.email}</small>
                <small>
                  {membership.ministry.name} · desde{' '}
                  {dateFormatter.format(new Date(membership.createdAt))}
                </small>
              </div>
              <span
                className={`tag member-status status-${membership.status.toLowerCase()}`}
              >
                {statusLabels[membership.status]}
              </span>
              <select
                aria-label={`Papel de ${membership.user.name} na equipe ${membership.ministry.name}`}
                value={selectedRoles[membership.id] ?? membership.role}
                onChange={event =>
                  setSelectedRoles(current => ({
                    ...current,
                    [membership.id]: event.target.value
                  }))
                }
              >
                {roles.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <div className="admin-actions">
                {membership.status !== 'ACTIVE' && (
                  <button
                    className="small-action approve-action"
                    type="button"
                    disabled={busyId === membership.id}
                    onClick={() => void updateMembership(membership, 'APPROVE')}
                  >
                    <Check size={14} />
                    Ativar
                  </button>
                )}
                {membership.status === 'ACTIVE' && (
                  <button
                    className="small-action block-action"
                    type="button"
                    disabled={busyId === membership.id}
                    onClick={() => void updateMembership(membership, 'BLOCK')}
                  >
                    <X size={14} />
                    Bloquear
                  </button>
                )}
                <button
                  className="small-action remove-action"
                  type="button"
                  disabled={busyId === membership.id}
                  onClick={() => void updateMembership(membership, 'REMOVE')}
                >
                  <Trash2 size={14} />
                  Remover
                </button>
              </div>
            </article>
          ))}
          {!memberships.length && (
            <div className="empty-state">
              <UsersRound size={22} />
              <p>Nenhum usuário associado a equipes.</p>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
