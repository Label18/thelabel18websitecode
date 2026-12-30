import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import * as pricing from '../lib/shipping-pricing.ts'
import * as offersLib from '../lib/offers.ts'
import * as coupons from '../lib/coupons.ts'
import * as preOrders from '../lib/pre-orders.ts'
const code = ts.transpileModule(readFileSync(new URL('../app/(site)/checkout/actions.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
function fixture({ fee = 75, discount = 100, ownAddress = true, cart, offers = [], coupon = {} } = {}) {
  const inserted = [], payments = [], orderItems = []
  const tables = {
    addresses: [{ id: 'addr', user_id: ownAddress ? 'user' : 'someone-else', full_name: 'Customer', phone: '9886812345', line1: 'Street', city: 'Bengaluru', state: 'Karnataka', postal_code: '560001', country: 'India' }],
    offers,
    cart_items: cart ?? [{ user_id: 'user', product_id: 'product', variation_id: 'variation', quantity: 1, products: { name: 'Product' }, product_variations: { price: 1000, stock_quantity: 2 } }],
    coupons: [{ code: 'SAVE', is_active: true, discount_type: 'fixed', discount_value: discount, ...coupon }],
  }
  const db = { from(table) {
    let rows = tables[table] ?? []
    const q = { select() { return q }, eq(k, v) { rows = rows.filter(r => r[k] === v); return q },
      insert(values) { if (table === 'orders') inserted.push(values); if (table === 'order_items') orderItems.push(...values); rows = [{ id: 'new-order' }]; return q },
      update() { return q }, delete() { return q },
      async single() { return { data: rows[0] ?? null, error: null } },
      async maybeSingle() { return { data: rows[0] ?? null, error: null } },
      then(resolve, reject) { return Promise.resolve({ data: rows, error: null }).then(resolve, reject) },
    }
    return q
  } }
  const exports = {}
  const modules = {
    'next/cache': { revalidatePath() {} },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'user' } } }) } }) },
    '@/lib/supabase/admin': { getAdminSupabase: () => db },
    '@/lib/shipping-rates': { shippingChargeForAddress: async () => fee },
    '@/lib/shipping-pricing': pricing,
    '@/lib/offers': offersLib,
    '@/lib/pre-orders': preOrders,
    '@/lib/coupons': coupons,
    '@/lib/payment-reconciliation': { reconcileOrderPayment: async () => ({ status: 'pending' }) },
    '@/lib/order-payments': { finalizePaidOrder: async () => { throw new Error('Shipping must still be paid even with a free-products coupon') } },
    '@/lib/razorpay': { toPaise: value => Math.round(value * 100), getRazorpayKeyId: () => 'test-key',
      createRazorpayOrder: async args => { payments.push(args); return { id: 'payment-order', amount: args.amount, currency: 'INR' } } },
  }
  vm.runInNewContext(code, { exports, console: { error() {} }, require: name => {
    if (!(name in modules)) throw new Error(name)
    return modules[name]
  } })
  return { checkout: exports.startCheckoutAction, quote: exports.quoteShippingAction, inserted, payments, orderItems }
}

test('checkout persists shipping and charges the exact discounted total including delivery', async () => {
  const f = fixture()
  const result = await f.checkout({ addressId: 'addr', appliedCoupon: 'SAVE', expectedShippingAmount: 75 })
  assert.equal(result.ok, true)
  assert.equal(f.inserted[0].shipping_amount, 75)
  assert.equal(f.inserted[0].total, 975)
  assert.equal(f.payments[0].amount, 97500)
})
test('a browser cannot lower the server shipping fee or pay a stale quote', async () => {
  for (const amount of [0, 50, undefined]) {
    const f = fixture()
    assert.equal((await f.checkout({ addressId: 'addr', expectedShippingAmount: amount })).ok, false)
    assert.equal(f.inserted.length, 0)
    assert.equal(f.payments.length, 0)
  }
})
test('full product discounts do not remove the shipping charge', async () => {
  const f = fixture({ discount: 1000 })
  const result = await f.checkout({ addressId: 'addr', appliedCoupon: 'SAVE', expectedShippingAmount: 75 })
  assert.equal(result.ok, true)
  assert.equal(f.payments[0].amount, 7500)
})
test('shipping quotes and checkout cannot use another customer address', async () => {
  const f = fixture({ ownAddress: false })
  assert.equal((await f.quote('addr')).ok, false)
  assert.equal((await f.checkout({ addressId: 'addr', expectedShippingAmount: 75 })).ok, false)
  assert.equal(f.inserted.length, 0)
})

const bogo = { id: 'offer', name: 'Sale', buy_quantity: 1, free_quantity: 1, scope: 'category', category_id: 'clothing', sub_category_id: null, product_ids: [], starts_at: '2020-01-01T00:00:00Z', ends_at: null, active: true, created_at: '2020-01-01T00:00:00Z' }
const item = (id, price, quantity = 1) => ({ user_id: 'user', product_id: id, variation_id: id, quantity, products: { name: id, category_id: 'clothing', sub_category_id: null }, product_variations: { price, stock_quantity: 9 } })

test('an offer bills the higher price, saves the discount and records its name', async () => {
  const f = fixture({ offers: [bogo], cart: [item('low', 2000), item('high', 3000)] })
  const result = await f.checkout({ addressId: 'addr', expectedShippingAmount: 75, expectedOfferDiscount: 2000 })
  assert.equal(result.ok, true)
  assert.equal(f.inserted[0].subtotal, 5000)
  assert.equal(f.inserted[0].discount_amount, 2000)
  assert.equal(f.inserted[0].offer_label, 'Buy 1 Get 1 Free')
  assert.equal(f.payments[0].amount, 307500)
})
test('browser-made discounts are all refused', async () => {
  const cases = [
    [[item('a', 2000)], { expectedOfferDiscount: 2000 }],
    [[item('a', 2000, 3)], { expectedOfferDiscount: 4000 }],
    [[item('a', 2000, 2)], { expectedOfferDiscount: 3999 }],
    [[item('a', 2000, 2)], {}],
  ]
  for (const [cart, input] of cases) {
    const f = fixture({ offers: [bogo], cart })
    assert.equal((await f.checkout({ addressId: 'addr', expectedShippingAmount: 75, ...input })).ok, false)
    assert.equal(f.inserted.length, 0)
    assert.equal(f.payments.length, 0)
  }
})

test('a pre-order can be bought with no stock and is remembered on the order; normal items still need stock', async () => {
  const cart = (preOrder, quantity = 2) => [{ ...item('made', 3000, quantity), products: { name: 'made', category_id: null, sub_category_id: null, is_pre_order: preOrder }, product_variations: { price: 3000, stock_quantity: 0 } }]
  const f = fixture({ cart: [...cart(true), item('normal', 1000)] })
  assert.equal((await f.checkout({ addressId: 'addr', expectedShippingAmount: 75 })).ok, true)
  assert.equal(f.payments[0].amount, 707500)
  assert.deepEqual(f.orderItems.map(row => row.is_pre_order), [true, false])

  const soldOut = fixture({ cart: cart(false) })
  assert.match((await soldOut.checkout({ addressId: 'addr', expectedShippingAmount: 75 })).error, /only has 0/)
  assert.equal(soldOut.inserted.length, 0)
  assert.match((await fixture({ cart: cart(true, 100) }).checkout({ addressId: 'addr', expectedShippingAmount: 75 })).error, /pre-order up to 99/)

  // Without a pre-order the new column is never written, so checkout works before it exists.
  const plain = fixture()
  await plain.checkout({ addressId: 'addr', expectedShippingAmount: 75 })
  assert.equal('is_pre_order' in plain.orderItems[0], false)
})

test('an unfinished offer never stops checkout: the customer pays the normal price for the extra items', async () => {
  const pay = async (cart, input, offers = [bogo]) => {
    const f = fixture({ offers, cart })
    return [(await f.checkout({ addressId: 'addr', expectedShippingAmount: 75, ...input })).ok, f.payments[0]?.amount]
  }
  assert.deepEqual(await pay([item('a', 2000)], {}), [true, 207500])
  // One finished set keeps its free item; the third product is billed.
  assert.deepEqual(await pay([item('a', 2000, 3)], { expectedOfferDiscount: 2000 }), [true, 407500])
  // An unfinished set never gives a discount, and a coupon works when no offer discount is used.
  assert.deepEqual(await pay([item('a', 2000)], { expectedOfferDiscount: 2000 }), [false, undefined])
  assert.deepEqual(await pay([item('a', 2000)], { appliedCoupon: 'SAVE' }), [true, 197500])
})

test('payment refuses a coupon whose discount is not the one shown to the customer', async () => {
  const pay = async (expectedCouponDiscount) => {
    const f = fixture()
    const result = await f.checkout({ addressId: 'addr', appliedCoupon: 'save', expectedShippingAmount: 75, expectedCouponDiscount })
    return [result.ok, f.payments[0]?.amount]
  }
  assert.deepEqual(await pay(100), [true, 97500])
  assert.deepEqual(await pay(400), [false, undefined])
})

test('a coupon on top of an offer counts only on what is left to pay', async () => {
  const pay = async (coupon, input) => {
    const f = fixture({ offers: [bogo], cart: [item('a', 2000, 2)], coupon })
    const result = await f.checkout({ addressId: 'addr', appliedCoupon: 'SAVE', expectedShippingAmount: 75, expectedOfferDiscount: 2000, ...input })
    return [result.ok, f.payments[0]?.amount, f.inserted[0]?.discount_amount]
  }
  assert.deepEqual(await pay({}, { expectedCouponDiscount: 100 }), [true, 197500, 2100])
  // 50% of the ₹2,000 left to pay, not of the ₹4,000 cart.
  assert.deepEqual(await pay({ discount_type: 'percentage', discount_value: 50 }), [true, 107500, 3000])
  // The free item does not count towards the lowest order amount.
  assert.deepEqual(await pay({ min_order_value: 3000 }), [false, undefined, undefined])
})
