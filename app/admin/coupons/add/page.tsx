import { notFound } from 'next/navigation'
import { requireAdminPath } from '@/lib/admin-access'
import type { Coupon } from '../CouponsClient'
import CouponForm from './CouponForm'

export const dynamic = 'force-dynamic'

// Add a coupon, or change one with ?edit_id=…
export default async function AddCouponPage({ searchParams }: { searchParams: Promise<{ edit_id?: string }> }) {
  const [{ edit_id }, db] = await Promise.all([searchParams, requireAdminPath('/admin/coupons')])
  const coupon = edit_id ? await db.from('coupons').select('*').eq('id', edit_id).maybeSingle() : null
  // 22P02: the id in the address is not a real id.
  if (coupon?.error && coupon.error.code !== '22P02') throw coupon.error
  if (edit_id && !coupon?.data) notFound()

  return (
    <div className="min-h-screen bg-[#FAF7F1] px-4 py-6 font-outfit text-[#141414] md:px-10 md:py-10" style={{ colorScheme: 'light' }}>
      <CouponForm key={edit_id ?? 'new'} coupon={(coupon?.data ?? null) as Coupon | null} />
    </div>
  )
}
