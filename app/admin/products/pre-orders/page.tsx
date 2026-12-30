import { requireAdminPath } from '@/lib/admin-access'
import { loadPickerProducts, preOrderSetupMissing } from '@/lib/admin-products'
import PreOrderSetup from '@/components/admin/PreOrderSetup'
import PreOrderListClient from './PreOrderListClient'

export const dynamic = 'force-dynamic'

export default async function AdminPreOrderListPage() {
  const db = await requireAdminPath('/admin/products/pre-orders')
  if (await preOrderSetupMissing(db)) return <PreOrderSetup />
  const [products, categories] = await Promise.all([
    loadPickerProducts(db),
    db.from('sub_categories').select('id, name').order('name'),
  ])
  if (categories.error) throw categories.error

  return (
    <div className="min-h-screen bg-[#FAF7F1] px-4 py-6 font-outfit text-[#141414] md:px-10 md:py-10" style={{ colorScheme: 'light' }}>
      <PreOrderListClient products={products} subCategories={categories.data} />
    </div>
  )
}
