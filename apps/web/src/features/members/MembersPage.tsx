import { Ban, Check, Trash2, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { apiRequest } from '../../lib/api.js'
import { useResource } from '../../lib/use-resource.js'

type Member = {
  id: string
  role: 'ADMIN' | 'LEADER' | 'MUSICIAN' | 'VISITOR' | 'READ_ONLY'
  status: 'PENDING' | 'ACTIVE' | 'BLOCKED'
  user: { id: string; name: string; email: string }
  skills: { skill: { id: string; name: string } }[]
}

const roleLabel = {
  ADMIN: 'Administrador',
  LEADER: 'Líder',
  MUSICIAN: 'Músico',
  VISITOR: 'Visitante',
  READ_ONLY: 'Somente leitura'
}

const statusLabel = {
  PENDING: 'Pendente',
  ACTIVE: 'Ativo',
  BLOCKED: 'Bloqueado'
}

export function MembersPage({
  token,
  ministryId,
  canManage
}: {
  token: string
  ministryId: string
  canManage: boolean
}) {
  const [refreshKey, setRefreshKey] = useState(0)
  const [busyMember, setBusyMember] = useState('')
  const [actionError, setActionError] = useState('')
  const {
    data: members,
    error,
    loading
  } = useResource<Member[]>(`/members?refresh=${refreshKey}`, token, ministryId)

  async function changeAccess(
    memberId: string,
    action: 'APPROVE' | 'BLOCK' | 'REMOVE'
  ) {
    if (
      action === 'REMOVE' &&
      !window.confirm('Remover este integrante da equipe?')
    )
      return
    setBusyMember(memberId)
    setActionError('')
    try {
      if (action === 'REMOVE') {
        await apiRequest<void>(`/members/${memberId}`, {
          method: 'DELETE',
          token,
          ministryId
        })
      } else {
        await apiRequest(`/members/${memberId}/access`, {
          method: 'PATCH',
          token,
          ministryId,
          body: {
            action,
            ...(action === 'APPROVE' ? { role: 'MUSICIAN' } : {})
          }
        })
      }
      setRefreshKey(value => value + 1)
    } catch (cause) {
      setActionError(
        cause instanceof Error
          ? cause.message
          : 'Não foi possível atualizar o acesso.'
      )
    } finally {
      setBusyMember('')
    }
  }

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Equipe e permissões</p>
          <h1>Membros</h1>
          <p className="subtitle">
            Pessoas, funções técnicas e papel nesta equipe.
          </p>
        </div>
        <span className="count-stamp">{members?.length ?? 0} integrantes</span>
      </div>
      {loading && <p className="notice">Carregando membros...</p>}
      {error && <p className="notice error">{error}</p>}
      {actionError && (
        <p className="notice error" role="alert">
          {actionError}
        </p>
      )}
      {canManage &&
        !!members?.filter(member => member.status === 'PENDING').length && (
          <p className="notice">
            {members.filter(member => member.status === 'PENDING').length}{' '}
            solicitação(ões) aguardando aprovação.
          </p>
        )}
      {!loading && !error && !members?.length && (
        <div className="empty-state">
          <UsersRound size={22} />
          <p>Nenhum membro cadastrado nesta equipe.</p>
        </div>
      )}
      <div className="member-list">
        {members?.map(member => (
          <article className="member-row" key={member.id}>
            <div className="member-initials" aria-hidden="true">
              {member.user.name
                .split(' ')
                .slice(0, 2)
                .map(part => part[0])
                .join('')
                .toUpperCase()}
            </div>
            <div className="member-info">
              <strong>{member.user.name}</strong>
              <span>{member.user.email}</span>
            </div>
            <div className="tag-list">
              {member.skills.map(({ skill }) => (
                <span className="tag" key={skill.id}>
                  {skill.name}
                </span>
              ))}
            </div>
            <span className={`role-pill role-${member.role.toLowerCase()}`}>
              {roleLabel[member.role]}
            </span>
            <span
              className={`tag member-status status-${member.status.toLowerCase()}`}
            >
              {statusLabel[member.status]}
            </span>
            {canManage && (
              <div className="member-actions">
                {member.status === 'PENDING' && (
                  <button
                    className="small-action approve-action"
                    type="button"
                    disabled={busyMember === member.id}
                    onClick={() => void changeAccess(member.id, 'APPROVE')}
                  >
                    <Check size={14} />
                    Aprovar como músico
                  </button>
                )}
                {member.status !== 'BLOCKED' && (
                  <button
                    className="small-action block-action"
                    type="button"
                    disabled={busyMember === member.id}
                    onClick={() => void changeAccess(member.id, 'BLOCK')}
                  >
                    <Ban size={14} />
                    Bloquear
                  </button>
                )}
                <button
                  className="small-action remove-action"
                  type="button"
                  disabled={busyMember === member.id}
                  onClick={() => void changeAccess(member.id, 'REMOVE')}
                >
                  <Trash2 size={14} />
                  Remover
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}
