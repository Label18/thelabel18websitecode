export type Coupon = {
  code: string
  discount_type: 'percentage' | 'fixed'
  discount_value: number | string
  max_discount_amount: number | string | null
  min_order_value: number | string | null
}
export type CouponRow = Coupon & {
  is_active: boolean
  valid_from: string | null
  valid_until: string | null
  usage_limit: number | null
  used_count: number | null
  /** Missing until add_coupon_promo_list.sql has been run. */
  show_in_list?: boolean
}

/** A coupon as shown to customers. startsOn is set while it cannot be used yet. */
export type ListedCoupon = Coupon & { startsOn: string | null; ends: string | null }

/** Without a choice, a coupon that works only once is a private code for one customer. */
export const isListed = (coupon: { show_in_list?: boolean; usage_limit: number | null }) => coupon.show_in_list ?? coupon.usage_limit !== 1

/**
 * The coupons to show in the cart and checkout, lowest order amount first.
 * The admin chooses which ones are listed; the others work when their code is typed.
 */
export function listedCoupons(rows: CouponRow[], now = new Date()): ListedCoupon[] {
  return rows
    .filter((row) => isListed(row) && !couponProblem({ ...row, valid_from: null }, now))
    .map(({ code, discount_type, discount_value, max_discount_amount, min_order_value, valid_from, valid_until }) => ({
      code, discount_type, discount_value, max_discount_amount, min_order_value,
      startsOn: valid_from && new Date(valid_from) > now ? day(valid_from) : null,
      ends: valid_until ? endText(valid_until, now) : null,
    }))
    .sort((a, b) => Number(!!a.startsOn) - Number(!!b.startsOn) || Number(a.min_order_value ?? 0) - Number(b.min_order_value ?? 0))
}

/** "Expires today", "Expires in 2 days", or "Valid till 14 July 2027" when that is more than a week away. */
function endText(until: string, now: Date) {
  // en-CA gives YYYY-MM-DD, which parses back as a plain calendar day.
  const calendarDay = (date: Date) => Date.parse(date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }))
  const days = Math.round((calendarDay(new Date(until)) - calendarDay(now)) / 86_400_000)
  if (days <= 0) return 'Expires today'
  if (days === 1) return 'Expires tomorrow'
  return days <= 7 ? `Expires in ${days} days` : `Valid till ${day(until)}`
}

/** "₹500 off" or "10% off, up to ₹1,000". */
export function couponTitle(coupon: Coupon) {
  if (coupon.discount_type !== 'percentage') return `${rupees(Number(coupon.discount_value))} off`
  const max = Number(coupon.max_discount_amount ?? 0)
  return `${Number(coupon.discount_value)}% off${max ? `, up to ${rupees(max)}` : ''}`
}

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`
const day = (value: string) => new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric' })

/** Why this coupon cannot be used now, or null. The order amount is checked by minOrderProblem. */
export function couponProblem(coupon: CouponRow | null, now = new Date()): string | null {
  if (!coupon || !coupon.is_active) return 'This coupon code is not valid.'
  if (coupon.valid_from && new Date(coupon.valid_from) > now) return `This coupon starts on ${day(coupon.valid_from)}.`
  if (coupon.valid_until && new Date(coupon.valid_until) < now) return 'This coupon has expired.'
  if (coupon.usage_limit != null && (coupon.used_count ?? 0) >= coupon.usage_limit) return 'This coupon has already been fully used.'
  return null
}

export function minOrderProblem(coupon: Coupon, subtotal: number): string | null {
  const min = Number(coupon.min_order_value ?? 0)
  if (subtotal >= min) return null
  return `${coupon.code} needs an order of ${rupees(min)} or more. Add ${rupees(Math.round((min - subtotal) * 100) / 100)} more to use it.`
}

export function couponDiscount(coupon: Coupon, subtotal: number): number {
  const value = Number(coupon.discount_value)
  if (coupon.discount_type !== 'percentage') return Math.min(value, subtotal)
  const amount = (subtotal * value) / 100
  const max = Number(coupon.max_discount_amount ?? 0)
  return Math.min(Math.round(max ? Math.min(amount, max) : amount), subtotal)
}

/** What the Add Coupon page sends. */
export type CouponInput = {
  code: string
  description: string
  discount_type: 'percentage' | 'fixed'
  discount_value: number
  max_discount_amount: number | null
  min_order_value: number
  usage_limit: number | null
  valid_from: string
  valid_until: string | null
  show_in_list: boolean
}

const money = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 10_000_000

/** What must still be fixed before a coupon can be saved, by field. Used by the form and again on the server. */
export function couponInputProblems(input: CouponInput): Partial<Record<'code' | 'value' | 'max' | 'min' | 'limit' | 'from' | 'until', string>> {
  const problems: ReturnType<typeof couponInputProblems> = {}
  const code = input.code.trim()
  if (!code) problems.code = 'Enter the coupon code.'
  else if (!/^[A-Z0-9_-]{1,40}$/i.test(code)) problems.code = 'Use only letters, numbers, - and _ (up to 40).'
  if (!money(input.discount_value)) problems.value = 'Enter the discount.'
  else if (input.discount_type === 'percentage' && input.discount_value > 100) problems.value = 'The discount cannot be more than 100%.'
  if (input.discount_type === 'percentage' && input.max_discount_amount !== null && !money(input.max_discount_amount)) problems.max = 'Enter an amount above 0, or leave it empty.'
  if (input.min_order_value !== 0 && !money(input.min_order_value)) problems.min = 'Enter an amount, or leave it empty.'
  else if (input.discount_type === 'fixed' && input.min_order_value > 0 && input.discount_value > input.min_order_value) problems.min = 'The order amount must be more than the discount.'
  if (input.usage_limit !== null && !(Number.isInteger(input.usage_limit) && input.usage_limit > 0)) problems.limit = 'Enter a whole number above 0, or leave it empty.'
  const from = Date.parse(input.valid_from)
  if (Number.isNaN(from)) problems.from = 'Choose the start date and time.'
  if (input.valid_until !== null) {
    const until = Date.parse(input.valid_until)
    if (Number.isNaN(until)) problems.until = 'Choose a valid end date, or leave it empty.'
    else if (until <= from) problems.until = 'The end date must be after the start date.'
  }
  return problems
}
