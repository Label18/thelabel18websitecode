'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Check, Search } from 'lucide-react'

export type PickerProduct = {
  id: string
  name: string
  sku: string | null
  image_url: string | null
  category_id: string | null
  sub_category_id: string | null
  is_pre_order: boolean
  /** Lowest price of its options. */
  price: number | null
  /** Set when shoppers would not see it as a suggestion. */
  status: 'Hidden' | 'Sold out' | null
}
export type PickerSubCategory = { id: string; name: string }

export function Photo({ product, className }: { product: PickerProduct; className: string }) {
  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-lg bg-stone-100 ${className}`}>
      {product.image_url && <Image src={product.image_url} alt="" fill sizes="80px" loading="lazy" className="object-cover object-top" />}
    </span>
  )
}

export const StatusTag = ({ status }: { status: PickerProduct['status'] }) =>
  status && <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">{status}</span>

const PAGE = 60

/** Searchable product rows with photos, for admin popups. */
export function ProductList({ products, subCategories, picked, disabled, onChoose, onChooseAll }: {
  products: PickerProduct[]
  subCategories: PickerSubCategory[]
  /** null when tapping a row chooses it at once. */
  picked: string[] | null
  disabled: boolean
  onChoose: (id: string) => void
  /** Adds a "Select all" button for the products the search and category show. */
  onChooseAll?: (ids: string[]) => void
}) {
  const [search, setSearch] = useState('')
  const [subId, setSubId] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const query = search.trim().toLowerCase()
  const matches = products.filter((p) => (!subId || p.sub_category_id === subId) && (!query || p.name.toLowerCase().includes(query) || p.sku?.toLowerCase().includes(query)))

  return (
    <>
      <div className="flex flex-col gap-2 px-5 pb-3 pt-4 sm:flex-row sm:px-6">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6f685d]" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setLimit(PAGE) }} aria-label="Search products" placeholder="Search by name or SKU…" className="w-full rounded-xl border border-[#E4DDCE] bg-[#FAF7F1] py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-[#141414]" />
        </div>
        <select value={subId} onChange={(e) => { setSubId(e.target.value); setLimit(PAGE) }} aria-label="Category" className="rounded-xl border border-[#E4DDCE] bg-[#FAF7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#141414]">
          <option value="">All categories</option>
          {subCategories.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
        </select>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 sm:px-6">
        {onChooseAll && matches.length > 0 && (
          <div className="flex items-center justify-between gap-3 pb-2.5 text-sm">
            <span className="text-[#6f685d]">{matches.length} product{matches.length === 1 ? '' : 's'}</span>
            <button type="button" disabled={disabled} onClick={() => onChooseAll(matches.map((p) => p.id))} className="font-semibold underline underline-offset-2 hover:no-underline">
              Select all {matches.length}
            </button>
          </div>
        )}
        <ul className="grid gap-2 sm:grid-cols-2">
          {matches.slice(0, limit).map((product) => {
            const on = !!picked?.includes(product.id)
            return (
              <li key={product.id} className="min-w-0">
                <button
                  type="button"
                  aria-pressed={picked ? on : undefined}
                  disabled={disabled}
                  onClick={() => onChoose(product.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-2 text-left transition-colors ${on ? 'border-[#141414] bg-[#FAF7F1]' : 'border-[#E4DDCE] hover:border-[#141414]'}`}
                >
                  <Photo product={product} className="h-14 w-12" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{product.name}</span>
                    {product.sku && <span className="block truncate text-xs text-[#6f685d]">{product.sku}</span>}
                  </span>
                  <StatusTag status={product.status} />
                  {on && <Check size={16} className="shrink-0" />}
                </button>
              </li>
            )
          })}
        </ul>
        {matches.length === 0 && <p className="py-8 text-center text-sm text-[#6f685d]">No products found.</p>}
        {matches.length > limit && (
          <button type="button" onClick={() => setLimit(limit + PAGE)} className="mt-3 w-full rounded-xl border border-[#E4DDCE] py-2.5 text-sm font-semibold hover:border-[#141414]">Show more ({matches.length - limit})</button>
        )}
      </div>
    </>
  )
}
