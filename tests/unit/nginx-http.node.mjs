import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { cpSync, mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs'
import { get } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'

const nginx = process.env.NGINX_BIN || 'nginx'
const missing = spawnSync(nginx, ['-v']).error?.code === 'ENOENT'

test('nginx serves Board error documents only for navigations', {
  skip: missing && !process.env.NGINX_BIN && 'nginx not installed',
}, async (t) => {
  const temp = mkdtempDisposableSync(join(tmpdir(), 'board-'))
  t.after(() => temp.remove())
  const dir = temp.path
  const socketPath = join(dir, 'board.sock')
  const api = join(dir, 'api.sock')
  cpSync(new URL('../../public/errors', import.meta.url), join(dir, 'errors'), { recursive: true })
  writeFileSync(join(dir, 'app.js'), 'app')
  const failures = [500, 502, 503, 504]

  const board = readFileSync(new URL('../../nginx.conf', import.meta.url), 'utf8')
    .replace('listen 8080;', `listen unix:${socketPath};`)
    .replace('/usr/share/nginx/html', dir)
    .replace('access_log /dev/stdout;', 'access_log off;')
    .replaceAll('127.0.0.1:3001', `unix:${api}:`)
  // Force each status at the end of the frontend locations on separate test sockets.
  // Keep the real location selection, document check, error handling and SSI filters.
  const server = board.slice(board.indexOf('server {'))
  const failureServers = failures.map((status) => server
    .replace(socketPath, `${socketPath}.${status}`)
    .replace(/(location (?:~\* [^\n]+|\/|= \/index\.html) \{[\s\S]*?)\n    \}/g, `$1\n        return ${status};\n    }`))
  writeFileSync(join(dir, 'nginx.conf'), `
    daemon off;
    master_process off;
    pid nginx.pid;
    events {}
    http {
      access_log off;
      types { text/html html; application/javascript js; }
      client_body_temp_path body;
      proxy_temp_path proxy;
      fastcgi_temp_path fastcgi;
      uwsgi_temp_path uwsgi;
      scgi_temp_path scgi;
      server {
        listen unix:${api};
        types {}
        default_type application/json;
        location = /health { return 503 '{"ready":false}'; }
        location / { return 404 '{"error":"missing"}'; }
      }
      ${board}
      ${failureServers.join('\n')}
    }
  `)
  const args = ['-p', dir, '-c', 'nginx.conf', '-e', 'stderr']
  execFileSync(nginx, [...args, '-t'], { stdio: 'pipe' })
  const child = spawn(nginx, args, { stdio: 'ignore' })
  const exit = once(child, 'exit')
  t.after(async () => {
    child.kill()
    await exit
  })

  async function request(path, dest, status, socket = socketPath) {
    const headers = { accept: 'text/html' }
    if (dest) headers['sec-fetch-dest'] = dest
    const [res] = await once(get({ socketPath: socket, path, headers, agent: false }), 'response')
    const body = await res.setEncoding('utf8').toArray()
    assert.equal(res.statusCode, status, `${path} ${dest}`)
    assert.equal(res.headers['x-content-type-options'], 'nosniff')
    assert.equal(res.headers['x-frame-options'], 'SAMEORIGIN')
    assert.match(res.headers['permissions-policy'], /camera=\(\)/)
    return { body: body.join(''), headers: res.headers }
  }

  for (let attempt = 0; ; attempt++) {
    try {
      await request('/app.js', 'script', 200)
      break
    } catch (error) {
      if (attempt >= 100 || !['ENOENT', 'ECONNREFUSED'].includes(error.code)) throw error
      await delay(10)
    }
  }

  for (const [path, dest, status, socket] of [
    ['/missing.js', 'document', 404], ['/missing.js', 'iframe', 404], ['/missing.js', '', 404],
    ['/', 'document', 404], ['/missing', 'iframe', 404],
    ['/index.html', 'document', 500, `${socketPath}.500`],
    ['/errors', 'document', 503, `${socketPath}.503`],
    ...failures.map((code) => ['/app.js', 'iframe', code, `${socketPath}.${code}`]),
  ]) {
    const { body, headers } = await request(path, dest, status, socket)
    assert.match(body, new RegExp(`<strong>${status}</strong>`))
    assert.equal(headers['cache-control'], 'no-store')
    assert.equal(headers['referrer-policy'], 'no-referrer')
    assert.match(headers['content-security-policy'], /^default-src 'none'/)
  }
  for (const [path, dest, status, socket] of [
    ['/missing.js', 'script', 404], ['/missing.css', 'style', 404], ['/missing.woff2', 'font', 404],
    ['/missing.png', 'image', 404], ['/missing', 'empty', 404],
    ...failures.map((code) => ['/app.js', 'script', code, `${socketPath}.${code}`]),
  ]) {
    const { body, headers } = await request(path, dest, status, socket)
    assert.match(body, new RegExp(`<title>${status} `))
    assert.equal(headers['cache-control'], undefined)
    assert.equal(headers['referrer-policy'], 'strict-origin-when-cross-origin')
    assert.match(headers['content-security-policy'], /script-src 'self'/)
  }
  for (const dest of ['document', 'script']) {
    const { body, headers } = await request('/app.js', dest, 200)
    assert.equal(body, 'app')
    assert.equal(headers['referrer-policy'], 'strict-origin-when-cross-origin')
    assert.match(headers['content-security-policy'], /script-src 'self'/)
    assert.match(headers['cache-control'], /max-age=31536000, public, immutable/)
    assert.ok(headers.expires)
  }
  for (const [path, status, expected] of [
    ['/api/missing', 404, { error: 'missing' }], ['/api/missing.js', 404, { error: 'missing' }],
    ['/health', 503, { ready: false }],
  ]) {
    const { body, headers } = await request(path, 'document', status)
    assert.equal(headers['referrer-policy'], 'strict-origin-when-cross-origin')
    assert.match(headers['content-security-policy'], /script-src 'self'/)
    assert.equal(headers['content-type'], 'application/json')
    assert.deepEqual(JSON.parse(body), expected)
  }
  writeFileSync(join(dir, 'index.html'), 'Board')
  assert.equal((await request('/missing', 'document', 200)).body, 'Board')
  assert.equal((await request('/', 'iframe', 200)).body, 'Board')
})
