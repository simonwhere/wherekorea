// Usage (inside dulset/, after npm run build): node scripts/deploy-vercel.mjs out dulset
// The token is not read from here: the session's network proxy adds it for api.vercel.com.
// In a cloud session run with NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt.
// Upload every file of a static folder to Vercel, then create a production deployment.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createHash } from 'node:crypto'
const [dir, name] = process.argv.slice(2)
const API = 'https://api.vercel.com'
const Q = '?teamId=team_5VYI9ZndD0nSJJPQ6FOFVt9p'
const H = { Authorization: 'Bearer proxy-injected' }
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
const files = []
for (const p of walk(dir)) {
  const buf = readFileSync(p)
  const sha = createHash('sha1').update(buf).digest('hex')
  const r = await fetch(API + '/v2/files' + Q, { method: 'POST', headers: { ...H, 'Content-Type': 'application/octet-stream', 'x-vercel-digest': sha, 'Content-Length': String(buf.length) }, body: buf })
  if (!r.ok) throw new Error('upload ' + p + ' ' + r.status + ' ' + (await r.text()))
  files.push({ file: relative(dir, p).split('\\').join('/'), sha, size: buf.length })
}
console.log('uploaded', files.length)
const body = { name, files, target: 'production', projectSettings: { framework: null, buildCommand: null, installCommand: null, outputDirectory: null } }
const r = await fetch(API + '/v13/deployments' + Q + '&skipAutoDetectionConfirmation=1', { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const d = await r.json()
if (!r.ok) throw new Error(JSON.stringify(d))
console.log(JSON.stringify({ id: d.id, url: d.url, alias: d.alias, readyState: d.readyState, projectId: d.projectId }))
