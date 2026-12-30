import { notFound } from 'next/navigation'
import { requireAdminPath } from '@/lib/admin-access'
import { loadPickerProducts } from '@/lib/admin-products'
import type { Offer } from '@/lib/offers'
import type { OfferCategory } from '../OffersClient'
import OfferForm from './OfferForm'

export const dynamic = 'force-dynamic'

// Add an offer, or change one with ?edit_id=…
export default async function AddOfferPage({ searchParams }: { searchParams: Promise<{ edit_id?: string }> }) {
  const [{ edit_id }, db] = await Promise.all([searchParams, requireAdminPath('/admin/offers')])
  const [offer, categories, products] = await Promise.all([
    edit_id ? db.from('offers').select('*').eq('id', edit_id).maybeSingle() : null,
    db.from('categories').select('id, name, image_url, sub_categories(id, name, image_url)').order('priority'),
    loadPickerProducts(db),
  ])
  if (categories.error) throw categories.error
  // 22P02: the id in the address is not a real id.
  if (offer?.error && offer.error.code !== '22P02') throw offer.error
  if (edit_id && !offer?.data) notFound()

  return (
    <div className="min-h-screen bg-[#FAF7F1] px-4 py-6 font-outfit text-[#141414] md:px-10 md:py-10" style={{ colorScheme: 'light' }}>
      <OfferForm
        key={edit_id ?? 'new'}
        offer={(offer?.data ?? null) as Offer | null}
        categories={(categories.data ?? []) as unknown as OfferCategory[]}
        products={products}
      />
    </div>
  )
}
