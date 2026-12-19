import { useEffect, useState, type FormEvent } from 'react'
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
type AuthResponse = { token: string; user: SessionUser }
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
  const [token, setToken] = useState(
    () => localStorage.getItem('louveapp:token') ?? ''
  )
  const [user, setUser] = useState<SessionUser | null>(null)
  const [activeMinistry, setActiveMinistry] = useState(
    () => localStorage.getItem('louveapp:ministry') ?? ''
  )
  const [sessionError, setSessionError] = useState('')

  useEffect(() => {
    if (!token) return
    apiRequest<SessionUser>('/auth/me', { token })
      .then(result => {
        setUser(result)
        setSessionError('')
      })
      .catch(() => {
        localStorage.removeItem('louveapp:token')
        setToken('')
        setUser(null)
      })
  }, [token])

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

  function onAuthenticated(result: AuthResponse) {
    localStorage.setItem('louveapp:token', result.token)
    setToken(result.token)
    setUser(result.user)
    setActiveMinistry(result.user.memberships[0]?.ministryId ?? '')
    setSessionError('')
  }

  function signOut() {
    localStorage.removeItem('louveapp:token')
    localStorage.removeItem('louveapp:ministry')
    setToken('')
    setUser(null)
    setActiveMinistry('')
  }

  if (!token || !user)
    return (
      <AuthPage
        onAuthenticated={onAuthenticated}
        error={sessionError}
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
            onChange={event => {
              setActiveMinistry(event.target.value)
              localStorage.setItem('louveapp:ministry', event.target.value)
            }}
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
            onChange={event => {
              setActiveMinistry(event.target.value)
              localStorage.setItem('louveapp:ministry', event.target.value)
            }}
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
              element={<EventsPage token={token} ministryId={activeMinistry} />}
            />
            <Route
              path="/songs"
              element={<SongsPage token={token} ministryId={activeMinistry} />}
            />
            <Route
              path="/members"
              element={
                <MembersPage token={token} ministryId={activeMinistry} />
              }
            />
            <Route
              path="/ministries"
              element={
                <MinistriesPage token={token} ministryId={activeMinistry} />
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
  error: sessionError,
  googleEnabled
}: {
  onAuthenticated: (result: AuthResponse) => void
  error: string
  googleEnabled: boolean
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [error, setError] = useState(sessionError)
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
      onAuthenticated(result)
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const body = Object.fromEntries(form.entries())
    try {
      const result = await apiRequest<AuthResponse>(
        mode === 'login' ? '/auth/login' : '/auth/register',
        { method: 'POST', body }
      )
      onAuthenticated(result)
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Não foi possível entrar.'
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
        <form className="auth-form" onSubmit={submit}>
          {mode === 'register' && (
            <>
              <label>
                Seu nome
                <input
                  name="name"
                  autoComplete="name"
                  minLength={2}
                  maxLength={100}
                  required
                />
              </label>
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
            </>
          )}
          <label>
            E-mail
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Senha
            <input
              name="password"
              type="password"
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              minLength={mode === 'register' ? 12 : 1}
              required
            />
            {mode === 'register' && (
              <small>Use pelo menos 12 caracteres.</small>
            )}
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="primary-button" disabled={busy}>
            {busy
              ? 'Aguarde...'
              : mode === 'login'
                ? 'Entrar na conta'
                : 'Criar conta e ministério'}
          </button>
        </form>
        <div className="google-auth">
          <div className="auth-divider">
            <span>ou continue com</span>
          </div>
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
              Login Google ainda não foi configurado para este ambiente.
            </p>
          )}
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
