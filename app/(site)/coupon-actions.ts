'use server'

import { getAdminSupabase } from '@/lib/supabase/admin'
import { couponProblem, listedCoupons, type Coupon, type CouponRow, type ListedCoupon } from '@/lib/coupons'

/** Coupons from the admin panel that customers may see. */
export async function listCouponsAction(): Promise<ListedCoupon[]> {
  const { data, error } = await getAdminSupabase().from('coupons').select('*').eq('is_active', true)
  if (error) {
    // The code box still works without the list.
    console.error('Coupon list failed:', error)
    return []
  }
  return listedCoupons((data ?? []) as CouponRow[])
}

/** Checks one code for the cart. Payment checks it again, so this only decides what is shown. */
export async function checkCouponAction(input: string): Promise<{ ok: true; coupon: Coupon } | { ok: false; error: string }> {
  const code = String(input ?? '').trim().toUpperCase().slice(0, 60)
  if (!code) return { ok: false, error: 'Enter a coupon code.' }
  const { data, error } = await getAdminSupabase().from('coupons')
    .select('*')
    .eq('code', code).maybeSingle()
  if (error) {
    console.error('Coupon check failed:', error)
    return { ok: false, error: 'Could not check the coupon. Please try again.' }
  }
  const row = data as CouponRow | null
  const problem = couponProblem(row)
  if (problem) return { ok: false, error: problem }
  const { discount_type, discount_value, max_discount_amount, min_order_value } = row!
  return { ok: true, coupon: { code: row!.code, discount_type, discount_value, max_discount_amount, min_order_value } }
}
