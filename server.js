import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import pg from 'pg'
import crypto from 'crypto'
import path from 'path'
import { fileURLToPath } from 'url'
import { WORDLIST } from './wordlist.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const { Pool } = pg

// ═══════════════════════════════════════════════════════════════
// CONFIG
// ═══════════════════════════════════════════════════════════════
const PORT = process.env.PORT || 3000
const JWT_SECRET = process.env.JWT_SECRET || 'CHANGE_ME_IN_RAILWAY_ENV_VARS'
const DATABASE_URL = process.env.DATABASE_URL
const PASSPHRASE_WORDS = 6
const PASSWORD_MIN = 6

if (JWT_SECRET === 'CHANGE_ME_IN_RAILWAY_ENV_VARS') {
  console.warn('⚠️  JWT_SECRET not set — using placeholder. Set it in Railway env vars.')
}

// ═══════════════════════════════════════════════════════════════
// DATABASE
// ═══════════════════════════════════════════════════════════════
const pool = DATABASE_URL
  ? new Pool({
      connectionString: DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
    })
  : null

async function initDb() {
  if (!pool) {
    console.warn('⚠️  DATABASE_URL not set — auth will not work. Add Postgres in Railway.')
    return
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      passphrase_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `)
  console.log('✓ database initialised')
}

// ═══════════════════════════════════════════════════════════════
// PASSPHRASE GENERATOR
// Uses crypto.randomInt — never Math.random — for the word selection.
// The passphrase is shown to the user ONCE on signup, then stored only
// as a bcrypt hash. Neither we nor a database breach can reveal it back.
// ═══════════════════════════════════════════════════════════════
function generatePassphrase(wordCount = PASSPHRASE_WORDS) {
  const words = []
  for (let i = 0; i < wordCount; i++) {
    words.push(WORDLIST[crypto.randomInt(0, WORDLIST.length)])
  }
  return words.join(' ')
}

// Normalise user-entered passphrases so "  Apple  boat " matches "apple boat".
function normalisePassphrase(input) {
  return String(input || '').trim().toLowerCase().replace(/\s+/g, ' ')
}

// ═══════════════════════════════════════════════════════════════
// APP
// ═══════════════════════════════════════════════════════════════
const app = express()
app.use(cors())
app.use(express.json({ limit: '10mb' }))

function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'no token' })
  try {
    req.user = jwt.verify(token, JWT_SECRET)
    next()
  } catch {
    res.status(401).json({ error: 'invalid token' })
  }
}

// ═══════════════════════════════════════════════════════════════
// AUTH ROUTES
// ═══════════════════════════════════════════════════════════════
app.post('/api/auth/register', async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'database not configured' })
  const { name, email, password } = req.body
  if (!name || !email || !password) return res.status(400).json({ error: 'name, email and password required' })
  if (password.length < PASSWORD_MIN) return res.status(400).json({ error: `password must be ${PASSWORD_MIN}+ chars` })
  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()])
    if (existing.rows.length) return res.status(409).json({ error: 'email already registered' })

    // Generate recovery passphrase — user sees it once, we only store its hash.
    const passphrase = generatePassphrase()
    const [passwordHash, passphraseHash] = await Promise.all([
      bcrypt.hash(password, 10),
      bcrypt.hash(normalisePassphrase(passphrase), 10)
    ])

    const result = await pool.query(
      'INSERT INTO users (name, email, password_hash, passphrase_hash) VALUES ($1, $2, $3, $4) RETURNING id, email',
      [name.trim(), email.toLowerCase(), passwordHash, passphraseHash]
    )
    const user = result.rows[0]
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '90d' })
    // IMPORTANT: the plaintext passphrase is returned exactly once. Client must
    // show it to the user and require them to confirm they've saved it.
    res.json({ token, user, passphrase })
  } catch (err) {
    console.error('register error:', err)
    res.status(500).json({ error: 'registration failed' })
  }
})

app.post('/api/auth/login', async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'database not configured' })
  const { email, password } = req.body
  if (!email || !password) return res.status(400).json({ error: 'email and password required' })
  try {
    const result = await pool.query('SELECT id, email, password_hash FROM users WHERE email = $1', [email.toLowerCase()])
    if (!result.rows.length) return res.status(401).json({ error: 'invalid credentials' })
    const user = result.rows[0]
    const ok = await bcrypt.compare(password, user.password_hash)
    if (!ok) return res.status(401).json({ error: 'invalid credentials' })
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '90d' })
    res.json({ token, user: { id: user.id, email: user.email } })
  } catch (err) {
    console.error('login error:', err)
    res.status(500).json({ error: 'login failed' })
  }
})

// Self-serve password reset using the recovery passphrase.
// Intentionally no email/SMS/link — the passphrase IS the second factor.
app.post('/api/auth/forgot-password', async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'database not configured' })
  const { email, passphrase, newPassword } = req.body
  if (!email || !passphrase || !newPassword) {
    return res.status(400).json({ error: 'email, passphrase and new password required' })
  }
  if (newPassword.length < PASSWORD_MIN) {
    return res.status(400).json({ error: `password must be ${PASSWORD_MIN}+ chars` })
  }
  try {
    const result = await pool.query(
      'SELECT id, email, passphrase_hash FROM users WHERE email = $1',
      [email.toLowerCase()]
    )
    // Generic error for both "no such email" and "wrong passphrase" — prevents
    // enumerating which emails are registered.
    const user = result.rows[0]
    const ok = user && await bcrypt.compare(normalisePassphrase(passphrase), user.passphrase_hash)
    if (!ok) return res.status(401).json({ error: 'email or passphrase incorrect' })

    const newHash = await bcrypt.hash(newPassword, 10)
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, user.id])
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '90d' })
    res.json({ token, user: { id: user.id, email: user.email } })
  } catch (err) {
    console.error('forgot-password error:', err)
    res.status(500).json({ error: 'reset failed' })
  }
})

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: { id: req.user.id, email: req.user.email } })
})

// ═══════════════════════════════════════════════════════════════
// APP ROUTES — add here
// ═══════════════════════════════════════════════════════════════
app.get('/api/hello', requireAuth, (req, res) => {
  res.json({ message: `hello ${req.user.email}` })
})

// ═══════════════════════════════════════════════════════════════
// STATIC — serve Vite build from dist/
// ═══════════════════════════════════════════════════════════════
const distPath = path.join(__dirname, 'dist')
app.use(express.static(distPath))
app.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')))

// ═══════════════════════════════════════════════════════════════
// START
// ═══════════════════════════════════════════════════════════════
initDb().then(() => {
  app.listen(PORT, () => console.log(`▶ server running on :${PORT}`))
}).catch(err => {
  console.error('db init failed:', err)
  app.listen(PORT, () => console.log(`▶ server running on :${PORT} (db offline)`))
})
