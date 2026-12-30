'use server'

import { revalidatePath } from 'next/cache'
import { requireAdminPath } from '@/lib/admin-access'

// Returned rather than thrown: production builds hide thrown server action messages.
type Result = { ok: true } | { ok: false; error: string }

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const isId = (value: unknown): value is string => typeof value === 'string' && UUID.test(value)
const STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']

export async function setPreOrderStatus(orderId: string, status: string): Promise<Result> {
  try {
    const db = await requireAdminPath('/admin/pre-orders')
    if (!isId(orderId) || !STATUSES.includes(status)) return { ok: false, error: 'Order or status not found.' }
    const { error } = await db.from('orders').update({ status }).eq('id', orderId).select('id').single()
    if (error) throw error
    revalidatePath('/admin/pre-orders')
    revalidatePath('/admin/orders')
    return { ok: true }
  } catch (error) {
    console.error('Pre-order status update failed:', error)
    return { ok: false, error: 'Could not update the status. Please try again.' }
  }
}
