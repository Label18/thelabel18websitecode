export const PRE_ORDER_DAYS = 30
export const PRE_ORDER_TIME = `${PRE_ORDER_DAYS} Working Days`

/** Pre-order products are made after the order, so stock does not limit them. This is the most per order line. */
export const PRE_ORDER_MAX = 99

/** How many a customer can order now. */
export const orderableStock = (stock: number | null | undefined, isPreOrder: boolean | null | undefined) =>
  isPreOrder ? PRE_ORDER_MAX : stock ?? 0

/** Makes every size and colour of a pre-order product available, whatever its stock is. */
export function withPreOrderStock<V extends { stock_quantity: number }>(variations: V[], isPreOrder: boolean | null | undefined): V[] {
  return isPreOrder ? variations.map((v) => ({ ...v, stock_quantity: PRE_ORDER_MAX })) : variations
}

/** The last day to send a pre-order, as YYYY-MM-DD in India. The shop works Monday to Saturday. */
export function preOrderSendBy(orderedAt: string) {
  const day = new Date(`${new Date(orderedAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })}T00:00:00Z`)
  for (let left = PRE_ORDER_DAYS; left > 0; ) {
    day.setUTCDate(day.getUTCDate() + 1)
    if (day.getUTCDay() !== 0) left--
  }
  return day.toISOString().slice(0, 10)
}
