import type { SupabaseClient } from '@supabase/supabase-js'

/** Sub-category id -> the sub-categories that go with it. */
export type SuggestionRules = Record<string, string[]>

/** The most products an admin can choose for one product. */
export const MAX_CHOSEN = 8

/** True when a suggestions table has not been created yet. */
export const isMissingRulesTable = (error: { code?: string }) => error.code === '42P01' || error.code === 'PGRST205'

export async function fetchSuggestionRules(db: SupabaseClient): Promise<SuggestionRules> {
  const { data, error } = await db.from('suggestion_rules').select('sub_category_id, suggested_ids')
  if (error) {
    if (isMissingRulesTable(error)) return {}
    throw error
  }
  return Object.fromEntries((data ?? []).map((row) => [row.sub_category_id, row.suggested_ids ?? []]))
}

/** Products the admin chose by hand for these products, in the chosen order and without repeats. */
export async function fetchChosenIds(db: SupabaseClient, productIds: string[]): Promise<string[]> {
  if (productIds.length === 0) return []
  const { data, error } = await db.from('product_suggestions').select('product_id, suggested_ids').in('product_id', productIds)
  if (error) {
    if (isMissingRulesTable(error)) return []
    throw error
  }
  const byProduct = new Map((data ?? []).map((row) => [row.product_id as string, (row.suggested_ids ?? []) as string[]]))
  return [...new Set(productIds.flatMap((id) => byProduct.get(id) ?? []))].filter((id) => !productIds.includes(id))
}

export function inChosenOrder<T extends { id: string }>(products: T[], ids: string[]): T[] {
  return [...products].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
}

/**
 * Sub-categories to suggest for a cart: what goes with its products, first the kinds
 * the cart does not have yet. Without a rule, more of the same kind.
 */
export function cartTargets(cartSubIds: string[], rules: SuggestionRules) {
  const inCart = [...new Set(cartSubIds)]
  const matching = [...new Set(inCart.flatMap((id) => rules[id] ?? []))]
  const missing = matching.filter((id) => !inCart.includes(id))
  return missing.length ? missing : matching.length ? matching : inCart
}

/**
 * Takes turns between the groups so every kind is shown. The seed picks the starting
 * point, so different products get different suggestions but each stays the same.
 */
export function mixSuggestions<T extends { id: string }>(groups: T[][], limit: number, seed: string): T[] {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  const turned = groups.map((group) => {
    const start = group.length ? hash % group.length : 0
    return [...group.slice(start), ...group.slice(0, start)]
  })
  const picked = new Map<string, T>()
  const longest = Math.max(0, ...turned.map((group) => group.length))
  for (let i = 0; i < longest && picked.size < limit; i++) {
    for (const group of turned) {
      if (group[i] && picked.size < limit) picked.set(group[i].id, group[i])
    }
  }
  return [...picked.values()]
}
