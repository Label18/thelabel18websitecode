import { test } from 'node:test'
import assert from 'node:assert/strict'
import { couponDiscount, couponInputProblems, couponProblem, couponTitle, listedCoupons, minOrderProblem } from '../lib/coupons.ts'

const NOW = new Date('2027-01-10T00:00:00Z')
const coupon = (values = {}) => ({ code: 'SAVE', discount_type: 'fixed', discount_value: 500, max_discount_amount: null, min_order_value: 0, is_active: true, valid_from: null, valid_until: null, usage_limit: null, used_count: 0, ...values })

test('a coupon says why it cannot be used', () => {
  const why = (values) => couponProblem(coupon(values), NOW)
  assert.equal(why(), null)
  assert.equal(couponProblem(null, NOW), 'This coupon code is not valid.')
  assert.equal(why({ is_active: false }), 'This coupon code is not valid.')
  assert.equal(why({ valid_from: '2027-01-13T20:00:00Z' }), 'This coupon starts on 14 January 2027.')
  assert.equal(why({ valid_until: '2027-01-09T00:00:00Z' }), 'This coupon has expired.')
  assert.equal(why({ usage_limit: 1, used_count: 1 }), 'This coupon has already been fully used.')
})
test('the lowest order amount is explained', () => {
  assert.equal(minOrderProblem(coupon({ min_order_value: 15000 }), 14000), 'SAVE needs an order of ₹15,000 or more. Add ₹1,000 more to use it.')
  assert.equal(minOrderProblem(coupon({ min_order_value: 15000 }), 15000), null)
})
test('the discount follows its limit and never passes the order amount', () => {
  assert.equal(couponDiscount(coupon(), 2000), 500)
  assert.equal(couponDiscount(coupon(), 300), 300)
  assert.equal(couponDiscount(coupon({ discount_type: 'percentage', discount_value: 10 }), 2479), 248)
  assert.equal(couponDiscount(coupon({ discount_type: 'percentage', discount_value: 100, max_discount_amount: 3639 }), 5000), 3639)
  assert.equal(couponDiscount(coupon({ discount_type: 'percentage', discount_value: 100 }), 999.5), 999.5)
})
test('customers see the coupons they can use, smallest order first, then the ones starting later', () => {
  const rows = [
    coupon({ code: 'BIG', min_order_value: 20000 }), coupon({ code: 'SMALL', min_order_value: 5000 }),
    coupon({ code: 'SOON', valid_from: '2027-01-14T10:00:00Z' }), coupon({ code: 'PRIVATE', usage_limit: 1 }),
    coupon({ code: 'OFF', is_active: false }), coupon({ code: 'OLD', valid_until: '2027-01-01T00:00:00Z' }),
    coupon({ code: 'USED', usage_limit: 5, used_count: 5 }),
  ]
  const list = listedCoupons(rows, NOW)
  assert.deepEqual(list.map((c) => [c.code, c.startsOn]), [['SMALL', null], ['BIG', null], ['SOON', '14 January 2027']])
  assert.equal('usage_limit' in list[0], false)
  assert.equal(couponTitle(rows[0]), '₹500 off')
  assert.equal(couponTitle(coupon({ discount_type: 'percentage', discount_value: 10, max_discount_amount: 1000 })), '10% off, up to ₹1,000')
})
test('customers see when a coupon ends', () => {
  const ends = (valid_until) => listedCoupons([coupon({ valid_until })], NOW)[0].ends
  assert.equal(ends(null), null)
  assert.equal(ends('2027-01-10T10:00:00Z'), 'Expires today')
  assert.equal(ends('2027-01-12T10:00:00Z'), 'Expires in 2 days')
  assert.equal(ends('2027-07-14T10:00:00Z'), 'Valid till 14 July 2027')
  assert.equal('description' in listedCoupons([coupon({ description: 'secret note' })], NOW)[0], false)
})
test('a coupon is saved only when every compulsory field makes sense', () => {
  const good = { code: 'SAVE500', description: '', discount_type: 'fixed', discount_value: 500, max_discount_amount: null, min_order_value: 5000, usage_limit: null, valid_from: '2027-01-01T00:00:00Z', valid_until: null, show_in_list: true }
  const keys = (values) => Object.keys(couponInputProblems({ ...good, ...values }))
  assert.deepEqual(keys({}), [])
  assert.deepEqual(keys({ code: '', discount_value: 0, valid_from: '' }), ['code', 'value', 'from'])
  assert.deepEqual(keys({ code: 'A B' }), ['code'])
  assert.deepEqual(keys({ discount_type: 'percentage', discount_value: 101 }), ['value'])
  assert.deepEqual(keys({ discount_value: '500' }), ['value'])
  assert.deepEqual(keys({ min_order_value: 400 }), ['min'])
  assert.deepEqual(keys({ usage_limit: 1.5 }), ['limit'])
  assert.deepEqual(keys({ valid_until: '2026-01-01T00:00:00Z' }), ['until'])
})
test('the admin chooses which coupons are in the list', () => {
  const codes = (...rows) => listedCoupons(rows, NOW).map((c) => c.code)
  assert.deepEqual(codes(coupon({ code: 'YES', show_in_list: true }), coupon({ code: 'NO', show_in_list: false })), ['YES'])
  assert.deepEqual(codes(coupon({ code: 'ONCE', usage_limit: 1, show_in_list: true })), ['ONCE'])
  // Before the column exists.
  assert.deepEqual(codes(coupon({ code: 'ONCE', usage_limit: 1 }), coupon({ code: 'MANY', usage_limit: 100 })), ['MANY'])
  // A private code still works when typed.
  assert.equal(couponProblem(coupon({ show_in_list: false }), NOW), null)
})
