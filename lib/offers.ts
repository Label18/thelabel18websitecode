import type { SupabaseClient } from '@supabase/supabase-js'

export type OfferScope = 'store' | 'category' | 'sub_category' | 'products'

export type Offer = {
  id: string
  name: string
  buy_quantity: number
  free_quantity: number
  scope: OfferScope
  category_id: string | null
  sub_category_id: string | null
  product_ids: string[]
  /** Several categories. Empty or missing on older offers, which use the single id above. */
  category_ids?: string[]
  sub_category_ids?: string[]
  /** Where the free item comes from. 'same' (or missing) means the buy selection. */
  free_scope?: OfferScope | 'same'
  free_category_id?: string | null
  free_sub_category_id?: string | null
  free_product_ids?: string[]
  free_category_ids?: string[]
  free_sub_category_ids?: string[]
  starts_at: string
  ends_at: string | null
  active: boolean
  created_at: string
}

export type OfferSelection = Pick<Offer, 'scope' | 'category_id' | 'sub_category_id' | 'product_ids' | 'category_ids' | 'sub_category_ids'>

const idsOf = (many: string[] | undefined, one: string | null) => (many?.length ? many : one ? [one] : [])
export const categoryIdsOf = (selection: OfferSelection) => idsOf(selection.category_ids, selection.category_id)
export const subCategoryIdsOf = (selection: OfferSelection) => idsOf(selection.sub_category_ids, selection.sub_category_id)

export type OfferLine = {
  key: string
  productId: string
  categoryId: string | null
  subCategoryId: string | null
  price: number
  quantity: number
}

export type OfferGroup = {
  offer: Offer
  discount: number
  /** The free items, by cart line. */
  free: { key: string; quantity: number }[]
  /** Products in the cart that count as bought in this offer, by quantity. */
  bought: number
  /** Free items already chosen from a separate free selection, by quantity. */
  chosenFree: number
  /** Items to add to finish the last set, or 0 when every set is complete. */
  missing: number
  /** How many of the missing items must come from a separate free selection. */
  missingFree: number
  /** Cheapest leftover items to take out instead, by cart line. */
  removals: { key: string; quantity: number }[]
}

export type OfferResult = {
  discount: number
  freeByKey: Record<string, number>
  groups: OfferGroup[]
  /** Offers whose free items are in the cart with nothing bought from them. Only a hint: those items are billed. */
  unused: Offer[]
  /** False while any offer has an unfinished set. The order can still be placed: the extra items are billed. */
  complete: boolean
}

export const offerLabel = (offer: Pick<Offer, 'buy_quantity' | 'free_quantity'>) =>
  `Buy ${offer.buy_quantity} Get ${offer.free_quantity} Free`

export function isOfferRunning(offer: Offer, now = new Date()) {
  return offer.active && new Date(offer.starts_at) <= now && (!offer.ends_at || new Date(offer.ends_at) > now)
}

const INDIA_TIME = 'Asia/Kolkata'

/** "Ends today", "Ends tomorrow" or "Ends in 9 days (7 January)" by the Indian calendar; null without an end date. */
export function offerEndText(offer: Pick<Offer, 'ends_at'>, now = new Date()) {
  if (!offer.ends_at) return null
  const end = new Date(offer.ends_at)
  // en-CA gives YYYY-MM-DD, which parses back as a plain calendar day.
  const day = (date: Date) => Date.parse(date.toLocaleDateString('en-CA', { timeZone: INDIA_TIME }))
  const days = Math.round((day(end) - day(now)) / 86_400_000)
  if (days <= 0) return 'Ends today'
  if (days === 1) return 'Ends tomorrow'
  return `Ends in ${days} days (${end.toLocaleDateString('en-IN', { timeZone: INDIA_TIME, day: 'numeric', month: 'long' })})`
}

export const hasSeparateFree = (offer: Offer) => !!offer.free_scope && offer.free_scope !== 'same'

const buySelection = (offer: Offer): OfferSelection => offer

export function freeSelection(offer: Offer): OfferSelection {
  if (!offer.free_scope || offer.free_scope === 'same') return offer
  return {
    scope: offer.free_scope,
    category_id: offer.free_category_id ?? null,
    sub_category_id: offer.free_sub_category_id ?? null,
    product_ids: offer.free_product_ids ?? [],
    category_ids: offer.free_category_ids ?? [],
    sub_category_ids: offer.free_sub_category_ids ?? [],
  }
}

const SPECIFICITY: Record<OfferScope, number> = { products: 3, sub_category: 2, category: 1, store: 0 }

function covers(selection: OfferSelection, line: OfferLine) {
  if (selection.scope === 'products') return selection.product_ids.includes(line.productId)
  if (selection.scope === 'sub_category') return !!line.subCategoryId && subCategoryIdsOf(selection).includes(line.subCategoryId)
  if (selection.scope === 'category') return !!line.categoryId && categoryIdsOf(selection).includes(line.categoryId)
  return true
}

export type OfferProduct = Pick<OfferLine, 'productId' | 'categoryId' | 'subCategoryId'>

/** True when a running offer includes this product, as a bought or a free item. */
export function isOnSale(product: OfferProduct, offers: Offer[], now = new Date()) {
  const line: OfferLine = { ...product, key: '', price: 0, quantity: 1 }
  return offers.some((offer) => isOfferRunning(offer, now) && (covers(buySelection(offer), line) || covers(freeSelection(offer), line)))
}

const bySpecificity = (a: Offer, b: Offer) =>
  SPECIFICITY[b.scope] - SPECIFICITY[a.scope] ||
  Date.parse(b.created_at) - Date.parse(a.created_at) ||
  a.id.localeCompare(b.id)

/** free: this product can be chosen as the free item of the offer. */
export type ProductOffer = { offer: Offer; free: boolean }

/** The running offers to show on a product: the ones it is a free item of, then the one it counts as bought in. */
export function productOffers(product: OfferProduct, offers: Offer[], now = new Date()): ProductOffer[] {
  const line: OfferLine = { ...product, key: '', price: 0, quantity: 1 }
  const running = offers.filter((offer) => isOfferRunning(offer, now)).sort(bySpecificity)
  const free = running.filter((offer) => hasSeparateFree(offer) && covers(freeSelection(offer), line))
  const bought = running.find((offer) => covers(buySelection(offer), line))
  return [
    ...free.map((offer) => ({ offer, free: true })),
    ...(bought && !free.includes(bought) ? [{ offer: bought, free: false }] : []),
  ]
}

type Unit = { key: string; paise: number }
type Sets = { paise: number; free: string[] }

const unitsOf = (lines: OfferLine[]): Unit[] =>
  lines
    .flatMap((line) => Array.from({ length: line.quantity }, () => ({ key: line.key, paise: Math.round(line.price * 100) })))
    .sort((a, b) => b.paise - a.paise)

function countByKey(keys: string[]) {
  const counts = new Map<string, number>()
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1)
  return [...counts].map(([key, quantity]) => ({ key, quantity }))
}

/** The free item comes from the buy selection: the highest prices are billed and the lowest are free. */
function solveSame(offer: Offer, lines: OfferLine[]): { sets: Sets; bought: number; chosenFree: number; missing: number; missingFree: number; removed: string[] } {
  const units = unitsOf(lines)
  const size = offer.buy_quantity + offer.free_quantity
  const leftover = units.length % size
  const inSets = units.length - leftover
  const free = units.slice(units.length - (inSets / size) * offer.free_quantity)
  return {
    sets: { paise: free.reduce((sum, unit) => sum + unit.paise, 0), free: free.map((unit) => unit.key) },
    bought: units.length,
    chosenFree: 0,
    missing: leftover ? size - leftover : 0,
    missingFree: 0,
    removed: units.slice(inSets).map((unit) => unit.key),
  }
}

/**
 * Number of full sets that use every "buy" item, or -1 if they do not fit.
 * Items in both selections can fill either side. Extra free-only items are fine:
 * they are simply billed.
 */
function setCount(offer: Offer, buyOnly: number, both: number, freeOnly: number) {
  for (let sets = Math.floor((buyOnly + both) / offer.buy_quantity); sets >= 0; sets--) {
    const bothAsFree = buyOnly + both - sets * offer.buy_quantity
    const fromFreeOnly = sets * offer.free_quantity - bothAsFree
    if (bothAsFree <= both && fromFreeOnly >= 0 && fromFreeOnly <= freeOnly) return sets
  }
  return -1
}

/** The free item comes from its own selection. */
function solveSeparate(offer: Offer, lines: OfferLine[]): ReturnType<typeof solveSame> {
  const buy = buySelection(offer)
  const free = freeSelection(offer)
  const buyOnly = unitsOf(lines.filter((line) => covers(buy, line) && !covers(free, line)))
  const both = unitsOf(lines.filter((line) => covers(buy, line) && covers(free, line)))
  const freeOnly = unitsOf(lines.filter((line) => !covers(buy, line)))

  let missing = 0
  let missingFree = 0
  let sets = setCount(offer, buyOnly.length, both.length, freeOnly.length)
  let fullSets = sets
  const removedUnits: Unit[] = []
  // Left over from the sets, but allowed to be free.
  const spare: Unit[] = []

  if (sets < 0) {
    // Fewest items to add, preferring free ones.
    for (let add = 1; !missing; add++) {
      for (let freeAdd = add; freeAdd >= 0; freeAdd--) {
        const count = setCount(offer, buyOnly.length + add - freeAdd, both.length, freeOnly.length + freeAdd)
        if (count < 0) continue
        fullSets = count
        missing = add
        missingFree = freeAdd
        break
      }
    }
    // Fewest items to take out, then the most sets, then the cheapest items.
    for (let out = 1; sets < 0; out++) {
      let best: { fromBuy: number; sets: number; paise: number } | null = null
      for (let fromBuy = Math.max(0, out - both.length); fromBuy <= Math.min(out, buyOnly.length); fromBuy++) {
        const count = setCount(offer, buyOnly.length - fromBuy, both.length - (out - fromBuy), freeOnly.length)
        if (count < 0) continue
        const taken = [...buyOnly.slice(buyOnly.length - fromBuy), ...both.slice(both.length - (out - fromBuy))]
        const paise = taken.reduce((sum, unit) => sum + unit.paise, 0)
        if (!best || count > best.sets || (count === best.sets && paise < best.paise)) best = { fromBuy, sets: count, paise }
      }
      if (!best) continue
      sets = best.sets
      spare.push(...both.splice(both.length - (out - best.fromBuy)))
      removedUnits.push(...buyOnly.splice(buyOnly.length - best.fromBuy), ...spare)
    }
  }

  const bothAsFree = buyOnly.length + both.length - sets * offer.buy_quantity
  const fromFreeOnly = sets * offer.free_quantity - bothAsFree
  const gifts = freeOnly.slice(freeOnly.length - fromFreeOnly)

  // Across all sets the higher prices are billed and the lowest are free.
  const freed = [...buyOnly, ...both, ...gifts, ...spare]
    .sort((a, b) => b.paise - a.paise)
    .slice(buyOnly.length + both.length + gifts.length + spare.length - sets * offer.free_quantity)
  return {
    sets: { paise: freed.reduce((sum, unit) => sum + unit.paise, 0), free: freed.map((unit) => unit.key) },
    bought: fullSets * offer.buy_quantity - (missing - missingFree),
    chosenFree: fullSets * offer.free_quantity - missingFree,
    missing,
    missingFree,
    removed: removedUnits.map((unit) => unit.key),
  }
}

/**
 * Each item belongs to one offer: the most specific that covers it as a "buy"
 * item, then the newest. An offer with its own free selection also takes free
 * items, borrowing them from other offers only when it needs them to finish a set.
 */
function assignLines(lines: OfferLine[], offers: Offer[]) {
  const assigned = new Map<Offer, OfferLine[]>()
  const owner = new Map<OfferLine, Offer>()
  for (const line of lines) {
    const offer = offers.find((candidate) => covers(buySelection(candidate), line))
    if (offer) owner.set(line, offer)
  }
  const locked = new Set<OfferLine>()
  // Offers with their own free selection go first, so they can always be completed.
  const order = [...offers.filter(hasSeparateFree), ...offers.filter((offer) => !hasSeparateFree(offer))]
  for (const offer of order) {
    const own = lines.filter((line) => owner.get(line) === offer && !locked.has(line))
    if (!own.length) continue
    const group = [...own]
    if (hasSeparateFree(offer)) {
      const isFree = (line: OfferLine) => !locked.has(line) && owner.get(line) !== offer && covers(freeSelection(offer), line)
      group.push(...lines.filter((line) => isFree(line) && !owner.has(line)))
      if (solveSeparate(offer, group).missing) {
        const borrowed: OfferLine[] = []
        for (const line of lines.filter((l) => isFree(l) && owner.has(l)).sort((a, b) => a.price - b.price)) {
          borrowed.push(line)
          if (solveSeparate(offer, [...group, ...borrowed]).missing) continue
          group.push(...borrowed)
          break
        }
      }
    }
    group.forEach((line) => locked.add(line))
    assigned.set(offer, group)
  }
  return assigned
}

/** Across all the items of an offer, the higher prices are billed and the lowest are free. */
export function applyOffers(lines: OfferLine[], offers: Offer[], now = new Date()): OfferResult {
  const running = offers.filter((offer) => isOfferRunning(offer, now)).sort(bySpecificity)
  const freeByKey: Record<string, number> = {}

  const assigned = assignLines(lines, running)
  const used = new Set([...assigned.values()].flat())
  const unused = running.filter(
    (offer) => hasSeparateFree(offer) && !assigned.has(offer) && lines.some((line) => !used.has(line) && covers(freeSelection(offer), line)),
  )
  const groups = [...assigned].map(([offer, group]): OfferGroup => {
    const { sets, removed, ...counts } = hasSeparateFree(offer) ? solveSeparate(offer, group) : solveSame(offer, group)
    for (const key of sets.free) freeByKey[key] = (freeByKey[key] ?? 0) + 1
    return { offer, discount: sets.paise / 100, free: countByKey(sets.free), ...counts, removals: countByKey(removed) }
  })

  return {
    discount: groups.reduce((sum, group) => sum + Math.round(group.discount * 100), 0) / 100,
    freeByKey,
    groups,
    unused,
    complete: groups.every((group) => group.missing === 0),
  }
}

/** Where a shopper can find items to buy, or free items to choose, for an offer. */
export function offerHref(offer: Offer, side: 'buy' | 'free' = 'buy') {
  if (side === 'free' && hasSeparateFree(offer)) return `/offers/${offer.id}?show=free`
  return offer.scope === 'store' ? '/shop' : `/offers/${offer.id}`
}

/** True when the offers table has not been created yet. */
export const isMissingOffersTable = (error: { code?: string }) => error.code === '42P01' || error.code === 'PGRST205'

export async function fetchActiveOffers(db: SupabaseClient): Promise<Offer[]> {
  const { data, error } = await db.from('offers').select('*').eq('active', true)
  if (error) {
    if (isMissingOffersTable(error)) return []
    throw new Error('Could not load current offers. Please try again.')
  }
  return (data ?? []) as Offer[]
}
