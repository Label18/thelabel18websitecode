import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import sharp from 'sharp'
import ts from 'typescript'
import * as banners from '../lib/banners.ts'

const { BANNER_IMAGES, DEFAULT_BANNERS, fetchBanners, imageAdvice, isBannerLink } = banners

function load(file, modules) {
  const code = ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
  const exports = {}
  vm.runInNewContext(code, { exports, console: { error() {} }, Buffer, File, FormData, crypto, require: name => {
    if (!(name in modules)) throw new Error(`Unexpected dependency: ${name}`)
    return modules[name]
  } })
  return exports
}
const { optimizeBanner } = load('../app/admin/banners/optimize.ts', { 'server-only': {}, sharp, '@/lib/banners': banners })

const photo = async (width, height) => new File([await sharp({ create: { width, height, channels: 3, background: '#a33', noise: { type: 'gaussian', mean: 128, sigma: 40 } } }).jpeg().toBuffer()], 'p.jpg', { type: 'image/jpeg' })

test('banner photos become light WebP files that are never enlarged', async () => {
  const [big, small, phone] = await Promise.all([
    photo(4000, 2000).then(f => optimizeBanner(f, 'desktop')), photo(800, 400).then(f => optimizeBanner(f, 'desktop')), photo(3000, 4000).then(f => optimizeBanner(f, 'mobile')),
  ])
  assert.deepEqual([big.info.width, big.info.height], [2400, 1200])
  assert.deepEqual([small.info.width, small.info.height], [800, 400])
  assert.deepEqual([phone.info.width, phone.info.height], [1080, 1440])
  for (const { data, info } of [big, small, phone]) {
    assert.equal((await sharp(data).metadata()).format, 'webp')
    assert.equal(data.length, info.bytes)
  }
  await assert.rejects(optimizeBanner(new File(['not a photo'], 'x.jpg'), 'desktop'))
})
test('advice only appears for blurry or badly shaped photos', () => {
  for (const kind of ['desktop', 'mobile']) assert.equal(imageAdvice(kind, BANNER_IMAGES[kind]), null)
  assert.equal(imageAdvice('desktop', { width: 2560, height: 1440 }), null)
  assert.match(imageAdvice('desktop', { width: 900, height: 375 }), /blurry/)
  assert.match(imageAdvice('desktop', { width: 2000, height: 3000 }), /taller/)
  assert.match(imageAdvice('mobile', { width: 2400, height: 1000 }), /wider/)
})
test('buttons only open pages of the shop or https addresses', () => {
  for (const link of ['/shop', '/categories/a/b', 'https://instagram.com/x']) assert.equal(isBannerLink(link), true, link)
  for (const link of ['', 'shop', '//evil.com', '/\\evil.com', 'javascript:alert(1)', 'http://a.com', 'https://']) assert.equal(isBannerLink(link), false, link)
})

// A tiny database and file store, enough for the banner actions.
function fixture(rows = []) {
  const files = [], removed = []
  const query = () => {
    const filters = []; let action = 'select', values, one = false, head = false
    const api = {
      select: (_, o) => { head = !!o?.head; return api }, order: () => api, limit: () => api,
      eq: (k, v) => { filters.push(r => r[k] === v); return api }, neq: (k, v) => { filters.push(r => r[k] !== v); return api },
      update: v => { action = 'update'; values = v; return api }, insert: v => { action = 'insert'; values = v; return api }, delete: () => { action = 'delete'; return api },
      single: () => { one = true; return api }, maybeSingle: () => { one = true; return api },
      then: resolve => {
        const found = rows.filter(r => filters.every(f => f(r))).sort((a, b) => a.position - b.position)
        if (action === 'update') found.forEach(r => Object.assign(r, values))
        if (action === 'insert') { rows.push({ id: 'new', ...values }); return resolve({ data: { id: 'new' }, error: null }) }
        if (action === 'delete') found.forEach(r => rows.splice(rows.indexOf(r), 1))
        resolve(head ? { count: found.length, error: null } : { data: structuredClone(one ? found.at(-1) ?? null : found), error: null })
      },
    }
    return api
  }
  const db = { from: query, storage: { from: () => ({
    upload: async path => { files.push(path); return { error: null } }, remove: async paths => { removed.push(...paths); return { error: null } },
    getPublicUrl: path => ({ data: { publicUrl: `https://x/storage/v1/object/public/home-banners/${path}` } }),
  }) } }
  const actions = load('../app/admin/banners/actions.ts', {
    'next/cache': { revalidatePath() {} }, '@/lib/admin-access': { requireAdminPath: async () => db }, '@/lib/banners': banners,
    './optimize': { optimizeBanner: async () => ({ data: Buffer.from('x'), info: { width: 1, height: 1, bytes: 1 } }) },
  })
  return { ...actions, rows, files, removed }
}
const ID = n => `00000000-0000-4000-8000-00000000000${n}`
const row = (n, values = {}) => ({ id: ID(n), title: `T${n}`, position: n, is_visible: true, desktop_image: '/built-in.webp', mobile_image: null, ...values })
const form = values => { const f = new FormData(); for (const [k, v] of Object.entries({ title: 'Sale', is_visible: 'true', mobile_focus: '50', ...values })) f.set(k, v); return f }
const file = new File(['x'], 'a.jpg')

test('saving a banner checks the compulsory fields and links before uploading', async () => {
  const f = fixture([row(1)])
  for (const [values, message] of [[{ title: ' ', desktop_file: file }, /title/], [{}, /computer image/], [{ desktop_file: file, button1_text: 'GO', button1_link: '//evil.com' }, /button 1/], [{ desktop_file: file, title: 'x'.repeat(41) }, /40/]]) {
    assert.match((await f.saveBanner(form(values))).error, message)
  }
  assert.equal(f.files.length, 0)
  assert.equal((await f.saveBanner(form({ desktop_file: file, button1_text: 'GO', button1_link: '/shop' }))).ok, true)
  assert.deepEqual([f.rows[1].title, f.rows[1].position, f.rows[1].button1_link, f.rows[1].button2_link], ['Sale', 2, '/shop', null])
})
test('a replaced photo is deleted, but the images that come with the website are not', async () => {
  const f = fixture([row(1), row(2, { desktop_image: 'https://x/storage/v1/object/public/home-banners/old.webp', mobile_image: 'https://x/storage/v1/object/public/home-banners/oldm.webp' })])
  await f.saveBanner(form({ id: ID(1), desktop_file: file }))
  assert.deepEqual(f.removed, [])
  await f.saveBanner(form({ id: ID(2) })) // text only: photos stay
  assert.deepEqual(f.removed, [])
  await f.saveBanner(form({ id: ID(2), desktop_file: file, remove_mobile: 'true' }))
  assert.deepEqual(f.removed, ['old.webp', 'oldm.webp'])
  assert.equal(f.rows[1].mobile_image, null)
})
test('the last showing banner cannot be hidden or deleted, and banners can be reordered', async () => {
  const f = fixture([row(1), row(2, { is_visible: false }), row(3, { is_visible: false })])
  for (const result of [await f.setBannerVisible(ID(1), false), await f.deleteBanner(ID(1)), await f.saveBanner(form({ id: ID(1), is_visible: 'false' }))]) assert.match(result.error, /At least one/)
  await f.moveBanner(ID(3), -1)
  assert.deepEqual([...f.rows].sort((a, b) => a.position - b.position).map(r => r.title), ['T1', 'T3', 'T2'])
  await f.setBannerVisible(ID(2), true)
  assert.equal((await f.deleteBanner(ID(1))).ok, true)
})
test('the website keeps its own banners until the table exists, and never caches a failed request', async () => {
  const db = result => { const q = { select: () => q, eq: () => q, order: () => q, then: r => r(result) }; return { from: () => q } }
  assert.equal(await fetchBanners(db({ data: null, error: { code: 'PGRST205' } })), DEFAULT_BANNERS)
  assert.equal(await fetchBanners(db({ data: [], error: null })), DEFAULT_BANNERS)
  assert.deepEqual(await fetchBanners(db({ data: [{ id: 'a' }], error: null })), [{ id: 'a' }])
  await assert.rejects(async () => { throw await fetchBanners(db({ data: null, error: { code: '500' } })).catch(e => new Error(e.code)) })
})
