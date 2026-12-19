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
  UsersRound
} from 'lucide-react'
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'
import { apiRequest } from './lib/api.js'
import { EventsPage } from './features/events/EventsPage.js'
import { SongsPage } from './features/songs/SongsPage.js'
import { MembersPage } from './features/members/MembersPage.js'
import { MinistriesPage } from './features/ministries/MinistriesPage.js'

type Membership = {
  ministryId: string
  role: string
  ministry: { name: string }
}
type SessionUser = {
  id: string
  name: string
  email: string
  memberships: Membership[]
}
type AuthResponse = { user: SessionUser }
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

  function onAuthenticated(result: AuthResponse, credential: string) {
    setGoogleCredential(credential)
    setUser(result.user)
    setActiveMinistry(result.user.memberships[0]?.ministryId ?? '')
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
          <span className="workspace-caption">MINISTÉRIO ATIVO</span>
          <select
            aria-label="Selecionar ministério"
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
          <NavLink to="/songs">
            <Music2 size={18} />
            Repertório
          </NavLink>
          <NavLink to="/members">
            <UsersRound size={18} />
            Membros
          </NavLink>
          <NavLink to="/ministries">
            <LayoutGrid size={18} />
            Ministérios
          </NavLink>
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
              <small>{selectedMinistry?.role ?? 'Membro'}</small>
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
            aria-label="Selecionar ministério"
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
        {!selectedMinistry ? (
          <div className="page-content">
            <p className="notice">
              Sua conta ainda não está vinculada a um ministério.
            </p>
          </div>
        ) : (
          <Routes>
            <Route
              path="/events"
              element={
                <EventsPage
                  token={googleCredential}
                  ministryId={activeMinistry}
                />
              }
            />
            <Route
              path="/songs"
              element={
                <SongsPage
                  token={googleCredential}
                  ministryId={activeMinistry}
                />
              }
            />
            <Route
              path="/members"
              element={
                <MembersPage
                  token={googleCredential}
                  ministryId={activeMinistry}
                />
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
            <Route path="*" element={<Navigate to="/events" replace />} />
          </Routes>
        )}
        <footer className="page-footer">
          IBNJS Worship <span>•</span> Gestão de ministérios
        </footer>
      </main>
    </div>
  )
}

function AuthPage({
  onAuthenticated,
  googleEnabled
}: {
  onAuthenticated: (result: AuthResponse, credential: string) => void
  googleEnabled: boolean
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [ministryName, setMinistryName] = useState('')

  async function signInWithGoogle(credential?: string) {
    if (!credential) {
      setError('O Google não retornou uma credencial válida.')
      return
    }
    if (mode === 'register' && ministryName.trim().length < 2) {
      setError('Informe o nome do ministério para criar sua conta.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await apiRequest<AuthResponse>('/auth/google', {
        method: 'POST',
        body: {
          credential,
          ...(mode === 'register' ? { ministryName: ministryName.trim() } : {})
        }
      })
      onAuthenticated(result, credential)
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
            : 'Comece pelo seu ministério.'}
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
            Criar ministério
          </button>
        </div>
        {mode === 'register' && (
          <div className="auth-form">
            <label>
              Nome do ministério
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
          Acesso por ministério com permissões específicas para cada integrante.
        </p>
      </section>
      <aside className="auth-art" aria-label="IBNJS Worship">
        <div className="art-mark">
          <Music2 size={26} />
        </div>
        <div>
          <span className="art-kicker">IBNJS WORSHIP</span>
          <p>
            Uma equipe.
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
