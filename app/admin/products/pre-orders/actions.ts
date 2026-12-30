'use server'

import { revalidatePath } from 'next/cache'
import { requireAdminPath } from '@/lib/admin-access'
import { revalidateStorefront } from '@/lib/revalidate-storefront'
import { deleteProduct } from '../list/actions'

// Returned rather than thrown: production builds hide thrown server action messages.
type Result = { ok: true } | { ok: false; error: string }

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const isId = (value: unknown): value is string => typeof value === 'string' && UUID.test(value)

/** On moves products from the shop to pre-order; off launches them in the shop. */
export async function setPreOrder(productIds: string[], on: boolean): Promise<Result> {
  try {
    const db = await requireAdminPath('/admin/products/pre-orders')
    const ids = [...new Set((Array.isArray(productIds) ? productIds : []).filter(isId))]
    if (ids.length === 0) return { ok: false, error: 'Choose at least one product.' }
    const { error } = await db.from('products').update({ is_pre_order: on === true }).in('id', ids)
    if (error) throw error
    revalidatePath('/admin/products/pre-orders')
    revalidatePath('/admin/products/list')
    revalidateStorefront()
    return { ok: true }
  } catch (error) {
    console.error('Pre-order update failed:', error)
    return { ok: false, error: 'Could not save. Please check your access and try again.' }
  }
}

export async function setPreOrderVisible(productId: string, visible: boolean): Promise<Result> {
  try {
    const db = await requireAdminPath('/admin/products/pre-orders')
    if (!isId(productId)) return { ok: false, error: 'Product not found.' }
    const { error } = await db.from('products').update({ is_visible: visible === true }).eq('id', productId).eq('is_pre_order', true)
    if (error) throw error
    revalidatePath('/admin/products/pre-orders')
    revalidateStorefront()
    return { ok: true }
  } catch (error) {
    console.error('Pre-order visibility update failed:', error)
    return { ok: false, error: 'Could not save. Please check your access and try again.' }
  }
}

export async function deletePreOrderProduct(productId: string): Promise<Result> {
  try {
    const db = await requireAdminPath('/admin/products/pre-orders')
    if (!isId(productId)) return { ok: false, error: 'Product not found.' }
    // Checked first, because deleteProduct removes the photo before the product.
    const [product, orders, posItems] = await Promise.all([
      db.from('products').select('image_url').eq('id', productId).eq('is_pre_order', true).single(),
      db.from('order_items').select('id').eq('product_id', productId).limit(1),
      db.from('pos_order_items').select('id, product_variations!inner(product_id)').eq('product_variations.product_id', productId).limit(1),
    ])
    const failed = product.error || orders.error || posItems.error
    if (failed) throw failed
    if (orders.data?.length || posItems.data?.length) return { ok: false, error: 'Customers have ordered this product, so it cannot be deleted. Hide it instead.' }
    await deleteProduct(productId, product.data!.image_url)
    revalidatePath('/admin/products/pre-orders')
    return { ok: true }
  } catch (error) {
    console.error('Pre-order product delete failed:', error)
    return { ok: false, error: 'Could not delete the product. Please try again.' }
  }
}
