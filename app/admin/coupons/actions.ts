'use server'

import { revalidatePath } from 'next/cache'
import { requireAdminPath } from '@/lib/admin-access'
import { couponInputProblems, isListed, type CouponInput } from '@/lib/coupons'

// PGRST204: add_coupon_promo_list.sql has not been run yet.
const NO_LIST_COLUMN = 'PGRST204'
const RUN_SQL = 'Please run the SQL file add_coupon_promo_list.sql in Supabase first. Then you can choose which coupons show.'

/** Adds a coupon, or changes the one with this id. */
export async function saveCoupon(id: string | null, input: CouponInput): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const db = await requireAdminPath('/admin/coupons')
    const problem = Object.values(couponInputProblems(input))[0]
    if (problem) return { ok: false, error: problem }

    const percentage = input.discount_type === 'percentage'
    const fields = {
      code: input.code.trim().toUpperCase(),
      description: input.description.trim().slice(0, 300),
      discount_type: percentage ? 'percentage' : 'fixed',
      discount_value: input.discount_value,
      max_discount_amount: percentage ? input.max_discount_amount : null,
      min_order_value: input.min_order_value,
      usage_limit: input.usage_limit,
      valid_from: new Date(input.valid_from).toISOString(),
      valid_until: input.valid_until ? new Date(input.valid_until).toISOString() : null,
    }
    const save = (values: typeof fields & { show_in_list?: boolean }) => id
      ? db.from('coupons').update(values).eq('id', id).select('id')
      : db.from('coupons').insert(values).select('id')
    let { data, error } = await save({ ...fields, show_in_list: input.show_in_list === true })
    if (error?.code === NO_LIST_COLUMN) {
      // Without the column the usual choice still works, so the coupon can be saved.
      if (input.show_in_list !== isListed({ usage_limit: fields.usage_limit })) return { ok: false, error: RUN_SQL };
      ({ data, error } = await save(fields))
    }
    // 23505: another coupon already has this code.
    if (error?.code === '23505') return { ok: false, error: `The code ${fields.code} already exists. Use another code.` }
    if (error) throw error
    if (!data?.length) return { ok: false, error: 'This coupon no longer exists.' }

    revalidatePath('/admin/coupons')
    return { ok: true }
  } catch (error) {
    console.error('Coupon could not be saved:', error)
    return { ok: false, error: 'Could not save the coupon. Please sign in again and retry.' }
  }
}

export async function toggleCouponActive(id: string, nextValue: boolean) {
  const db = await requireAdminPath('/admin/coupons')
  const { error } = await db.from('coupons').update({ is_active: nextValue }).eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/admin/coupons')
}

/** Shows or hides a coupon in "Apply Promo Code". Its code works either way. */
export async function toggleCouponListed(id: string, nextValue: boolean): Promise<{ error?: string }> {
  const db = await requireAdminPath('/admin/coupons')
  const { error } = await db.from('coupons').update({ show_in_list: nextValue }).eq('id', id)
  if (error?.code === NO_LIST_COLUMN) return { error: RUN_SQL }
  if (error) throw new Error(error.message)
  revalidatePath('/admin/coupons')
  return {}
}

export async function deleteCoupon(id: string) {
  const db = await requireAdminPath('/admin/coupons')
  const { error } = await db.from('coupons').delete().eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/admin/coupons')
}
