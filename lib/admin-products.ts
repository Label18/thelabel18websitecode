import type { SupabaseClient } from '@supabase/supabase-js'
import type { PickerProduct } from '@/components/admin/ProductPicker'

/** Every product, for admin popups. Supabase returns at most 1,000 rows per request. */
export async function loadPickerProducts(db: SupabaseClient) {
  const products: PickerProduct[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('products')
      .select('id, name, sku, image_url, is_visible, is_pre_order, category_id, sub_category_id, product_variations(image_url, price, stock_quantity, is_visible)')
      .order('name').order('id')
      .range(from, from + 999)
    if (error) throw error
    products.push(...data.map(({ product_variations: variations, is_visible, is_pre_order, ...product }) => ({
      ...product,
      is_pre_order: !!is_pre_order,
      price: variations.length ? Math.min(...variations.map((v) => Number(v.price))) : null,
      image_url: product.image_url || variations.find((v) => v.image_url)?.image_url || null,
      status: !is_visible ? 'Hidden' as const : is_pre_order || variations.some((v) => v.is_visible && v.stock_quantity > 0) ? null : 'Sold out' as const,
    })))
    if (data.length < 1000) return products
  }
}

/** True until add_pre_orders.sql has been run in Supabase. */
export async function preOrderSetupMissing(db: SupabaseClient) {
  const { error } = await db.from('order_items').select('is_pre_order').limit(1)
  if (!error) return false
  if (error.code === '42703' || error.code === 'PGRST204') return true
  throw error
}
