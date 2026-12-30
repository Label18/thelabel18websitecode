'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Poppins } from 'next/font/google'
import { AlertCircle, CalendarClock, CheckCircle2, ListOrdered, Search, Truck } from 'lucide-react'
import toast from 'react-hot-toast'
import { PRE_ORDER_TIME, preOrderSendBy } from '@/lib/pre-orders'
import { setPreOrderStatus } from './actions'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })

export type PreOrder = {
  id: string
  status: string
  total: number
  created_at: string
  payment_method: string | null
  payment_status: string | null
  ship_full_name: string
  ship_phone: string
  ship_line1: string
  ship_line2: string | null
  ship_city: string
  ship_state: string
  ship_postal_code: string
  ship_country: string
  items: {
    id: string
    product_name: string
    variation_label: string | null
    quantity: number
    line_total: number
    is_pre_order: boolean
    product_variations: { image_url: string | null; image_urls: string[] | null } | null
    products: { image_url: string | null } | null
  }[]
}

const STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']
const STATUS_STYLES: Record<string, string> = {
  pending: 'border-amber-300 bg-amber-50 text-amber-800',
  confirmed: 'border-sky-300 bg-sky-50 text-sky-800',
  shipped: 'border-indigo-300 bg-indigo-50 text-indigo-800',
  delivered: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  cancelled: 'border-rose-300 bg-rose-50 text-rose-700',
}
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const rupees = (amount: number) => `₹${Number(amount).toLocaleString('en-IN')}`
const isOpen = (order: PreOrder) => order.status === 'pending' || order.status === 'confirmed'

type ActionResult = { ok: true } | { ok: false; error: string }
const attempt = (action: () => Promise<ActionResult>) =>
  action().catch((): ActionResult => ({ ok: false, error: 'Could not reach the server. Please try again.' }))

const daysLeft = (order: PreOrder) => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  return Math.round((Date.parse(preOrderSendBy(order.created_at)) - Date.parse(today)) / 86_400_000)
}

/** "3 February", with how many days are left while the order is still to be sent. */
function SendBy({ order }: { order: PreOrder }) {
  const date = preOrderSendBy(order.created_at)
  const left = daysLeft(order)
  const label = new Date(date).toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <div suppressHydrationWarning>
      <p className="font-semibold text-black">{label}</p>
      {isOpen(order) && (
        <p className={`text-sm ${left < 0 ? 'font-semibold text-rose-700' : left <= 5 ? 'font-semibold text-amber-800' : 'text-stone-600'}`}>
          {left < 0 ? `Late by ${-left} ${left === -1 ? 'day' : 'days'}` : left === 0 ? 'Send today' : `${left} ${left === 1 ? 'day' : 'days'} left`}
        </p>
      )}
    </div>
  )
}

export default function PreOrdersClient({ orders }: { orders: PreOrder[] }) {
  const open = orders.filter(isOpen)

  return (
    <div className={poppins.className}>
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white px-4 py-5 shadow-sm md:flex-row md:items-center md:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black">Pre-Orders</h1>
          <p className="mt-1 text-sm font-medium text-stone-600">Paid customer orders to send within {PRE_ORDER_TIME.toLowerCase()}.</p>
        </div>
        <Link href="/admin/products/pre-orders" className="flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-black hover:bg-stone-50">
          <ListOrdered size={15} /> Pre-Order List
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {[
          { label: 'To Send', value: open.length, icon: <Truck size={18} />, style: 'bg-amber-50 text-amber-700' },
          { label: 'Late', value: open.filter((order) => daysLeft(order) < 0).length, icon: <AlertCircle size={18} />, style: 'bg-rose-50 text-rose-600' },
          { label: 'All Pre-Orders', value: orders.length, icon: <CheckCircle2 size={18} />, style: 'bg-emerald-50 text-emerald-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm last:col-span-2 sm:gap-4 sm:p-5 md:last:col-span-1">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.style}`}>{stat.icon}</div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">{stat.label}</p>
              <p className="mt-0.5 text-2xl font-bold text-black" suppressHydrationWarning>{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <Orders orders={orders} />
    </div>
  )
}

function Orders({ orders }: { orders: PreOrder[] }) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [pending, startTransition] = useTransition()
  const query = search.trim().toLowerCase()
  const visible = orders.filter((order) =>
    (status === 'all' || order.status === status) &&
    (!query || [order.id, order.ship_full_name, order.ship_phone, ...order.items.map((item) => item.product_name)].some((text) => text?.toLowerCase().includes(query)))
  )

  function change(order: PreOrder, next: string) {
    startTransition(async () => {
      const result = await attempt(() => setPreOrderStatus(order.id, next))
      if (result.ok) toast.success(`Status changed to ${capital(next)}`)
      else toast.error(result.error)
    })
  }

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search pre-orders" placeholder="Search by order, name, phone or product…" className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-black outline-none focus:border-black" />
        </div>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-[#E4DDCE] bg-[#FAF7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#141414]">
          <option value="all">All Statuses</option>
          {STATUSES.map((value) => <option key={value} value={value}>{capital(value)}</option>)}
        </select>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-600">
          {orders.length === 0 ? 'No pre-orders yet. Paid pre-orders will show here.' : 'No pre-orders match your search.'}
        </p>
      ) : (
        <ul className="space-y-4">
          {visible.map((order) => (
            <li key={order.id} className="grid min-w-0 gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5 lg:grid-cols-[1.6fr_1.2fr_1fr_auto] lg:gap-6">
              <div className="min-w-0 space-y-3">
                <p className="text-sm text-stone-600" suppressHydrationWarning>
                  <span className="font-semibold text-black">#{order.id.slice(0, 8).toUpperCase()}</span> · {new Date(order.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
                {order.items.map((item) => {
                  const image = item.product_variations?.image_urls?.[0] || item.product_variations?.image_url || item.products?.image_url
                  return (
                    <div key={item.id} className="flex items-center gap-3">
                      <span className="relative block h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-stone-100">{image && <Image src={image} alt="" fill sizes="48px" className="object-cover object-top" />}</span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-black">{item.product_name}</p>
                        <p className="text-sm text-stone-600">{[item.variation_label, `Qty ${item.quantity}`].filter(Boolean).join(' · ')}</p>
                        {!item.is_pre_order && <p className="text-xs font-medium text-stone-500">Normal item, in stock</p>}
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="min-w-0 text-sm text-stone-600">
                <p className="font-semibold text-black">{order.ship_full_name}</p>
                <p>{order.ship_phone}</p>
                <p className="mt-1 break-words">{[order.ship_line1, order.ship_line2, order.ship_city, order.ship_state, order.ship_postal_code].filter(Boolean).join(', ')}</p>
              </div>
              <div>
                <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500"><CalendarClock size={14} /> Send by</p>
                <SendBy order={order} />
              </div>
              <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-end lg:justify-start">
                <p className="text-lg font-bold text-black">{rupees(order.total)}</p>
                <select aria-label={`Status of order ${order.id.slice(0, 8).toUpperCase()}`} value={order.status} disabled={pending} onChange={(e) => change(order, e.target.value)} className={`rounded-xl border px-3 py-2 text-sm font-semibold outline-none disabled:opacity-60 ${STATUS_STYLES[order.status] ?? 'border-stone-300 bg-white'}`}>
                  {STATUSES.map((value) => <option key={value} value={value}>{capital(value)}</option>)}
                </select>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
