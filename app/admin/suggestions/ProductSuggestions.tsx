'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { Photo, ProductList, type PickerProduct } from '@/components/admin/ProductPicker'
import { MAX_CHOSEN } from '@/lib/suggestions'
import { saveProductSuggestions } from './actions'
import type { SuggestionSubCategory } from './SuggestionsClient'

type Chosen = { product_id: string; suggested_ids: string[] }

const labelClass = 'mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#6f685d]'
const attempt = (productId: string, ids: string[]) =>
  saveProductSuggestions(productId, ids).catch(() => ({ ok: false as const, error: 'Could not reach the server. Please try again.' }))

/** Exact products to show with one product. They replace the category rule for it. */
export default function ProductSuggestions({ products, subCategories, chosen }: {
  products: PickerProduct[]
  subCategories: SuggestionSubCategory[]
  chosen: Chosen[]
}) {
  const [editing, setEditing] = useState<Chosen | 'new' | null>(null)
  const [pending, startTransition] = useTransition()
  const byId = useMemo(() => new Map(products.map((product) => [product.id, product])), [products])

  function remove(product: PickerProduct) {
    if (!window.confirm(`Remove your choices for "${product.name}"? It will use the category rule again.`)) return
    startTransition(async () => {
      const result = await attempt(product.id, [])
      if (result.ok) toast.success('Removed')
      else toast.error(result.error)
    })
  }

  return (
    <section aria-labelledby="one-product" className="mt-8">
      <div className="mb-4 flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white px-4 py-5 shadow-sm md:flex-row md:items-center md:px-6">
        <div>
          <h2 id="one-product" className="text-xl font-bold tracking-tight text-black">Choose for One Product</h2>
          <p className="mt-1 text-sm font-medium text-stone-600">Pick the exact products to show with one product, such as a blouse and necklace for a saree.</p>
        </div>
        <button type="button" onClick={() => setEditing('new')} className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90">
          <Plus size={15} /> Choose Product
        </button>
      </div>

      {chosen.length === 0 ? (
        <p className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">No product has its own suggestions yet. All products use the category rules above.</p>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {chosen.map((row) => {
            const product = byId.get(row.product_id)
            if (!product) return null
            const picks = row.suggested_ids.map((id) => byId.get(id)).filter((p): p is PickerProduct => !!p)
            return (
              <li key={row.product_id} className="flex min-w-0 gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                <Photo product={product} className="h-24 w-20" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold text-black">{product.name}</h3>
                      <p className="truncate text-sm text-stone-600">{[product.sku, `${picks.length} chosen`].filter(Boolean).join(' · ')}</p>
                    </div>
                    <div className="flex shrink-0">
                      <button type="button" disabled={pending} onClick={() => setEditing(row)} aria-label={`Edit ${product.name}`} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-black"><Pencil size={16} /></button>
                      <button type="button" disabled={pending} onClick={() => remove(product)} aria-label={`Remove choices for ${product.name}`} className="rounded-lg p-2 text-stone-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={16} /></button>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {picks.map((pick) => (
                      <span key={pick.id} title={pick.status ? `${pick.name} (${pick.status})` : pick.name} className={pick.status ? 'opacity-40' : ''}>
                        <Photo product={pick} className="h-12 w-10" />
                      </span>
                    ))}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {editing && (
        <ChooseDialog
          row={editing === 'new' ? null : editing}
          products={products}
          byId={byId}
          subCategories={subCategories}
          chosen={chosen}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}

function ChooseDialog({ row, products, byId, subCategories, chosen, onClose }: {
  row: Chosen | null
  products: PickerProduct[]
  byId: Map<string, PickerProduct>
  subCategories: SuggestionSubCategory[]
  chosen: Chosen[]
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [productId, setProductId] = useState(row?.product_id ?? null)
  const [picked, setPicked] = useState<string[]>(() => (row?.suggested_ids ?? []).filter((id) => byId.has(id)))
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const product = productId ? byId.get(productId) : undefined

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element?.close()
      document.body.style.overflow = ''
    }
  }, [])

  function chooseProduct(id: string) {
    setProductId(id)
    // A product that already has choices opens with them, so saving never wipes them by surprise.
    setPicked((chosen.find((other) => other.product_id === id)?.suggested_ids ?? []).filter((other) => byId.has(other)))
    setError(null)
  }

  function togglePick(id: string) {
    if (!picked.includes(id) && picked.length >= MAX_CHOSEN) {
      setError(`You can choose up to ${MAX_CHOSEN} products. Remove one first.`)
      return
    }
    setError(null)
    setPicked(picked.includes(id) ? picked.filter((other) => other !== id) : [...picked, id])
  }

  function save() {
    if (!product) return
    startTransition(async () => {
      const result = await attempt(product.id, picked)
      if (!result.ok) { setError(result.error); return }
      toast.success('Suggestions saved')
      onClose()
    })
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="choose-title"
      onCancel={(event) => { event.preventDefault(); if (!pending) onClose() }}
      className="fixed inset-0 m-auto h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-[#E4DDCE] bg-[#FFFEFB] p-0 text-[#141414] shadow-[0_24px_60px_rgba(0,0,0,0.15)] backdrop:bg-black/40 backdrop:backdrop-blur-sm"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-[#E4DDCE] px-5 py-4 sm:px-6">
          <h2 id="choose-title" className="flex items-center gap-2.5 text-lg font-medium"><Sparkles size={19} />{product ? 'Choose what to show with it' : 'Choose a product'}</h2>
          <button type="button" disabled={pending} onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-[#6f685d] hover:bg-[#FAF7F1] hover:text-[#141414]"><X size={18} /></button>
        </div>

        {product && (
          <div className="space-y-4 border-b border-[#E4DDCE] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <Photo product={product} className="h-14 w-12" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{product.name}</p>
                {product.sku && <p className="truncate text-sm text-[#6f685d]">{product.sku}</p>}
              </div>
              {!row && <button type="button" disabled={pending} onClick={() => { setProductId(null); setPicked([]) }} className="shrink-0 rounded-xl border border-[#E4DDCE] px-3.5 py-2 text-sm hover:border-[#141414]">Change</button>}
            </div>
            <div>
              <p className={labelClass}>Shown with it ({picked.length} of {MAX_CHOSEN})</p>
              {picked.length === 0 ? <p className="text-sm text-[#6f685d]">Tap products below to add them.</p> : (
                <ul className="flex flex-wrap gap-2">
                  {picked.map((id) => {
                    const pick = byId.get(id)!
                    return (
                      <li key={id}>
                        <button type="button" disabled={pending} onClick={() => togglePick(id)} aria-label={`Remove ${pick.name}`} title={pick.name} className="relative block">
                          <Photo product={pick} className="h-14 w-12" />
                          <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#141414] p-0.5 text-white"><X size={12} /></span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        )}

        <ProductList
          key={product ? 'picks' : 'product'}
          products={product ? products.filter((other) => other.id !== product.id) : products}
          subCategories={subCategories}
          picked={product ? picked : null}
          disabled={pending}
          onChoose={product ? togglePick : chooseProduct}
        />

        {(product || error) && (
          <div className="border-t border-[#E4DDCE] px-5 py-4 sm:px-6">
            {error && <p role="alert" className="mb-3 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
            <div className="flex gap-3">
              <button type="button" disabled={pending} onClick={onClose} className="flex-1 rounded-xl border border-[#E4DDCE] py-3 text-sm font-semibold hover:bg-[#FAF7F1]">Cancel</button>
              <button type="button" disabled={pending || picked.length === 0} onClick={save} className="flex-1 rounded-xl bg-[#141414] py-3 text-sm font-semibold text-[#F5F1E8] transition-opacity hover:opacity-90 disabled:bg-stone-200 disabled:text-stone-600">
                {pending ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  )
}
