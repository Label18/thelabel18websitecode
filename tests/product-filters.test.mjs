import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filterProducts, mixByKind } from '../lib/product-filters.ts'

const make = (kind, count) => Array.from({ length: count }, (_, i) => ({ id: `${kind}${i}`, category_id: 'c', sub_category_id: kind }))
const shop = [...make('sarees', 239), ...make('salwars', 70), ...make('blouses', 30), ...make('neck', 63)]
const kinds = (list) => new Set(list.map((p) => p.sub_category_id)).size

test('the shop mixes every kind from the first row to the last screen', () => {
  const mixed = mixByKind(shop)
  assert.equal(new Set(mixed.map((p) => p.id)).size, shop.length)
  assert.equal(kinds(mixed.slice(0, 4)), 4)
  for (const kind of ['sarees', 'salwars', 'blouses', 'neck']) {
    assert.equal(mixed.slice(0, 40).filter((p) => p.sub_category_id === kind).length, 10)
    // Newest first within a kind.
    assert.deepEqual(mixed.filter((p) => p.sub_category_id === kind), shop.filter((p) => p.sub_category_id === kind))
  }
  for (let i = 0; i + 40 <= mixed.length; i += 40) assert.equal(kinds(mixed.slice(i, i + 40)), 4)
})
test('mixing copes with no products and one kind, and other sorts stay as they were', () => {
  assert.deepEqual(mixByKind([]), [])
  assert.deepEqual(mixByKind(shop.slice(0, 50)), shop.slice(0, 50))
  assert.deepEqual(filterProducts(shop, { sort: 'newest' }), shop)
})
