import { requireAdminPath } from '@/lib/admin-access'
import { preOrderSetupMissing } from '@/lib/admin-products'
import PreOrderSetup from '@/components/admin/PreOrderSetup'
import PreOrdersClient, { type PreOrder } from './PreOrdersClient'

export const dynamic = 'force-dynamic'

export default async function AdminPreOrdersPage() {
  const db = await requireAdminPath('/admin/pre-orders')

  const loadOrders = async () => {
    const orders: PreOrder[] = []
    // Supabase returns a limited number of rows per request.
    for (let from = 0; ; from += 500) {
      const { data, error } = await db
        .from('orders')
        .select(`
          id, status, total, created_at, payment_method, payment_status,
          ship_full_name, ship_phone, ship_line1, ship_line2, ship_city, ship_state, ship_postal_code, ship_country,
          items:order_items (
            id, product_name, variation_label, quantity, line_total, is_pre_order,
            product_variations ( image_url, image_urls ), products ( image_url )
          ),
          has_pre_order:order_items!inner ( id )
        `)
        .eq('has_pre_order.is_pre_order', true)
        .eq('payment_status', 'paid')
        .order('created_at', { ascending: false }).order('id')
        .range(from, from + 499)
      if (error) return { orders, error }
      orders.push(...(data as unknown as PreOrder[]))
      if (data.length < 500) return { orders, error: null }
    }
  }

  if (await preOrderSetupMissing(db)) return <PreOrderSetup />
  const { orders, error } = await loadOrders()
  if (error) throw error

  return (
    <div className="min-h-screen bg-[#FAF7F1] px-4 py-6 font-outfit text-[#141414] md:px-10 md:py-10" style={{ colorScheme: 'light' }}>
      <PreOrdersClient orders={orders} />
    </div>
  )
}
