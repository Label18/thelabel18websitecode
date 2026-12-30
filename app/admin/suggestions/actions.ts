'use server'

import { revalidatePath } from 'next/cache'
import { requireAdminPath } from '@/lib/admin-access'
import { revalidateStorefront } from '@/lib/revalidate-storefront'
import { isMissingRulesTable, MAX_CHOSEN, type SuggestionRules } from '@/lib/suggestions'

type Result = { ok: true } | { ok: false; error: string }

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const isId = (value: unknown): value is string => typeof value === 'string' && UUID.test(value)

// Returned rather than thrown: production builds hide thrown server action messages.
export async function saveSuggestionRules(rules: SuggestionRules): Promise<Result> {
  try {
    const db = await requireAdminPath('/admin/suggestions')
    const { data, error } = await db.from('sub_categories').select('id')
    if (error) throw error
    const known = new Set(data.map((row) => row.id as string))
    const rows = Object.entries(rules ?? {})
      .filter(([id, suggested]) => known.has(id) && Array.isArray(suggested))
      .map(([id, suggested]) => ({
        sub_category_id: id,
        suggested_ids: [...new Set(suggested)].filter((other) => known.has(other) && other !== id),
        updated_at: new Date().toISOString(),
      }))
    if (rows.length === 0) return { ok: false, error: 'Nothing to save. Refresh the page and try again.' }
    const saved = await db.from('suggestion_rules').upsert(rows)
    if (saved.error) throw saved.error
    revalidatePath('/admin/suggestions')
    revalidateStorefront()
    return { ok: true }
  } catch (error) {
    console.error('Suggestion rules update failed:', error)
    return { ok: false, error: 'Could not save. Please check your access and try again.' }
  }
}

/** Saves the exact products to show with one product. An empty list goes back to the category rule. */
export async function saveProductSuggestions(productId: string, suggestedIds: string[]): Promise<Result> {
  try {
    const db = await requireAdminPath('/admin/suggestions')
    if (!isId(productId)) return { ok: false, error: 'Choose a product first.' }
    const ids = [...new Set((Array.isArray(suggestedIds) ? suggestedIds : []).filter(isId))].filter((id) => id !== productId)
    if (ids.length > MAX_CHOSEN) return { ok: false, error: `Choose up to ${MAX_CHOSEN} products.` }

    const { data, error } = await db.from('products').select('id').in('id', [productId, ...ids])
    if (error) throw error
    if (data.length !== ids.length + 1) return { ok: false, error: 'One of these products no longer exists. Refresh the page and try again.' }

    const saved = ids.length
      ? await db.from('product_suggestions').upsert({ product_id: productId, suggested_ids: ids, updated_at: new Date().toISOString() })
      : await db.from('product_suggestions').delete().eq('product_id', productId)
    if (saved.error) {
      if (isMissingRulesTable(saved.error)) return { ok: false, error: 'One setup step is needed: run supabase/migrations/add_product_suggestions.sql in the Supabase SQL editor.' }
      throw saved.error
    }
    revalidatePath('/admin/suggestions')
    revalidateStorefront()
    return { ok: true }
  } catch (error) {
    console.error('Product suggestions update failed:', error)
    return { ok: false, error: 'Could not save. Please check your access and try again.' }
  }
}
