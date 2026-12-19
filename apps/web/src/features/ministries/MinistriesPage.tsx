import { Building2, ShieldCheck } from 'lucide-react'
import { useResource } from '../../lib/use-resource.js'

type Ministry = {
  id: string
  name: string
  slug: string
  role: 'ADMIN' | 'LEADER' | 'MUSICIAN' | 'VISITOR' | 'READ_ONLY'
  status: 'PENDING' | 'ACTIVE'
}
const roleLabel = {
  ADMIN: 'Administrador',
  LEADER: 'Líder',
  MUSICIAN: 'Músico',
  VISITOR: 'Visitante',
  READ_ONLY: 'Somente leitura'
}

export function MinistriesPage({
  token,
  ministryId
}: {
  token: string
  ministryId: string
}) {
  const {
    data: ministries,
    error,
    loading
  } = useResource<Ministry[]>('/ministries', token, ministryId)
  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Governança</p>
          <h1>Equipes</h1>
          <p className="subtitle">Acesso e papel do usuário em cada equipe.</p>
        </div>
      </div>
      {loading && <p className="notice">Carregando equipes...</p>}
      {error && <p className="notice error">{error}</p>}
      <div className="ministry-grid">
        {ministries?.map(ministry => (
          <article className="ministry-row" key={ministry.id}>
            <span className="ministry-icon">
              <Building2 size={20} />
            </span>
            <div>
              <h2>{ministry.name}</h2>
              <p>{ministry.slug}</p>
            </div>
            <span className="role-pill">
              <ShieldCheck size={13} />
              {ministry.status === 'PENDING'
                ? 'Aguardando aprovação'
                : roleLabel[ministry.role]}
            </span>
          </article>
        ))}
      </div>
    </section>
  )
}
