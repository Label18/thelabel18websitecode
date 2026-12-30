import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServerClient } from '@supabase/ssr'
import { ADMIN_SESSION_COOKIE } from '../lib/supabase/admin-session.ts'

const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url')

// A small browser cookie jar plus a fake Supabase login server.
function browser() {
  const jar = new Map()
  const logouts = []
  const fetch = async (input, init = {}) => {
    const url = new URL(String(input))
    const json = (body, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
    if (url.pathname.endsWith('/token')) {
      const { email } = JSON.parse(init.body)
      const exp = Math.floor(Date.now() / 1000) + 3600
      return json({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: email, email, exp })}.c2ln`, refresh_token: email, token_type: 'bearer', expires_in: 3600, expires_at: exp, user: { id: email, email } })
    }
    if (url.pathname.endsWith('/logout')) { logouts.push(url.searchParams.get('scope')); return json(null, 204) }
    const token = new Headers(init.headers).get('authorization').split(' ')[1]
    const { email } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url'))
    return json({ id: email, email })
  }
  const client = cookieOptions => createServerClient('https://test.supabase.co', 'anon', {
    cookieOptions, global: { fetch },
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: list => list.forEach(({ name, value, options }) => options?.maxAge === 0 ? jar.delete(name) : jar.set(name, value)),
    },
  })
  const emailOf = async options => (await client(options).auth.getUser()).data.user?.email ?? null
  return { logouts, site: () => client(), admin: () => client(ADMIN_SESSION_COOKIE), siteUser: () => emailOf(), adminUser: () => emailOf(ADMIN_SESSION_COOKIE) }
}

async function bothSignedIn() {
  const b = browser()
  await b.site().auth.signInWithPassword({ email: 'customer@example.com', password: 'x' })
  assert.equal(await b.adminUser(), null, 'a website login must not open the admin panel')
  await b.admin().auth.signInWithPassword({ email: 'staff@example.com', password: 'x' })
  assert.equal(await b.siteUser(), 'customer@example.com')
  assert.equal(await b.adminUser(), 'staff@example.com')
  return b
}

test('admin logout keeps the website login', async () => {
  const b = await bothSignedIn()
  const client = b.admin()
  await client.auth.signOut({ scope: 'local' })
  assert.equal(await b.adminUser(), null)
  assert.equal(await b.siteUser(), 'customer@example.com')
  assert.deepEqual(b.logouts, ['local'])
})

test('website logout keeps the admin login', async () => {
  const b = await bothSignedIn()
  await b.site().auth.signOut({ scope: 'local' })
  assert.equal(await b.siteUser(), null)
  assert.equal(await b.adminUser(), 'staff@example.com')
})
