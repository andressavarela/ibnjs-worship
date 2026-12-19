import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Route,
  Routes
} from 'react-router-dom'
import {
  CalendarDays,
  LayoutGrid,
  LogOut,
  Music2,
  ShieldCheck,
  UsersRound
} from 'lucide-react'
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'
import { apiRequest } from './lib/api.js'
import { EventsPage } from './features/events/EventsPage.js'
import { SongsPage } from './features/songs/SongsPage.js'
import { MembersPage } from './features/members/MembersPage.js'
import { MinistriesPage } from './features/ministries/MinistriesPage.js'
import { AdminPage } from './features/admin/AdminPage.js'

type Membership = {
  ministryId: string
  role: string
  status: 'PENDING' | 'ACTIVE' | 'BLOCKED'
  ministry: { name: string }
}
type SessionUser = {
  id: string
  name: string
  email: string
  isGlobalAdmin: boolean
  memberships: Membership[]
}
type AuthResponse = { user: SessionUser }
type PublicMinistry = { id: string; name: string }
const roleLabel: Record<string, string> = {
  ADMIN: 'Administrador',
  LEADER: 'Líder',
  MUSICIAN: 'Músico',
  VISITOR: 'Visitante',
  READ_ONLY: 'Somente leitura'
}
const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

export function App() {
  return (
    <BrowserRouter>
      {googleClientId ? (
        <GoogleOAuthProvider clientId={googleClientId}>
          <Workspace googleEnabled />
        </GoogleOAuthProvider>
      ) : (
        <Workspace googleEnabled={false} />
      )}
    </BrowserRouter>
  )
}

function Workspace({ googleEnabled }: { googleEnabled: boolean }) {
  const [googleCredential, setGoogleCredential] = useState('')
  const [user, setUser] = useState<SessionUser | null>(null)
  const [activeMinistry, setActiveMinistry] = useState('')

  useEffect(() => {
    localStorage.removeItem('ibnjs-worship:token')
  }, [])

  useEffect(() => {
    if (
      user &&
      !user.memberships.some(
        membership => membership.ministryId === activeMinistry
      )
    ) {
      setActiveMinistry(user.memberships[0]?.ministryId ?? '')
    }
  }, [user, activeMinistry])

  function onAuthenticated(
    result: AuthResponse,
    credential: string,
    preferredMinistryId?: string
  ) {
    setGoogleCredential(credential)
    setUser(result.user)
    const preferred = result.user.memberships.find(
      membership => membership.ministryId === preferredMinistryId
    )
    setActiveMinistry(
      preferred?.ministryId ?? result.user.memberships[0]?.ministryId ?? ''
    )
  }

  function signOut() {
    setGoogleCredential('')
    setUser(null)
    setActiveMinistry('')
  }

  if (!googleCredential || !user)
    return (
      <AuthPage
        onAuthenticated={onAuthenticated}
        googleEnabled={googleEnabled}
      />
    )
  const selectedMinistry = user.memberships.find(
    membership => membership.ministryId === activeMinistry
  )
  const canReadMembers =
    selectedMinistry?.status === 'ACTIVE' &&
    selectedMinistry.role !== 'READ_ONLY'
  const canReadSongs =
    selectedMinistry?.status === 'ACTIVE' &&
    selectedMinistry.role !== 'READ_ONLY'
  const canWriteSongs =
    selectedMinistry?.status === 'ACTIVE' &&
    ['ADMIN', 'LEADER'].includes(selectedMinistry.role)
  const canWriteEvents =
    selectedMinistry?.status === 'ACTIVE' &&
    ['ADMIN', 'LEADER'].includes(selectedMinistry.role)

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/events">
          <span className="brand-mark">
            <Music2 size={19} />
          </span>
          <span>
            IBNJS<span className="brand-light"> Worship</span>
          </span>
        </a>
        <div className="workspace-switch">
          <span className="workspace-caption">EQUIPE ATIVA</span>
          <select
            aria-label="Selecionar equipe"
            value={activeMinistry}
            onChange={event => setActiveMinistry(event.target.value)}
          >
            {user.memberships.map(membership => (
              <option key={membership.ministryId} value={membership.ministryId}>
                {membership.ministry.name}
              </option>
            ))}
          </select>
        </div>
        <nav className="main-nav" aria-label="Navegação principal">
          <NavLink to="/events">
            <CalendarDays size={18} />
            Agenda
          </NavLink>
          {canReadSongs && (
            <NavLink to="/songs">
              <Music2 size={18} />
              Repertório
            </NavLink>
          )}
          {canReadMembers && (
            <NavLink to="/members">
              <UsersRound size={18} />
              Membros
            </NavLink>
          )}
          <NavLink to="/ministries">
            <LayoutGrid size={18} />
            Equipes
          </NavLink>
          {user.isGlobalAdmin && (
            <NavLink to="/admin">
              <ShieldCheck size={18} />
              Administração global
            </NavLink>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="profile-chip">
            <span className="profile-avatar">
              {user.name
                .split(' ')
                .slice(0, 2)
                .map(part => part[0])
                .join('')
                .toUpperCase()}
            </span>
            <span>
              <strong>{user.name}</strong>
              <small>
                {selectedMinistry?.status === 'PENDING'
                  ? 'Aguardando aprovação'
                  : (roleLabel[selectedMinistry?.role ?? ''] ?? 'Membro')}
              </small>
            </span>
            <button
              className="icon-button"
              type="button"
              title="Sair"
              aria-label="Sair"
              onClick={signOut}
            >
              <LogOut size={17} />
            </button>
          </div>
          <span className="sidebar-note">Gestão da equipe de louvor</span>
        </div>
      </aside>
      <main className="main-panel">
        <header className="mobile-header">
          <a className="brand" href="/events">
            <span className="brand-mark">
              <Music2 size={18} />
            </span>
            <span>
              IBNJS<span className="brand-light"> Worship</span>
            </span>
          </a>
          <select
            aria-label="Selecionar equipe"
            value={activeMinistry}
            onChange={event => setActiveMinistry(event.target.value)}
          >
            {user.memberships.map(membership => (
              <option key={membership.ministryId} value={membership.ministryId}>
                {membership.ministry.name}
              </option>
            ))}
          </select>
        </header>
        {selectedMinistry?.status === 'PENDING' && (
          <div className="access-pending" role="status">
            <strong>Solicitação enviada</strong>
            <span>
              Você pode consultar a agenda enquanto um administrador aprova seu
              acesso. Repertório e demais recursos ficam indisponíveis até lá.
            </span>
          </div>
        )}
        {!selectedMinistry && !user.isGlobalAdmin ? (
          <div className="page-content">
            <p className="notice">
              Sua conta ainda não está vinculada a uma equipe.
            </p>
          </div>
        ) : (
          <Routes>
            <Route
              path="/events"
              element={
                selectedMinistry ? (
                  <EventsPage
                    token={googleCredential}
                    ministryId={activeMinistry}
                    canWrite={canWriteEvents}
                  />
                ) : (
                  <Navigate to="/admin" replace />
                )
              }
            />
            <Route
              path="/songs"
              element={
                canReadSongs ? (
                  <SongsPage
                    token={googleCredential}
                    ministryId={activeMinistry}
                    canWrite={canWriteSongs}
                  />
                ) : (
                  <Navigate to="/events" replace />
                )
              }
            />
            <Route
              path="/members"
              element={
                canReadMembers ? (
                  <MembersPage
                    token={googleCredential}
                    ministryId={activeMinistry}
                    canManage={selectedMinistry.role === 'ADMIN'}
                  />
                ) : (
                  <Navigate to="/events" replace />
                )
              }
            />
            <Route
              path="/ministries"
              element={
                <MinistriesPage
                  token={googleCredential}
                  ministryId={activeMinistry}
                />
              }
            />
            <Route
              path="/admin"
              element={
                user.isGlobalAdmin ? (
                  <AdminPage token={googleCredential} />
                ) : (
                  <Navigate to="/events" replace />
                )
              }
            />
            <Route
              path="*"
              element={
                <Navigate
                  to={
                    user.isGlobalAdmin && !selectedMinistry
                      ? '/admin'
                      : '/events'
                  }
                  replace
                />
              }
            />
          </Routes>
        )}
        <footer className="page-footer">
          IBNJS Worship <span>•</span> Gestão de equipes de louvor{' '}
          <span>•</span> Igreja Batista Nova Jerusalém Santos
        </footer>
      </main>
    </div>
  )
}

function AuthPage({
  onAuthenticated,
  googleEnabled
}: {
  onAuthenticated: (
    result: AuthResponse,
    credential: string,
    preferredMinistryId?: string
  ) => void
  googleEnabled: boolean
}) {
  const [mode, setMode] = useState<'login' | 'register' | 'join'>('login')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [ministryName, setMinistryName] = useState('')
  const [ministryId, setMinistryId] = useState('')
  const [ministries, setMinistries] = useState<PublicMinistry[]>([])
  const [ministriesLoading, setMinistriesLoading] = useState(false)

  useEffect(() => {
    if (mode !== 'join') return
    setMinistriesLoading(true)
    apiRequest<PublicMinistry[]>('/ministries/public')
      .then(setMinistries)
      .catch(cause =>
        setError(
          cause instanceof Error
            ? cause.message
            : 'Não foi possível carregar as equipes.'
        )
      )
      .finally(() => setMinistriesLoading(false))
  }, [mode])

  async function signInWithGoogle(credential?: string) {
    if (!credential) {
      setError('O Google não retornou uma credencial válida.')
      return
    }
    if (mode === 'register' && ministryName.trim().length < 2) {
      setError('Informe o nome da equipe para criar sua conta.')
      return
    }
    if (mode === 'join' && !ministryId) {
      setError('Selecione a equipe da qual deseja participar.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await apiRequest<AuthResponse>('/auth/google', {
        method: 'POST',
        body: {
          credential,
          ...(mode === 'register' ? { ministryName: ministryName.trim() } : {}),
          ...(mode === 'join' ? { ministryId } : {})
        }
      })
      onAuthenticated(
        result,
        credential,
        mode === 'join' ? ministryId : undefined
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Não foi possível entrar com Google.'
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-panel">
        <a className="brand auth-brand" href="/">
          <span className="brand-mark">
            <Music2 size={19} />
          </span>
          <span>
            IBNJS<span className="brand-light"> Worship</span>
          </span>
        </a>
        <p className="eyebrow">Organização que aproxima</p>
        <h1>
          {mode === 'login'
            ? 'Bom ter você de volta.'
            : mode === 'join'
              ? 'Peça acesso à sua equipe.'
              : 'Comece pela sua equipe.'}
        </h1>
        <p className="subtitle">Escalas, repertório e equipe em sintonia.</p>
        <div className="auth-tabs" role="tablist" aria-label="Acesso">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login')
              setError('')
            }}
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register')
              setError('')
            }}
          >
            Criar equipe
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'join'}
            onClick={() => {
              setMode('join')
              setError('')
            }}
          >
            Solicitar acesso
          </button>
        </div>
        {mode === 'register' && (
          <div className="auth-form">
            <label>
              Nome da equipe
              <input
                name="ministryName"
                minLength={2}
                maxLength={100}
                placeholder="Ex.: Louvor"
                value={ministryName}
                onChange={event => setMinistryName(event.target.value)}
                required
              />
            </label>
          </div>
        )}
        {mode === 'join' && (
          <div className="auth-form">
            <label>
              Equipe
              <select
                value={ministryId}
                onChange={event => setMinistryId(event.target.value)}
                required
              >
                <option value="">
                  {ministriesLoading
                    ? 'Carregando equipes...'
                    : 'Selecione uma equipe'}
                </option>
                {ministries.map(ministry => (
                  <option key={ministry.id} value={ministry.id}>
                    {ministry.name}
                  </option>
                ))}
              </select>
            </label>
            {!ministriesLoading && ministries.length === 0 && (
              <small className="form-hint">
                Nenhuma equipe disponível no momento.
              </small>
            )}
          </div>
        )}
        <div className="google-auth">
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {googleEnabled ? (
            <div className="google-login">
              <GoogleLogin
                onSuccess={credentialResponse =>
                  void signInWithGoogle(credentialResponse.credential)
                }
                onError={() =>
                  setError('Não foi possível autenticar com Google.')
                }
                text="continue_with"
                shape="rectangular"
                theme="outline"
                size="large"
                locale="pt-BR"
                width="360"
                useOneTap={false}
              />
            </div>
          ) : (
            <p className="google-config-note">
              Login Google indisponível: configure VITE_GOOGLE_CLIENT_ID na
              Vercel e publique novamente.
            </p>
          )}
          {busy && <p className="google-config-note">Validando conta...</p>}
        </div>
        <p className="auth-footnote">
          Acesso por equipe com permissões específicas para cada integrante.
        </p>
      </section>
      <aside className="auth-art" aria-label="IBNJS Worship">
        <div className="art-mark">
          <Music2 size={26} />
        </div>
        <div>
          <span className="art-kicker">IBNJS WORSHIP</span>
          <p>
            Um corpo.
            <br />
            Um só propósito.
          </p>
        </div>
        <div className="art-lines" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </aside>
    </main>
  )
}
