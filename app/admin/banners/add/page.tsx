import { notFound } from 'next/navigation'
import { requireAdminPath } from '@/lib/admin-access'
import type { Banner } from '@/lib/banners'
import BannerForm, { type LinkGroup } from './BannerForm'

export const dynamic = 'force-dynamic'

// Add a banner, or change one with ?edit_id=…
export default async function AddBannerPage({ searchParams }: { searchParams: Promise<{ edit_id?: string }> }) {
  const [{ edit_id }, db] = await Promise.all([searchParams, requireAdminPath('/admin/banners')])
  const [banner, categories] = await Promise.all([
    edit_id ? db.from('home_banners').select('*').eq('id', edit_id).maybeSingle() : null,
    db.from('categories').select('id, name, sub_categories(id, name)').eq('is_visible', true).order('priority'),
  ])
  if (categories.error) throw categories.error
  // 22P02: the id in the address is not a real id.
  if (banner?.error && banner.error.code !== '22P02') throw banner.error
  if (edit_id && !banner?.data) notFound()

  const links: LinkGroup[] = [
    { name: 'Pages', links: [{ href: '/shop', name: 'Shop (all products)' }, { href: '/pre-order', name: 'Pre-Order' }, { href: '/video', name: 'Reels' }, { href: '/about', name: 'About' }] },
    ...categories.data.map((category) => ({
      name: category.name,
      links: [
        { href: `/categories/${category.id}`, name: `All ${category.name}` },
        ...category.sub_categories.map((sub) => ({ href: `/categories/${category.id}/${sub.id}`, name: sub.name })),
      ],
    })),
  ]

  return (
    <div className="min-h-screen bg-[#FAF7F1] px-4 py-6 font-outfit text-[#141414] md:px-10 md:py-10" style={{ colorScheme: 'light' }}>
      <BannerForm key={edit_id ?? 'new'} banner={(banner?.data ?? null) as Banner | null} links={links} />
    </div>
  )
}
