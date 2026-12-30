import test from 'node:test'
import assert from 'node:assert/strict'
import { cartTargets, fetchChosenIds, fetchSuggestionRules, inChosenOrder, mixSuggestions } from '../lib/suggestions.ts'

const RULES = { sarees: ['blouses', 'neck'], blouses: ['sarees', 'neck'], salwars: ['neck'] }
const group = (name, count) => Array.from({ length: count }, (_, i) => ({ id: `${name}${i}` }))

test('a cart gets the matching kinds it does not have yet', () => {
  assert.deepEqual(cartTargets(['sarees'], RULES), ['blouses', 'neck'])
  assert.deepEqual(cartTargets(['sarees', 'blouses', 'sarees'], RULES), ['neck'])
})
test('without a rule the cart gets more of the same kind', () => {
  assert.deepEqual(cartTargets(['neck'], RULES), ['neck'])
  assert.deepEqual(cartTargets(['neck'], {}), ['neck'])
  assert.deepEqual(cartTargets([], RULES), [])
})
test('suggestions take turns between kinds, never repeat, and stop at the limit', () => {
  const mixed = mixSuggestions([group('b', 10), group('n', 1)], 5, 'x')
  assert.equal(mixed.length, 5)
  assert.equal(new Set(mixed.map((p) => p.id)).size, 5)
  assert.equal(mixed.filter((p) => p.id.startsWith('n')).length, 1)
  assert.equal(mixSuggestions([group('b', 2), group('b', 2)], 5, 'x').length, 2)
  assert.deepEqual(mixSuggestions([[], []], 5, 'x'), [])
  assert.deepEqual(mixSuggestions([], 5, 'x'), [])
})
test('one product keeps its suggestions and different products get different ones', () => {
  const pick = (seed) => mixSuggestions([group('b', 23)], 5, seed).map((p) => p.id).join()
  assert.equal(pick('saree-1'), pick('saree-1'))
  assert.ok(new Set(['a', 'b', 'c', 'd', 'e'].map(pick)).size > 1)
})
test('the site works before the rules table exists, but other errors are not hidden', async () => {
  const db = (result) => ({ from: () => ({ select: async () => result }) })
  assert.deepEqual(await fetchSuggestionRules(db({ error: { code: 'PGRST205' } })), {})
  await assert.rejects(fetchSuggestionRules(db({ error: { code: '500' } })))
  assert.deepEqual(await fetchSuggestionRules(db({ data: [{ sub_category_id: 'a', suggested_ids: ['b'] }] })), { a: ['b'] })
})
test('hand-picked products keep their order, never repeat, and skip what is already there', async () => {
  const db = (result) => ({ from: () => ({ select: () => ({ in: async () => result }) }) })
  const data = [{ product_id: 'b', suggested_ids: ['n1', 'a', 'x'] }, { product_id: 'a', suggested_ids: ['x', 'n2'] }]
  assert.deepEqual(await fetchChosenIds(db({ data }), ['a', 'b']), ['x', 'n2', 'n1'])
  assert.deepEqual(await fetchChosenIds(db({ data: [] }), ['a']), [])
  assert.deepEqual(await fetchChosenIds(db({ error: { code: 'PGRST205' } }), ['a']), [])
  await assert.rejects(fetchChosenIds(db({ error: { code: '500' } }), ['a']))
  assert.deepEqual(inChosenOrder([{ id: 'n1' }, { id: 'x' }], ['x', 'n2', 'n1']).map((p) => p.id), ['x', 'n1'])
})
