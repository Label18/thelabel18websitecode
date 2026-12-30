import { requireAdminPath } from '@/lib/admin-access'
import CouponsClient, { type Coupon } from './CouponsClient'

export const dynamic = 'force-dynamic'

export default async function CouponsPage() {
  const db = await requireAdminPath('/admin/coupons')
  const { data, error } = await db
    .from('coupons')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    return (
      <div
        className="min-h-screen bg-[#FAF7F1] px-4 py-6 md:px-10 md:py-10 font-outfit text-[#141414]"
        style={{ colorScheme: 'light' }}
      >
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-600">
          Failed to load coupons: {error.message}
        </div>
      </div>
    )
  }

  return (
    <div
      className="min-h-screen bg-[#FAF7F1] px-4 py-6 md:px-10 md:py-10 font-outfit text-[#141414]"
      style={{ colorScheme: 'light' }}
    >
      <CouponsClient coupons={(data ?? []) as Coupon[]} />
    </div>
  )
}