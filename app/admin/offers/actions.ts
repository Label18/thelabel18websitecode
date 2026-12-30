'use server'

import { revalidatePath } from 'next/cache'
import { requireAdminPath } from '@/lib/admin-access'
import type { SupabaseClient } from '@supabase/supabase-js'
import { categoryIdsOf, subCategoryIdsOf, type OfferScope, type OfferSelection } from '@/lib/offers'

export type OfferInput = {
  id: string | null
  name: string
  buy_quantity: number
  free_quantity: number
  buy: OfferSelection
  /** null when the free item comes from the buy selection. */
  free: OfferSelection | null
  starts_at: string
  ends_at: string | null
  active: boolean
}

// Returned rather than thrown: production builds hide thrown server action messages.
type Result = { ok: true } | { ok: false; error: string }

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const isId = (value: unknown): value is string => typeof value === 'string' && UUID.test(value)
const cleanIds = (value: unknown) => [...new Set((Array.isArray(value) ? value : []).filter(isId))].sort()
const isCount = (value: unknown) => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 20

async function run(work: () => Promise<string | null>): Promise<Result> {
  try {
    const problem = await work()
    if (problem) return { ok: false, error: problem }
    revalidatePath('/admin/offers')
    return { ok: true }
  } catch (error) {
    console.error('Offer update failed:', error)
    return { ok: false, error: 'Could not save. Please check your access and try again.' }
  }
}

/** Checks one selection and returns clean values, or a message to show the admin. */
async function readSelection(db: SupabaseClient, input: OfferSelection, side: string): Promise<OfferSelection | string> {
  const empty = { category_id: null, sub_category_id: null, product_ids: [], category_ids: [], sub_category_ids: [] }
  const scope: OfferScope = input?.scope
  if (scope === 'store') return { ...empty, scope }
  if (scope === 'category') {
    const category_ids = cleanIds(categoryIdsOf(input))
    // The single id stays filled in as well: the database requires it.
    return category_ids.length ? { ...empty, scope, category_ids, category_id: category_ids[0] } : `Choose at least one category for ${side}.`
  }
  if (scope === 'sub_category') {
    const ids = cleanIds(subCategoryIdsOf(input))
    if (!ids.length) return `Choose at least one sub-category for ${side}.`
    const { data, error } = await db.from('sub_categories').select('id, category_id').in('id', ids).order('id')
    if (error) throw error
    if (!data.length) return 'Those sub-categories no longer exist.'
    return { ...empty, scope, category_id: data[0].category_id, sub_category_id: data[0].id, sub_category_ids: data.map((row) => row.id as string) }
  }
  if (scope === 'products') {
    const product_ids = cleanIds(input.product_ids)
    return product_ids.length ? { ...empty, scope, product_ids } : `Choose at least one product for ${side}.`
  }
  return `Choose where ${side} come from.`
}

export async function saveOffer(input: OfferInput): Promise<Result> {
  return run(async () => {
    const db = await requireAdminPath('/admin/offers')

    const name = String(input.name ?? '').trim()
    if (!name || name.length > 100) return 'Enter an offer name of up to 100 characters.'
    if (!isCount(input.buy_quantity) || !isCount(input.free_quantity)) return 'Buy and Get must be whole numbers from 1 to 20.'
    if (input.free_quantity > input.buy_quantity) return 'The free quantity cannot be more than the buy quantity.'

    const starts = new Date(input.starts_at)
    const ends = input.ends_at ? new Date(input.ends_at) : null
    if (Number.isNaN(starts.getTime()) || (ends && Number.isNaN(ends.getTime()))) return 'Enter valid dates.'
    if (ends && ends <= starts) return 'The end date must be after the start date.'

    const buy = await readSelection(db, input.buy, 'items to buy')
    if (typeof buy === 'string') return buy
    const chosenFree = input.free ? await readSelection(db, input.free, 'free items') : null
    if (typeof chosenFree === 'string') return chosenFree
    const free = chosenFree && JSON.stringify(chosenFree) !== JSON.stringify(buy) ? chosenFree : null

    const values = {
      name, ...buy,
      free_scope: free?.scope ?? 'same',
      free_category_id: free?.category_id ?? null,
      free_sub_category_id: free?.sub_category_id ?? null,
      free_product_ids: free?.product_ids ?? [],
      free_category_ids: free?.category_ids ?? [],
      free_sub_category_ids: free?.sub_category_ids ?? [],
      buy_quantity: input.buy_quantity,
      free_quantity: input.free_quantity,
      starts_at: starts.toISOString(),
      ends_at: ends?.toISOString() ?? null,
      active: input.active === true,
    }
    if (input.id && !isId(input.id)) return 'Offer not found.'
    const { error } = input.id
      ? await db.from('offers').update(values).eq('id', input.id).select('id').single()
      : await db.from('offers').insert(values).select('id').single()
    if (error?.code === 'PGRST204' || error?.code === '42703') {
      return `One setup step is needed: run ${error.message.includes('category_ids') ? 'supabase/migrations/add_offer_multi_categories.sql' : 'supabase/migrations/add_offer_free_selection.sql'} in the Supabase SQL editor.`
    }
    if (error) throw error
    return null
  })
}

export async function setOfferActive(id: string, active: boolean): Promise<Result> {
  return run(async () => {
    const db = await requireAdminPath('/admin/offers')
    if (!isId(id)) return 'Offer not found.'
    const { error } = await db.from('offers').update({ active: active === true }).eq('id', id).select('id').single()
    if (error) throw error
    return null
  })
}

/** The "No sale now" button: switches every offer off without deleting any. */
export async function stopAllOffers(): Promise<Result> {
  return run(async () => {
    const db = await requireAdminPath('/admin/offers')
    const { error } = await db.from('offers').update({ active: false }).eq('active', true)
    if (error) throw error
    return null
  })
}

export async function deleteOffer(id: string): Promise<Result> {
  return run(async () => {
    const db = await requireAdminPath('/admin/offers')
    if (!isId(id)) return 'Offer not found.'
    const { error } = await db.from('offers').delete().eq('id', id)
    if (error) throw error
    return null
  })
}
