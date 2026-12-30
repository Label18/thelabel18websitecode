import { requireAdminPath } from '@/lib/admin-access'
import { isMissingOffersTable, type Offer } from '@/lib/offers'
import OffersClient, { type OfferCategory } from './OffersClient'

export const dynamic = 'force-dynamic'

export default async function OffersPage() {
  const db = await requireAdminPath('/admin/offers')
  const offers = await db.from('offers').select('*').order('created_at', { ascending: false })
  if (offers.error) {
    if (!isMissingOffersTable(offers.error)) throw offers.error
    return (
      <div className="min-h-screen bg-[#FAF7F1] px-4 py-6 md:px-10 md:py-10 font-outfit">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        One setup step is needed. Run <strong>supabase/migrations/add_offers.sql</strong> in the Supabase SQL editor, then refresh this page.
        </div>
      </div>
    )
  }
  const categories = await db.from('categories').select('id, name, sub_categories(id, name)').order('priority')
  if (categories.error) throw categories.error

  return (
    <div className="min-h-screen bg-[#FAF7F1] px-4 py-6 font-outfit text-[#141414] md:px-10 md:py-10" style={{ colorScheme: 'light' }}>
      <OffersClient
        offers={(offers.data ?? []) as Offer[]}
        categories={(categories.data ?? []) as unknown as OfferCategory[]}
      />
    </div>
  )
}
