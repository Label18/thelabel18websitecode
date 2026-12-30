'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { Poppins } from 'next/font/google'
import { CalendarClock, ExternalLink, Eye, EyeOff, Package, Pencil, Plus, Rocket, Search, Trash2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { Photo, ProductList, type PickerProduct, type PickerSubCategory } from '@/components/admin/ProductPicker'
import { PRE_ORDER_TIME } from '@/lib/pre-orders'
import { deletePreOrderProduct, setPreOrder, setPreOrderVisible } from './actions'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })

const attempt = (action: () => ReturnType<typeof setPreOrder>) =>
  action().catch((): Awaited<ReturnType<typeof setPreOrder>> => ({ ok: false, error: 'Could not reach the server. Please try again.' }))

export default function PreOrderListClient({ products, subCategories }: { products: PickerProduct[]; subCategories: PickerSubCategory[] }) {
  const [adding, setAdding] = useState(false)
  const [search, setSearch] = useState('')
  const [subId, setSubId] = useState('')
  const [show, setShow] = useState<'all' | 'visible' | 'hidden'>('all')
  const [pending, startTransition] = useTransition()
  const listed = products.filter((product) => product.is_pre_order)
  const hidden = listed.filter((product) => product.status === 'Hidden').length
  const names = new Map(subCategories.map((sub) => [sub.id, sub.name]))
  const category = (product: PickerProduct) => names.get(product.sub_category_id ?? '') ?? '—'
  const query = search.trim().toLowerCase()
  const visible = listed.filter((product) =>
    (show === 'all' || (product.status === 'Hidden') === (show === 'hidden')) &&
    (!subId || product.sub_category_id === subId) &&
    (!query || product.name.toLowerCase().includes(query) || product.sku?.toLowerCase().includes(query))
  )

  function run(action: () => ReturnType<typeof setPreOrder>, done: string) {
    startTransition(async () => {
      const result = await attempt(action)
      if (result.ok) toast.success(done)
      else toast.error(result.error)
    })
  }

  function launch(product: PickerProduct) {
    if (!window.confirm(`Launch "${product.name}"? It moves from Pre-Order to the shop and sells from its stock, so check its stock first. Pre-orders already placed do not change.`)) return
    run(() => setPreOrder([product.id], false), 'Launched in the shop')
  }

  function remove(product: PickerProduct) {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) return
    run(() => deletePreOrderProduct(product.id), 'Product deleted')
  }

  const price = (product: PickerProduct) => (product.price === null ? '—' : `₹${product.price.toLocaleString('en-IN')}`)
  const status = (product: PickerProduct) => (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${product.status === 'Hidden' ? 'bg-stone-100 text-stone-600' : 'bg-emerald-50 text-emerald-700'}`}>
      {product.status === 'Hidden' ? 'Hidden' : 'On Website'}
    </span>
  )
  const actions = (product: PickerProduct) => (
    <div className="flex items-center justify-end gap-1.5">
      <Link href={`/product/${product.id}`} target="_blank" aria-label={`View ${product.name}`} title="View on website" className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-black"><ExternalLink size={16} /></Link>
      <Link href={`/admin/products/add?edit_id=${product.id}`} aria-label={`Edit ${product.name}`} title="Edit product" className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-black"><Pencil size={16} /></Link>
      <button type="button" disabled={pending} onClick={() => run(() => setPreOrderVisible(product.id, product.status === 'Hidden'), product.status === 'Hidden' ? 'Now on the website' : 'Hidden from the website')} aria-label={`${product.status === 'Hidden' ? 'Show' : 'Hide'} ${product.name}`} title={product.status === 'Hidden' ? 'Show on website' : 'Hide from website'} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-black disabled:opacity-50">{product.status === 'Hidden' ? <EyeOff size={16} /> : <Eye size={16} />}</button>
      <button type="button" disabled={pending} onClick={() => remove(product)} aria-label={`Delete ${product.name}`} title="Delete" className="rounded-lg p-2 text-stone-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"><Trash2 size={16} /></button>
      <button type="button" disabled={pending} onClick={() => launch(product)} aria-label={`Launch ${product.name}`} className="ml-1 flex items-center gap-1.5 rounded-lg bg-black px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"><Rocket size={14} /> Launch</button>
    </div>
  )

  return (
    <div className={poppins.className}>
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white px-4 py-5 shadow-sm md:px-6 xl:flex-row xl:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black">Pre-Order List</h1>
          <p className="mt-1 text-sm font-medium text-stone-600">
            Launching soon · shown only on the Pre-Order page · sent within {PRE_ORDER_TIME.toLowerCase()}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/pre-order" target="_blank" className="flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-black hover:bg-stone-50">
            <ExternalLink size={15} /> View Page
          </Link>
          <button type="button" onClick={() => setAdding(true)} className="flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-black hover:bg-stone-50">
            Choose Existing
          </button>
          <Link href="/admin/products/add?pre_order=1" className="flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-black px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90">
            <Plus size={15} /> Add New Pre-Order
          </Link>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {([
          { value: 'all', label: 'All Products', count: listed.length, icon: <Package size={18} />, style: 'bg-stone-100 text-stone-600' },
          { value: 'visible', label: 'On Website', count: listed.length - hidden, icon: <Eye size={18} />, style: 'bg-emerald-50 text-emerald-600' },
          { value: 'hidden', label: 'Hidden', count: hidden, icon: <EyeOff size={18} />, style: 'bg-rose-50 text-rose-500' },
        ] as const).map((stat) => (
          <button key={stat.value} type="button" aria-pressed={show === stat.value} onClick={() => setShow(stat.value)} className={`flex items-center gap-3 rounded-2xl border bg-white p-3.5 text-left shadow-sm transition-colors first:col-span-2 sm:gap-4 sm:p-5 md:first:col-span-1 ${show === stat.value ? 'border-black' : 'border-stone-200 hover:border-stone-400'}`}>
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.style}`}>{stat.icon}</span>
            <span>
              <span className="block text-xs font-semibold uppercase tracking-wider text-stone-500">{stat.label}</span>
              <span className="mt-0.5 block text-2xl font-bold text-black">{stat.count}</span>
            </span>
          </button>
        ))}
      </div>

      {listed.length > 0 && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search pre-order products" placeholder="Search by name or SKU…" className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-black outline-none focus:border-black" />
          </div>
          <select aria-label="Category" value={subId} onChange={(e) => setSubId(e.target.value)} className="rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-black outline-none focus:border-black">
            <option value="">All categories</option>
            {subCategories.filter((sub) => listed.some((product) => product.sub_category_id === sub.id)).map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
          </select>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white px-6 py-14 text-center shadow-sm">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-black text-[#e6c35c]"><CalendarClock size={24} /></span>
          <p className="font-semibold text-black">{listed.length === 0 ? 'No pre-order products yet' : show === 'hidden' && hidden === 0 ? 'No hidden products' : 'No products match your search'}</p>
          {listed.length === 0 && <p className="mt-1 text-sm text-stone-600">Press “Add New Pre-Order” to add a product that is launching soon.</p>}
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm xl:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-[11px] uppercase tracking-wider text-stone-500">
                  {['Image', 'Product Name', 'Category', 'Price', 'Status'].map((title) => <th key={title} className="px-5 py-3 font-semibold">{title}</th>)}
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((product) => (
                  <tr key={product.id} className="border-t border-stone-100 hover:bg-stone-50">
                    <td className="px-5 py-3"><Photo product={product} className="h-16 w-14" /></td>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-black">{product.name}</p>
                      {product.sku && <p className="mt-0.5 text-xs text-stone-600">{product.sku}</p>}
                    </td>
                    <td className="px-5 py-3 text-stone-700">{category(product)}</td>
                    <td className="whitespace-nowrap px-5 py-3 font-semibold text-black">{price(product)}</td>
                    <td className="whitespace-nowrap px-5 py-3">{status(product)}</td>
                    <td className="px-5 py-3">{actions(product)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
            {visible.map((product) => (
              <li key={product.id} className="flex min-w-0 flex-col justify-between rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
                <div className="flex gap-3">
                  <Photo product={product} className="h-24 w-20" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 font-semibold text-black">{product.name}</p>
                    <p className="truncate text-sm text-stone-600">{[product.sku, category(product)].filter(Boolean).join(' · ')}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2"><p className="font-semibold text-black">{price(product)}</p>{status(product)}</div>
                  </div>
                </div>
                <div className="mt-2 border-t border-stone-100 pt-2">{actions(product)}</div>
              </li>
            ))}
          </ul>
        </>
      )}

      {adding && <AddDialog products={products.filter((product) => !product.is_pre_order)} subCategories={subCategories} onClose={() => setAdding(false)} />}
    </div>
  )
}

function AddDialog({ products, subCategories, onClose }: { products: PickerProduct[]; subCategories: PickerSubCategory[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element?.close()
      document.body.style.overflow = ''
    }
  }, [])

  function save() {
    startTransition(async () => {
      const result = await attempt(() => setPreOrder(picked, true))
      if (!result.ok) { setError(result.error); return }
      toast.success(`${picked.length} ${picked.length === 1 ? 'product' : 'products'} moved`)
      onClose()
    })
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="pre-order-title"
      onCancel={(event) => { event.preventDefault(); if (!pending) onClose() }}
      className="fixed inset-0 m-auto h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-[#E4DDCE] bg-[#FFFEFB] p-0 text-[#141414] shadow-[0_24px_60px_rgba(0,0,0,0.15)] backdrop:bg-black/40 backdrop:backdrop-blur-sm"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-[#E4DDCE] px-5 py-4 sm:px-6">
          <h2 id="pre-order-title" className="flex items-center gap-2.5 text-lg font-medium"><CalendarClock size={19} /> Move Products to Pre-Order</h2>
          <button type="button" disabled={pending} onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-[#6f685d] hover:bg-[#FAF7F1] hover:text-[#141414]"><X size={18} /></button>
        </div>
        <ProductList
          products={products}
          subCategories={subCategories}
          picked={picked}
          disabled={pending}
          onChoose={(id) => setPicked((current) => (current.includes(id) ? current.filter((other) => other !== id) : [...current, id]))}
        />
        <div className="border-t border-[#E4DDCE] px-5 py-4 sm:px-6">
          {error && <p role="alert" className="mb-3 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          <p className="mb-3 text-sm text-stone-600">They leave the shop and show only on the Pre-Order page until you launch them.</p>
          <div className="flex gap-3">
            <button type="button" disabled={pending} onClick={onClose} className="flex-1 rounded-xl border border-[#E4DDCE] py-3 text-sm font-semibold hover:bg-[#FAF7F1]">Cancel</button>
            <button type="button" disabled={pending || picked.length === 0} onClick={save} className="flex-1 rounded-xl bg-[#141414] py-3 text-sm font-semibold text-[#F5F1E8] transition-opacity hover:opacity-90 disabled:bg-stone-200 disabled:text-stone-600">
              {pending ? 'Saving…' : picked.length ? `Move ${picked.length} ${picked.length === 1 ? 'product' : 'products'}` : 'Choose products'}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
