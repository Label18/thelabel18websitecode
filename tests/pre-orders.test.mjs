import test from 'node:test'
import assert from 'node:assert/strict'
import { orderableStock, preOrderSendBy, withPreOrderStock } from '../lib/pre-orders.ts'

test('30 working days skip Sundays and use the Indian date', () => {
  // Tuesday 29 December 2026 + 30 working days (five Sundays between)
  assert.equal(preOrderSendBy('2026-12-29T09:00:00Z'), '2027-02-02')
  // 19:00 UTC on Monday is already Tuesday in India
  assert.equal(preOrderSendBy('2026-12-28T19:00:00Z'), '2027-02-02')
  for (let day = 1; day <= 14; day++) {
    const start = `2027-03-${String(day).padStart(2, '0')}`, end = preOrderSendBy(`${start}T06:00:00Z`)
    assert.notEqual(new Date(end).getUTCDay(), 0)
    let working = 0
    for (let t = Date.parse(start) + 864e5; t <= Date.parse(end); t += 864e5) if (new Date(t).getUTCDay() !== 0) working++
    assert.equal(working, 30)
  }
})
test('only pre-order products ignore stock', () => {
  assert.equal(orderableStock(0, false), 0)
  assert.equal(orderableStock(null, null), 0)
  assert.equal(orderableStock(3, undefined), 3)
  assert.ok(orderableStock(0, true) > 0)
  assert.deepEqual(withPreOrderStock([{ stock_quantity: 0 }], false), [{ stock_quantity: 0 }])
  assert.ok(withPreOrderStock([{ stock_quantity: 0 }], true)[0].stock_quantity > 0)
})
