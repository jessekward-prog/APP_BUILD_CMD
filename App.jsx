import React, { useState, useEffect, useCallback, useRef } from 'react'

// ═══════════════════════════════════════════════════════════════
// CONFIG — change these per app
// ═══════════════════════════════════════════════════════════════
const APP_NAME = 'app_cmd'
const TOKEN_KEY = 'app_cmd_token'
const TABS = ['home', 'stats', 'settings']

// ═══════════════════════════════════════════════════════════════
// API CLIENT
// ═══════════════════════════════════════════════════════════════
const api = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  setToken: (t) => localStorage.setItem(TOKEN_KEY, t),
  clearToken: () => localStorage.removeItem(TOKEN_KEY),

  async request(path, opts = {}) {
    const token = api.getToken()
    const headers = {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
    const res = await fetch(`/api${path}`, { ...opts, headers })
    if (res.status === 401 && path !== '/auth/login' && path !== '/auth/register' && path !== '/auth/forgot-password') {
      api.clearToken()
      window.location.reload()
      return
    }
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
    return data
  },

  login: (email, password) =>
    api.request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (name, email, password) =>
    api.request('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) }),
  forgotPassword: (email, passphrase, newPassword) =>
    api.request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email, passphrase, newPassword }) }),
  me: () => api.request('/auth/me')
}

// ═══════════════════════════════════════════════════════════════
// HOOKS
// ═══════════════════════════════════════════════════════════════
function useStatus() {
  const [status, setStatus] = useState(null)
  const timerRef = useRef(null)
  const show = useCallback((text, duration = 3000) => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setStatus(text)
    timerRef.current = setTimeout(() => setStatus(null), duration)
  }, [])
  useEffect(() => () => timerRef.current && clearTimeout(timerRef.current), [])
  return [status, show]
}

function useSwipe(onLeft, onRight) {
  const startX = useRef(null)
  const startY = useRef(null)
  return {
    onTouchStart: (e) => {
      startX.current = e.touches[0].clientX
      startY.current = e.touches[0].clientY
    },
    onTouchEnd: (e) => {
      if (startX.current === null) return
      const dx = e.changedTouches[0].clientX - startX.current
      const dy = e.changedTouches[0].clientY - startY.current
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (dx < 0) onLeft && onLeft()
        else onRight && onRight()
      }
      startX.current = null
      startY.current = null
    }
  }
}

// ═══════════════════════════════════════════════════════════════
// SHARED AUTH STYLES
// ═══════════════════════════════════════════════════════════════
const inputStyle = {
  width: '100%', padding: '14px 16px', background: 'var(--panel)',
  border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text)',
  fontFamily: 'var(--mono)', fontSize: 13, outline: 'none', marginBottom: 12
}
const btnStyle = {
  width: '100%', padding: 14, background: 'var(--green)', color: 'var(--bg)',
  border: 'none', borderRadius: 6, fontFamily: 'var(--mono)', fontSize: 12,
  fontWeight: 700, cursor: 'pointer', letterSpacing: 2, textTransform: 'uppercase', marginTop: 4
}
const linkStyle = {
  background: 'none', border: 'none', color: 'var(--green)', fontFamily: 'var(--mono)',
  fontSize: 11, cursor: 'pointer', letterSpacing: 1, padding: 0
}
const labelMini = {
  display: 'block', fontSize: 9, color: 'var(--text-dim)',
  letterSpacing: 2, marginBottom: 4, textTransform: 'uppercase'
}

// ═══════════════════════════════════════════════════════════════
// ROOT — auth gate
// ═══════════════════════════════════════════════════════════════
export default function App() {
  const [token, setToken] = useState(api.getToken())
  const [user, setUser] = useState(null)
  const [booting, setBooting] = useState(true)

  useEffect(() => {
    if (!token) { setBooting(false); return }
    api.me()
      .then(data => { setUser(data.user); setBooting(false) })
      .catch(() => { api.clearToken(); setToken(null); setBooting(false) })
  }, [token])

  if (booting) {
    return (
      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
        <div className="crt-overlay" />
        <div style={{ color: 'var(--green)', letterSpacing: 3, fontSize: 11 }}>
          booting<span className="cursor">_</span>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="crt-overlay" />
      {!token
        ? <AuthFlow onAuth={(t, u) => { api.setToken(t); setToken(t); setUser(u) }} />
        : <MainApp user={user} onLogout={() => { api.clearToken(); setToken(null); setUser(null) }} />}
    </>
  )
}

// ═══════════════════════════════════════════════════════════════
// AUTH FLOW — routes between Login / Register / PassphraseReveal / ForgotPassword
// ═══════════════════════════════════════════════════════════════
function AuthFlow({ onAuth }) {
  // screens: 'login' | 'register' | 'reveal' | 'forgot'
  const [screen, setScreen] = useState('login')
  // held between 'register' submission and 'reveal' screen:
  const [pendingAuth, setPendingAuth] = useState(null)

  if (screen === 'reveal' && pendingAuth) {
    return (
      <PassphraseReveal
        passphrase={pendingAuth.passphrase}
        onContinue={() => onAuth(pendingAuth.token, pendingAuth.user)}
      />
    )
  }

  if (screen === 'register') {
    return (
      <RegisterScreen
        onRegistered={(data) => { setPendingAuth(data); setScreen('reveal') }}
        onBackToLogin={() => setScreen('login')}
      />
    )
  }

  if (screen === 'forgot') {
    return (
      <ForgotPasswordScreen
        onReset={(t, u) => onAuth(t, u)}
        onBackToLogin={() => setScreen('login')}
      />
    )
  }

  return (
    <LoginScreen
      onAuth={onAuth}
      onGoToRegister={() => setScreen('register')}
      onGoToForgot={() => setScreen('forgot')}
    />
  )
}

// ═══════════════════════════════════════════════════════════════
// LOGIN SCREEN
// ═══════════════════════════════════════════════════════════════
function LoginScreen({ onAuth, onGoToRegister, onGoToForgot }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit() {
    setError('')
    if (!email || !password) { setError('email and password required'); return }
    setLoading(true)
    try {
      const data = await api.login(email, password)
      onAuth(data.token, data.user)
    } catch (e) {
      setError((e.message || 'login failed').toLowerCase())
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell subtitle="authenticate">
      {error && <AuthError msg={error} />}

      <input value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} placeholder="email" type="email" style={inputStyle} autoComplete="email" />
      <input value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} placeholder="password" type="password" style={inputStyle} autoComplete="current-password" />
      <button onClick={submit} disabled={loading} style={{ ...btnStyle, opacity: loading ? 0.6 : 1 }}>
        {loading ? 'processing_' : 'login'}
      </button>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }}>
        <button style={linkStyle} onClick={onGoToRegister}>// create account</button>
        <button style={linkStyle} onClick={onGoToForgot}>// forgot password</button>
      </div>
    </AuthShell>
  )
}

// ═══════════════════════════════════════════════════════════════
// REGISTER SCREEN — collects name/email/password, server generates passphrase
// ═══════════════════════════════════════════════════════════════
function RegisterScreen({ onRegistered, onBackToLogin }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit() {
    setError('')
    if (!name.trim() || !email || !password) { setError('all fields required'); return }
    if (password.length < 6) { setError('password must be 6+ chars'); return }
    setLoading(true)
    try {
      const data = await api.register(name.trim(), email, password)
      // Don't log user in yet — route to the reveal screen first.
      onRegistered(data)
    } catch (e) {
      setError((e.message || 'registration failed').toLowerCase())
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell subtitle="create account">
      {error && <AuthError msg={error} />}

      <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} placeholder="name" type="text" style={inputStyle} autoComplete="name" />
      <input value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} placeholder="email" type="email" style={inputStyle} autoComplete="email" />
      <input value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} placeholder="password (6+ chars)" type="password" style={inputStyle} autoComplete="new-password" />
      <button onClick={submit} disabled={loading} style={{ ...btnStyle, opacity: loading ? 0.6 : 1 }}>
        {loading ? 'processing_' : 'register'}
      </button>

      <div style={{ textAlign: 'center', marginTop: 20 }}>
        <button style={linkStyle} onClick={onBackToLogin}>// back to login</button>
      </div>
    </AuthShell>
  )
}

// ═══════════════════════════════════════════════════════════════
// PASSPHRASE REVEAL — shown once after register. Must tick box to continue.
// This is the ONLY time the passphrase exists in plaintext anywhere.
// ═══════════════════════════════════════════════════════════════
function PassphraseReveal({ passphrase, onContinue }) {
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(passphrase)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard API may be unavailable over http — just silently fail
    }
  }

  return (
    <AuthShell subtitle="recovery passphrase" narrow={false}>
      <div style={{
        padding: '12px 14px', background: 'var(--amber-bg)', border: '1px solid var(--amber)',
        borderRadius: 6, color: 'var(--amber)', fontSize: 11, marginBottom: 16, letterSpacing: 0.5, lineHeight: 1.5
      }}>
        save this passphrase somewhere safe.<br />
        if you forget your password, this is the only way back into your account.<br />
        we cannot recover it for you.
      </div>

      <div style={{
        padding: '16px 14px', background: 'var(--panel2)', border: '1px solid var(--green-dim)',
        borderRadius: 6, color: 'var(--green)', fontSize: 15, letterSpacing: 1, lineHeight: 1.8,
        marginBottom: 10, textAlign: 'center', fontFamily: 'var(--mono)', wordSpacing: 4
      }}>
        {passphrase}
      </div>

      <button onClick={copy} style={{
        width: '100%', padding: 10, background: 'transparent',
        border: '1px solid var(--border)', color: copied ? 'var(--green)' : 'var(--text-dim)',
        borderRadius: 6, fontFamily: 'var(--mono)', fontSize: 10,
        letterSpacing: 2, textTransform: 'uppercase', cursor: 'pointer', marginBottom: 20
      }}>
        {copied ? '✓ copied' : 'copy to clipboard'}
      </button>

      <label style={{
        display: 'flex', alignItems: 'flex-start', gap: 10, padding: 12,
        background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 6,
        cursor: 'pointer', marginBottom: 12
      }}>
        <input
          type="checkbox"
          checked={saved}
          onChange={e => setSaved(e.target.checked)}
          style={{ marginTop: 2, accentColor: '#4af626', cursor: 'pointer', flex: '0 0 auto' }}
        />
        <span style={{ fontSize: 11, color: 'var(--text)', letterSpacing: 0.5, lineHeight: 1.5 }}>
          I've saved my passphrase. I understand that losing it means losing access to my account.
        </span>
      </label>

      <button
        onClick={onContinue}
        disabled={!saved}
        style={{
          ...btnStyle,
          opacity: saved ? 1 : 0.35,
          cursor: saved ? 'pointer' : 'not-allowed'
        }}
      >
        continue
      </button>
    </AuthShell>
  )
}

// ═══════════════════════════════════════════════════════════════
// FORGOT PASSWORD — email + passphrase → set new password
// ═══════════════════════════════════════════════════════════════
function ForgotPasswordScreen({ onReset, onBackToLogin }) {
  const [email, setEmail] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit() {
    setError('')
    if (!email || !passphrase || !newPassword) { setError('all fields required'); return }
    if (newPassword.length < 6) { setError('password must be 6+ chars'); return }
    setLoading(true)
    try {
      const data = await api.forgotPassword(email, passphrase, newPassword)
      onReset(data.token, data.user)
    } catch (e) {
      setError((e.message || 'reset failed').toLowerCase())
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell subtitle="reset password">
      <div style={{
        padding: '10px 14px', background: 'var(--panel)', border: '1px solid var(--border)',
        borderRadius: 6, color: 'var(--text-dim)', fontSize: 10, marginBottom: 16, letterSpacing: 0.5, lineHeight: 1.5
      }}>
        enter the 6-word passphrase shown at signup to set a new password.
      </div>

      {error && <AuthError msg={error} />}

      <label style={labelMini}>email</label>
      <input value={email} onChange={e => setEmail(e.target.value)} placeholder="email" type="email" style={inputStyle} autoComplete="email" />

      <label style={labelMini}>passphrase</label>
      <textarea
        value={passphrase}
        onChange={e => setPassphrase(e.target.value)}
        placeholder="six words separated by spaces"
        rows={2}
        style={{ ...inputStyle, resize: 'vertical', minHeight: 54, fontFamily: 'var(--mono)' }}
      />

      <label style={labelMini}>new password</label>
      <input value={newPassword} onChange={e => setNewPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} placeholder="new password (6+ chars)" type="password" style={inputStyle} autoComplete="new-password" />

      <button onClick={submit} disabled={loading} style={{ ...btnStyle, opacity: loading ? 0.6 : 1 }}>
        {loading ? 'processing_' : 'reset password'}
      </button>

      <div style={{ textAlign: 'center', marginTop: 20 }}>
        <button style={linkStyle} onClick={onBackToLogin}>// back to login</button>
      </div>
    </AuthShell>
  )
}

// ═══════════════════════════════════════════════════════════════
// AUTH SHELL — shared layout wrapper for all auth screens
// ═══════════════════════════════════════════════════════════════
function AuthShell({ subtitle, children }) {
  return (
    <div style={{
      height: '100%', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', padding: 32,
      background: 'var(--bg)', overflow: 'auto'
    }}>
      <div style={{ width: '100%', maxWidth: 380 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 8 }}>
            <span style={{ color: 'var(--green)', fontSize: 22 }}>▶</span>
            <span style={{ fontSize: 20, fontWeight: 700, letterSpacing: 4, color: 'var(--green)', textTransform: 'uppercase' }}>{APP_NAME}</span>
          </div>
          <div style={{ fontSize: 9, color: 'var(--text-dim)', letterSpacing: 3 }}>
            // {subtitle}
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}

function AuthError({ msg }) {
  return (
    <div style={{
      padding: '10px 14px', background: 'var(--red-bg)', border: '1px solid var(--red)',
      borderRadius: 6, color: 'var(--red)', fontSize: 11, marginBottom: 16, letterSpacing: 0.5
    }}>
      {msg}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════════════════════
function MainApp({ user, onLogout }) {
  const [tab, setTab] = useState(TABS[0])
  const [status, showStatus] = useStatus()

  const tabIndex = TABS.indexOf(tab)
  const swipe = useSwipe(
    () => tabIndex < TABS.length - 1 && setTab(TABS[tabIndex + 1]),
    () => tabIndex > 0 && setTab(TABS[tabIndex - 1])
  )

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      <header className="safe-top" style={{
        padding: '14px 16px', borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'var(--panel)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: 'var(--green)', fontSize: 14 }}>▶</span>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 3, color: 'var(--green)', textTransform: 'uppercase' }}>
            {status || APP_NAME}
          </span>
          <span className="cursor" style={{ fontSize: 14 }}>_</span>
        </div>
        <div style={{ fontSize: 10, color: 'var(--text-dim)', letterSpacing: 1 }}>
          {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase()}
        </div>
      </header>

      <nav style={{ display: 'flex', borderBottom: '1px solid var(--border)', background: 'var(--panel)' }}>
        {TABS.map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              flex: 1, padding: '12px 8px', background: 'transparent',
              border: 'none', borderBottom: `2px solid ${tab === t ? 'var(--green)' : 'transparent'}`,
              color: tab === t ? 'var(--green)' : 'var(--text-dim)',
              fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', fontWeight: 600,
              fontFamily: 'var(--mono)', cursor: 'pointer'
            }}
          >{t}</button>
        ))}
      </nav>

      <main {...swipe} style={{ flex: 1, overflow: 'auto', padding: 16 }}>
        {tab === 'home' && <HomeTab user={user} onStatus={showStatus} />}
        {tab === 'stats' && <StatsTab />}
        {tab === 'settings' && <SettingsTab user={user} onLogout={onLogout} onStatus={showStatus} />}
      </main>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// TABS — replace these with app-specific screens
// ═══════════════════════════════════════════════════════════════
function HomeTab({ user, onStatus }) {
  return (
    <div className="fade-in">
      <div style={{ fontSize: 9, color: 'var(--text-dim)', letterSpacing: 3, marginBottom: 12 }}>// overview</div>
      <div style={{
        padding: 20, background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 8, marginBottom: 12
      }}>
        <div style={{ fontSize: 11, color: 'var(--text-dim)', letterSpacing: 1, marginBottom: 6 }}>logged in as</div>
        <div style={{ fontSize: 14, color: 'var(--green)', letterSpacing: 1 }}>{user?.email}</div>
      </div>
      <button
        onClick={() => onStatus('action fired_')}
        style={{
          width: '100%', padding: 14, background: 'var(--green-bg)',
          border: '1px solid var(--green-dim)', color: 'var(--green)', borderRadius: 6,
          fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', cursor: 'pointer'
        }}
      >
        trigger status
      </button>
    </div>
  )
}

function StatsTab() {
  return (
    <div className="fade-in">
      <div style={{ fontSize: 9, color: 'var(--text-dim)', letterSpacing: 3, marginBottom: 12 }}>// stats</div>
      <div style={{ padding: 20, background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-dim)', fontSize: 11 }}>
        no data yet
      </div>
    </div>
  )
}

function SettingsTab({ user, onLogout, onStatus }) {
  return (
    <div className="fade-in">
      <div style={{ fontSize: 9, color: 'var(--text-dim)', letterSpacing: 3, marginBottom: 12 }}>// settings</div>
      <div style={{ padding: 20, background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 8, marginBottom: 12 }}>
        <div style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 4 }}>account</div>
        <div style={{ fontSize: 13, color: 'var(--text)' }}>{user?.email}</div>
      </div>
      <button
        onClick={() => { onStatus('logging out_'); setTimeout(onLogout, 400) }}
        style={{
          width: '100%', padding: 14, background: 'var(--red-bg)',
          border: '1px solid var(--red)', color: 'var(--red)', borderRadius: 6,
          fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', cursor: 'pointer'
        }}
      >
        logout
      </button>
    </div>
  )
}
