// Starts the backend and frontend together, fetching anything missing first.
import { execSync, spawn } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const frontendPort = process.env.FRONTEND_PORT ?? '5180'
const backendPort = process.env.BACKEND_PORT ?? '8780'

// npm writes this file after an install, so an older one means packages changed.
const installed = join(root, 'node_modules', '.package-lock.json')
const lock = join(root, 'package-lock.json')
if (!existsSync(installed) || statSync(installed).mtimeMs < statSync(lock).mtimeMs) {
  execSync('npm install', { cwd: root, stdio: 'inherit' })
}
try {
  execSync('uv sync', { cwd: root, stdio: 'inherit' })
} catch {
  console.error('Could not run uv. Install it as described in README.md, then try again.')
  process.exit(1)
}
// The end-to-end tests start from fresh sample data.
if (process.env.SUPPORT_RESET === '1') {
  execSync('npm run seed -- --yes', { cwd: root, stdio: 'inherit' })
}

const children = []
let stopping = false

function stop(code) {
  if (stopping) return
  stopping = true
  for (const child of children) child.kill()
  process.exitCode = code
}

function start(command, args, cwd) {
  const child = spawn(command, args, { cwd, stdio: 'inherit' })
  child.on('exit', (code) => stop(code ?? 0))
  children.push(child)
}

const backend = ['run', 'uvicorn', 'support.main:app', '--app-dir', 'backend']
backend.push('--port', backendPort, '--log-level', 'warning')
if (!process.env.CI) backend.push('--reload', '--reload-dir', 'backend')
start('uv', backend, root)

const vite = join(root, 'node_modules', 'vite', 'bin', 'vite.js')
start(process.execPath, [vite, '--logLevel', 'warn'], join(root, 'frontend'))

process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))

const address = `http://localhost:${frontendPort}`

// Ask the backend first, so Vite isn't asked to pass requests to it too early.
async function answers(url) {
  try {
    return (await fetch(url)).ok
  } catch {
    return false
  }
}

async function ready() {
  return (
    (await answers(`http://127.0.0.1:${backendPort}/api/options`)) &&
    (await answers(`${address}/api/options`))
  )
}

while (!stopping) {
  if (await ready()) {
    console.log(`\nAccountable Support is running at ${address}\n`)
    break
  }
  await new Promise((resolve) => setTimeout(resolve, 300))
}
