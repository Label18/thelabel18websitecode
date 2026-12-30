import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import * as suggestions from '../lib/suggestions.ts'
import * as preOrders from '../lib/pre-orders.ts'

function load(file, modules) {
  const code = ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const exports = {}
  vm.runInNewContext(code, { exports, console: { error() {} }, require: name => {
    if (!(name in modules)) throw new Error(`Unexpected dependency: ${name}`)
    return modules[name]
  } })
  return exports
}
const variation = (id, visible, price) => ({ id, is_visible: visible, price, stock_quantity: 3, image_urls: ['first.jpg', 'second.jpg'] })
const product = (id, created_at) => ({ id, created_at, name: id, is_visible: true, category_id: 'category', sub_category_id: null, sub_sub_category_id: null,
  category: { is_visible: true }, product_variations: [variation('visible', true, 100), variation('hidden', false, 1)] })
function productsFixture({ fail = false, extra = [] } = {}) {
  const rows = [...extra, product('older', '2026-01-01'), product('newer', '2026-10-31')]
  const db = { from() {
    let items = rows.slice()
    const q = { select() { return q }, eq(k, v) { items = items.filter(row => row[k] === v); return q },
      neq(k, v) { items = items.filter(row => row[k] !== v); return q },
      order(k, { ascending }) { items.sort((a, b) => String(a[k]).localeCompare(String(b[k])) * (ascending ? 1 : -1)); return q },
      limit(n) { items = items.slice(0, n); return q },
      then(resolve, reject) { return Promise.resolve({ data: fail ? null : items, error: fail ? new Error('Catalog unavailable') : null }).then(resolve, reject) },
    }
    return q
  } }
  return load('../lib/supabase/products.ts', { '@/lib/supabase/public': { createPublicClient: () => db }, '@/lib/suggestions': suggestions, '@/lib/pre-orders': preOrders })
}

test('newest catalog order is deterministic and hidden variations never reach product cards', async () => {
  const products = await productsFixture().getProducts({})
  assert.equal(products[0].id, 'newer')
  assert.equal(products[0].minPrice, 100)
  assert.equal(products[0].product_variations.length, 1)
  assert.equal(products[0].product_variations[0].id, 'visible')
  assert.equal(products[0].product_variations[0].image_urls.length, 1)
})
test('related product cards also exclude hidden variants', async () => {
  const products = await productsFixture().getRelatedProducts({ id: 'different', category_id: 'category' })
  assert.equal(products.length, 2)
  assert.ok(products.every(p => p.product_variations.length === 1 && p.minPrice === 100))
})
test('sold out products are never suggested', async () => {
  const soldOut = { ...product('sold-out', '2026-12-01'), product_variations: [{ ...variation('v', true, 50), stock_quantity: 0 }] }
  const store = productsFixture({ extra: [soldOut] })
  assert.equal((await store.getProducts({})).length, 3)
  const related = await store.getRelatedProducts({ id: 'different', category_id: 'category' })
  assert.deepEqual(Array.from(related, p => p.id).sort(), ['newer', 'older'])
})
test('related product fetch failures propagate instead of caching an empty recommendation list', async () => {
  await assert.rejects(productsFixture({ fail: true }).getRelatedProducts({ id: 'x', category_id: 'category' }), /Catalog unavailable/)
  await assert.rejects(productsFixture({ fail: true }).getRelatedProducts({ id: 'x', category_id: 'category', sub_category_id: 'sub' }), /Catalog unavailable/)
})

test('cached category queries accept a legitimate empty catalog but propagate database failures', async () => {
  function categories(error) {
    const result = { data: [], error }
    const q = { select() { return q }, eq() { return q }, order: async () => result }
    return load('../lib/categories.ts', { '@/lib/supabase/client': { createClient: () => ({ from: () => q }) } })
  }
  const empty = await categories(null).getCategoriesTreeOrThrow()
  assert.equal(empty.length, 0)
  await assert.rejects(categories(new Error('Database unavailable')).getCategoriesTreeOrThrow(), /Database unavailable/)
})

test('retired large image URLs redirect to existing compressed files without loops', async () => {
  const nextConfig = load('../next.config.ts', {}).default
  const redirects = await nextConfig.redirects()
  assert.equal(redirects.length, 6)
  for (const redirect of redirects) {
    assert.equal(redirect.permanent, true)
    assert.ok(redirect.destination.endsWith('.webp'))
    assert.ok(existsSync(new URL('../public' + redirect.destination, import.meta.url)))
    assert.equal(redirects.some(other => other.source === redirect.destination), false)
  }
})
test('Complete the Look uses the products chosen for one product before its category rule', async () => {
  const item = (id, sub, stock = 3) => ({ ...product(id, '2026-01-01'), sub_category_id: sub, sub_category: { is_visible: true }, product_variations: [{ ...variation('v', true, 100), stock_quantity: stock }] })
  const tables = {
    products: [item('saree', 'sarees'), item('blouse', 'blouses'), item('necklace', 'neck'), item('gone', 'neck', 0)],
    suggestion_rules: [{ sub_category_id: 'sarees', suggested_ids: ['blouses'] }],
    product_suggestions: [],
  }
  const db = { from(table) {
    let items = tables[table].slice()
    const q = { select: () => q, order: () => q, limit: () => q,
      eq(k, v) { items = items.filter(row => row[k] === v); return q },
      in(k, values) { items = items.filter(row => Array.from(values).includes(row[k])); return q },
      then(resolve, reject) { return Promise.resolve({ data: items, error: null }).then(resolve, reject) } }
    return q
  } }
  const { getMatchingProducts } = load('../lib/supabase/products.ts', { '@/lib/supabase/public': { createPublicClient: () => db }, '@/lib/suggestions': suggestions, '@/lib/pre-orders': preOrders })
  const look = async () => { const r = await getMatchingProducts({ id: 'saree', sub_category_id: 'sarees' }); return Array.from(r, p => p.id) }
  assert.deepEqual(await look(), ['blouse'])
  tables.product_suggestions = [{ product_id: 'saree', suggested_ids: ['gone', 'necklace', 'blouse'] }]
  assert.deepEqual(await look(), ['necklace', 'blouse', 'gone'])
  tables.product_suggestions = [{ product_id: 'saree', suggested_ids: ['gone'] }]
  assert.deepEqual(await look(), ['blouse'])
})
test('pre-order products are listed on their own and can be bought without stock', async () => {
  const made = { ...product('made', '2026-12-01'), is_pre_order: true, product_variations: [{ ...variation('v', true, 50), stock_quantity: 0 }] }
  const products = await productsFixture({ extra: [made] }).getPreOrderProducts()
  assert.deepEqual(Array.from(products, p => [p.id, p.inStock, p.product_variations[0].stock_quantity > 0]), [['made', true, true]])
})
test('pre-order products stay out of the shop and related products until launched', async () => {
  const made = { ...product('made', '2026-12-01'), is_pre_order: true }
  const store = productsFixture({ extra: [made] })
  const ids = list => Array.from(list, p => p.id)
  assert.deepEqual(ids(await store.getProducts({})), ['newer', 'older'])
  assert.equal(ids(await store.getProducts({ includePreOrder: true })).includes('made'), true)
  assert.equal(ids(await store.getRelatedProducts({ id: 'x', category_id: 'category' })).includes('made'), false)
})
