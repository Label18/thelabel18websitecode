import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyOffers, fetchActiveOffers, isOnSale, offerEndText, offerHref, productOffers } from '../lib/offers.ts'

const NOW = new Date('2027-01-10T00:00:00Z')
const offer = (values = {}) => ({ id: 'o1', name: 'Offer', buy_quantity: 1, free_quantity: 1, scope: 'store', category_id: null, sub_category_id: null, product_ids: [], starts_at: '2027-01-01T00:00:00Z', ends_at: null, active: true, created_at: '2027-01-01T00:00:00Z', ...values })
const line = (key, price, quantity = 1, values = {}) => ({ key, productId: key, categoryId: 'clothing', subCategoryId: 'sarees', price, quantity, ...values })
const run = (lines, offers) => applyOffers(lines, offers, NOW)

test('buy 1 get 1 bills the higher price and frees the lower one', () => {
  const r = run([line('low', 2000), line('high', 3000)], [offer()])
  assert.equal(r.discount, 2000)
  assert.deepEqual(r.freeByKey, { low: 1 })
  assert.equal(r.complete, true)
})
test('odd quantities are incomplete and offer one to add or the cheapest to remove', () => {
  const one = run([line('a', 3000)], [offer()])
  assert.equal(one.complete, false)
  assert.equal(one.groups[0].missing, 1)
  assert.deepEqual(one.groups[0].removals, [{ key: 'a', quantity: 1 }])
  const three = run([line('a', 3000), line('c', 1000), line('b', 2000)], [offer()])
  assert.equal(three.discount, 1000)
  assert.equal(three.complete, false)
  assert.deepEqual(three.groups[0].removals, [{ key: 'c', quantity: 1 }])
})
test('removing the suggested items always completes the offer', () => {
  for (const [buy, free] of [[1, 1], [2, 1], [3, 1], [3, 2]]) for (let n = 1; n <= 12; n++) {
    const lines = [line('a', 500, n), line('b', 900, 2)]
    const o = [offer({ buy_quantity: buy, free_quantity: free })]
    const first = run(lines, o)
    for (const r of first.groups[0].removals) lines.find(l => l.key === r.key).quantity -= r.quantity
    const after = run(lines.filter(l => l.quantity > 0), o)
    assert.equal(after.complete, true)
    assert.ok(after.discount >= first.discount)
  }
})
test('across the whole cart the highest prices are billed and the lowest are free', () => {
  const cart = [line('mirror', 1919), line('lines', 1439), line('lavender', 2479), line('pink', 2479)]
  for (const o of [offer(), offer({ free_scope: 'sub_category', free_sub_category_id: 'sarees' })]) {
    const r = run(cart, [o])
    assert.equal(r.discount, 1919 + 1439)
    assert.deepEqual(r.freeByKey, { mirror: 1, lines: 1 })
    // An unfinished set still frees the lowest price, never a middle one.
    assert.deepEqual(run(cart.slice(0, 3), [o]).freeByKey, { lines: 1 })
  }
  const separate = run([line('s1', 3000, 1, SAREE), line('s2', 1000, 1, SAREE), line('b1', 2500, 1, BLOUSE), line('b2', 800, 1, BLOUSE)], [sareeBlouse()])
  assert.deepEqual(separate.freeByKey, { s2: 1, b2: 1 })
  // A bought product that cannot be free stays billed while its free item is missing.
  assert.deepEqual(run([line('s1', 3000, 1, SAREE), line('s2', 500, 1, SAREE), line('b', 800, 1, BLOUSE)], [sareeBlouse()]).freeByKey, { b: 1 })
})
test('buy 2 get 1, buy 3 get 1 and buy 3 get 2 free the cheapest items', () => {
  assert.equal(run([line('a', 3000), line('b', 2000), line('c', 1500)], [offer({ buy_quantity: 2 })]).discount, 1500)
  assert.equal(run([line('a', 4000), line('b', 3000), line('c', 2000), line('d', 1000)], [offer({ buy_quantity: 3 })]).discount, 1000)
  assert.equal(run([line('a', 100, 5)], [offer({ buy_quantity: 3, free_quantity: 2 })]).discount, 200)
})
test('quantity of one product counts as separate items', () => {
  const r = run([line('a', 1000.5, 4)], [offer()])
  assert.equal(r.discount, 2001)
  assert.deepEqual(r.freeByKey, { a: 2 })
})
test('different category offers never pair and other items stay untouched', () => {
  const neck = { categoryId: 'jewellery', subCategoryId: 'neck' }
  const offers = [offer({ id: 's', scope: 'sub_category', sub_category_id: 'sarees' }), offer({ id: 'j', scope: 'category', category_id: 'jewellery' })]
  const r = run([line('s1', 3000), line('s2', 2000), line('n1', 5000, 1, neck), line('n2', 4000, 1, neck), line('salwar', 1500, 1, { subCategoryId: 'salwars' })], offers)
  assert.equal(r.discount, 6000)
  assert.equal(r.complete, true)
  assert.equal(run([line('s1', 3000), line('n1', 5000, 1, neck)], offers).discount, 0)
})
test('selected products beat sub-category, category and store offers', () => {
  const offers = [offer({ id: 'store' }), offer({ id: 'cat', scope: 'category', category_id: 'clothing' }), offer({ id: 'sub', scope: 'sub_category', sub_category_id: 'sarees' }), offer({ id: 'prod', scope: 'products', product_ids: ['a'] })]
  const ids = (l) => run([l], offers).groups[0].offer.id
  assert.equal(ids(line('a', 1)), 'prod')
  assert.equal(ids(line('b', 1)), 'sub')
  assert.equal(ids(line('c', 1, 1, { subCategoryId: 'x' })), 'cat')
  assert.equal(ids(line('d', 1, 1, { subCategoryId: null, categoryId: 'y' })), 'store')
})
test('switched off, future and expired offers do nothing', () => {
  for (const values of [{ active: false }, { starts_at: '2027-02-01T00:00:00Z' }, { ends_at: '2027-01-09T00:00:00Z' }]) {
    const r = run([line('a', 100)], [offer(values)])
    assert.equal(r.discount, 0)
    assert.equal(r.complete, true)
  }
})
test('a missing offers table means no offers, but other failures are not hidden', async () => {
  const db = (code) => ({ from: () => ({ select: () => ({ eq: async () => ({ data: null, error: { code } }) }) }) })
  assert.deepEqual(await fetchActiveOffers(db('PGRST205')), [])
  await assert.rejects(fetchActiveOffers(db('500')))
})
test('offers link shoppers to matching products', () => {
  assert.equal(offerHref(offer()), '/shop')
  assert.equal(offerHref(offer({ scope: 'sub_category', category_id: 'c', sub_category_id: 's' })), '/offers/o1')
  assert.equal(offerHref(offer({ scope: 'products' })), '/offers/o1')
})

const SAREE = { subCategoryId: 'sarees' }, BLOUSE = { subCategoryId: 'blouses' }, NECK = { categoryId: 'jewellery', subCategoryId: 'neck' }
const sareeBlouse = (values = {}) => offer({ scope: 'sub_category', category_id: 'clothing', sub_category_id: 'sarees', free_scope: 'sub_category', free_category_id: 'clothing', free_sub_category_id: 'blouses', ...values })

test('buy from one selection, free from another', () => {
  const r = run([line('s', 3000, 1, SAREE), line('b', 800, 1, BLOUSE)], [sareeBlouse()])
  assert.equal(r.discount, 800)
  assert.deepEqual(r.freeByKey, { b: 1 })
  assert.equal(r.complete, true)
})
test('a bought item without its free item asks for one from the free selection', () => {
  const g = run([line('s', 3000, 1, SAREE)], [sareeBlouse()]).groups[0]
  assert.deepEqual([g.missing, g.missingFree, g.removals], [1, 1, [{ key: 's', quantity: 1 }]])
  const two = run([line('s', 3000, 1, SAREE)], [sareeBlouse({ buy_quantity: 2 })]).groups[0]
  assert.deepEqual([two.missing, two.missingFree], [2, 1])
})
test('free-selection items bought alone or in excess are billed, never blocked', () => {
  const alone = run([line('b', 800, 3, BLOUSE)], [sareeBlouse()])
  assert.deepEqual([alone.complete, alone.discount], [true, 0])
  const extra = run([line('s', 3000, 1, SAREE), line('b', 800, 1, BLOUSE), line('c', 500, 1, BLOUSE)], [sareeBlouse()])
  assert.deepEqual([extra.complete, extra.discount], [true, 500])
})
test('the higher price is billed even when the free item costs more', () => {
  assert.equal(run([line('s', 1000, 1, SAREE), line('b', 2500, 1, BLOUSE)], [sareeBlouse()]).discount, 1000)
})
test('selections may overlap, such as buy sarees and get anything free', () => {
  const o = [sareeBlouse({ free_scope: 'store' })]
  assert.equal(run([line('s', 3000, 2, SAREE)], o).discount, 3000)
  assert.equal(run([line('s', 3000, 1, SAREE), line('n', 900, 1, NECK)], o).discount, 900)
  assert.equal(run([line('n', 900, 1, NECK)], o).complete, true)
})
test('free items are borrowed from another offer only when needed', () => {
  const blouses = offer({ id: 'b', scope: 'sub_category', sub_category_id: 'blouses' })
  assert.equal(run([line('s', 3000, 1, SAREE), line('b1', 800, 1, BLOUSE)], [sareeBlouse(), blouses]).complete, true)
  assert.equal(run([line('b1', 800, 2, BLOUSE)], [sareeBlouse(), blouses]).discount, 800)
})
test('adding or removing what is suggested always completes a separate free offer', () => {
  for (const [buy, free] of [[1, 1], [2, 1], [3, 1], [3, 2]]) for (const free_scope of ['sub_category', 'store', 'category'])
    for (let s = 1; s <= 7; s++) for (let b = 0; b <= 4; b++) {
      const o = [sareeBlouse({ buy_quantity: buy, free_quantity: free, free_scope })]
      const lines = [line('s', 900, s, SAREE), line('b', 500, b, BLOUSE)].filter(l => l.quantity)
      const first = run(lines, o), g = first.groups[0]
      const added = run([...lines, line('s2', 700, g.missing - g.missingFree, SAREE), line('b2', 400, g.missingFree, BLOUSE)], o)
      assert.equal(added.complete, true)
      const left = lines.map(l => ({ ...l, quantity: l.quantity - (g.removals.find(r => r.key === l.key)?.quantity ?? 0) })).filter(l => l.quantity)
      const after = run(left, o)
      assert.equal(after.complete, true)
      assert.ok(after.discount >= first.discount)
    }
})
test('offers link to the free selection', () => {
  assert.equal(offerHref(sareeBlouse(), 'free'), '/offers/o1?show=free')
  assert.equal(offerHref(sareeBlouse({ free_scope: 'products', free_product_ids: ['x'] }), 'free'), '/offers/o1?show=free')
  assert.equal(offerHref(offer({ scope: 'category', category_id: 'c' }), 'free'), '/offers/o1')
  assert.equal(offerHref(sareeBlouse({ scope: 'store' }), 'free'), '/offers/o1?show=free')
})
test('the sale reminder covers bought and free items only while an offer runs', () => {
  const saree = { productId: 's', categoryId: 'clothing', subCategoryId: 'sarees' }
  const ring = { productId: 'r', categoryId: 'jewellery', subCategoryId: 'rings' }
  const onSale = (product, values) => isOnSale(product, [offer(values)], NOW)
  assert.equal(isOnSale(saree, [], NOW), false)
  assert.equal(onSale(ring), true)
  assert.equal(onSale(saree, { scope: 'category', category_id: 'clothing' }), true)
  assert.equal(onSale(ring, { scope: 'category', category_id: 'clothing' }), false)
  assert.equal(onSale(ring, { scope: 'category', category_id: 'clothing', free_scope: 'products', free_product_ids: ['r'] }), true)
  assert.equal(onSale(saree, { active: false }), false)
  assert.equal(onSale(saree, { starts_at: '2027-02-01T00:00:00Z' }), false)
  assert.equal(onSale(saree, { ends_at: '2027-01-09T00:00:00Z' }), false)
})
test('each offer lists its own free items, and they add up to its discount', () => {
  const lines = [line('a', 3000), line('b', 1000, 3), line('r', 900), line('q', 500, 2, { categoryId: 'jewellery' }), line('z', 700, 1, { categoryId: 'jewellery' })]
  const r = run(lines, [offer({ id: 'c', scope: 'category', category_id: 'clothing', buy_quantity: 4 }), offer({ id: 'j', scope: 'category', category_id: 'jewellery', buy_quantity: 2 })])
  const freeOf = id => r.groups.find(g => g.offer.id === id).free
  assert.deepEqual(freeOf('c'), [{ key: 'r', quantity: 1 }])
  assert.deepEqual(freeOf('j'), [{ key: 'q', quantity: 1 }])
  for (const g of r.groups) assert.equal(g.free.reduce((sum, f) => sum + f.quantity * lines.find(l => l.key === f.key).price, 0), g.discount)
})
test('the sale end is counted in Indian calendar days', () => {
  const text = (ends_at, now) => offerEndText({ ends_at }, new Date(now))
  assert.equal(text(null, '2026-12-29T09:00:00Z'), null)
  assert.equal(text('2027-01-07T08:54:00Z', '2026-12-29T09:00:00Z'), 'Ends in 9 days (7 January)')
  assert.equal(text('2027-01-07T08:54:00Z', '2027-01-07T01:00:00Z'), 'Ends today')
  // 19:00 UTC is already the next day in India.
  assert.equal(text('2027-01-07T08:54:00Z', '2027-01-05T19:00:00Z'), 'Ends tomorrow')
  assert.equal(text('2027-01-07T08:54:00Z', '2027-01-06T19:00:00Z'), 'Ends today')
})
test('two bought products without a free item ask for two free items', () => {
  const g = run([line('s1', 3000, 1, SAREE), line('s2', 2000, 1, SAREE)], [sareeBlouse()]).groups[0]
  assert.deepEqual([g.missing, g.missingFree], [2, 2])
})
test('free items without a bought product give a hint but never block the order', () => {
  const r = run([line('b', 800, 2, BLOUSE)], [sareeBlouse()])
  assert.deepEqual([r.unused.map((o) => o.id), r.complete, r.discount], [['o1'], true, 0])
  assert.deepEqual(run([line('n', 800, 1, NECK)], [sareeBlouse()]).unused, [])
  assert.deepEqual(run([line('s', 3000, 1, SAREE), line('b', 800, 3, BLOUSE)], [sareeBlouse()]).unused, [])
})
test('the notice counts quantities as products, and free items already chosen', () => {
  const counts = (lines, values) => { const g = run(lines, [sareeBlouse(values)]).groups[0]; return [g.bought, g.chosenFree, g.missing - g.missingFree, g.missingFree] }
  assert.deepEqual(counts([line('s1', 2319, 1, SAREE), line('s2', 3079, 2, SAREE)]), [3, 0, 0, 3])
  assert.deepEqual(counts([line('s', 3079, 3, SAREE), line('b', 500, 1, BLOUSE)]), [3, 1, 0, 2])
  assert.deepEqual(counts([line('s', 3079, 3, SAREE)], { buy_quantity: 2 }), [3, 0, 1, 2])
  const same = run([line('a', 900, 3)], [offer()]).groups[0]
  assert.deepEqual([same.bought, same.chosenFree, same.missing], [3, 0, 1])
})
test('a product shows the offers it can be free in, then the one it is bought in', () => {
  const p = { productId: 'r', categoryId: 'jewellery', subCategoryId: 'rings' }
  const show = (offers, product = p) => productOffers(product, offers, NOW).map(o => [o.offer.id, o.free])
  const store = offer({ id: 'store' })
  const rings = offer({ id: 'rings', scope: 'sub_category', sub_category_id: 'rings', buy_quantity: 2 })
  const gift = offer({ id: 'gift', scope: 'category', category_id: 'clothing', free_scope: 'products', free_product_ids: ['r'] })
  const both = offer({ id: 'both', free_scope: 'products', free_product_ids: ['r'] })
  assert.deepEqual(show([store]), [['store', false]])
  assert.deepEqual(show([store, rings]), [['rings', false]])
  assert.deepEqual(show([store, gift]), [['gift', true], ['store', false]])
  assert.deepEqual(show([both]), [['both', true]])
  assert.deepEqual(show([both], { ...p, productId: 'x' }), [['both', false]])
  assert.deepEqual(show([gift], { ...p, productId: 'x' }), [])
  assert.deepEqual(show([offer({ active: false }), offer({ ends_at: '2027-01-09T00:00:00Z' })]), [])
})
test('one offer can cover several categories to buy from and several sub-categories to choose free from', () => {
  const values = { scope: 'category', category_id: 'clothing', category_ids: ['clothing', 'bags'], free_scope: 'sub_category', free_sub_category_id: 'rings', free_sub_category_ids: ['rings', 'chains'] }
  const at = (key, price, categoryId, subCategoryId) => line(key, price, 1, { categoryId, subCategoryId })
  const cart = [at('dress', 3000, 'clothing', 'sarees'), at('bag', 2000, 'bags', 'totes'), at('ring', 500, 'jewellery', 'rings'), at('chain', 300, 'jewellery', 'chains')]
  const r = run(cart, [offer(values)])
  assert.deepEqual([r.discount, r.complete, r.freeByKey], [800, true, { ring: 1, chain: 1 }])
  // A sub-category that was not chosen is never free.
  const other = run([cart[0], at('anklet', 200, 'jewellery', 'anklets')], [offer(values)])
  assert.deepEqual([other.discount, other.groups[0].missingFree], [0, 1])
  // Offers saved before the lists existed use their single category.
  assert.equal(run(cart.slice(0, 2), [offer({ ...values, category_ids: [], free_scope: 'same' })]).groups[0].bought, 1)
})
