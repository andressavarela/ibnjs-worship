import { UsersRound } from 'lucide-react'
import { useResource } from '../../lib/use-resource.js'

type Member = {
  id: string
  role: 'ADMIN' | 'LEADER' | 'MUSICIAN' | 'VISITOR'
  user: { id: string; name: string; email: string }
  skills: { skill: { id: string; name: string } }[]
}

const roleLabel = {
  ADMIN: 'Administrador',
  LEADER: 'Líder',
  MUSICIAN: 'Músico',
  VISITOR: 'Visitante'
}

export function MembersPage({
  token,
  ministryId
}: {
  token: string
  ministryId: string
}) {
  const {
    data: members,
    error,
    loading
  } = useResource<Member[]>('/members', token, ministryId)
  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Equipe e permissões</p>
          <h1>Membros</h1>
          <p className="subtitle">
            Pessoas, funções técnicas e papel neste ministério.
          </p>
        </div>
        <span className="count-stamp">{members?.length ?? 0} integrantes</span>
      </div>
      {loading && <p className="notice">Carregando membros...</p>}
      {error && <p className="notice error">{error}</p>}
      {!loading && !error && !members?.length && (
        <div className="empty-state">
          <UsersRound size={22} />
          <p>Nenhum membro cadastrado neste ministério.</p>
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
          </article>
        ))}
      </div>
    </section>
  )
}
