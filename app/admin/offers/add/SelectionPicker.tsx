'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import { Check, Layers, Plus, Shirt, ShoppingBag, Store, Tag, X } from 'lucide-react'
import { ProductList, type PickerProduct } from '@/components/admin/ProductPicker'
import { categoryIdsOf, subCategoryIdsOf, type OfferScope, type OfferSelection } from '@/lib/offers'
import type { OfferCategory } from '../OffersClient'

const SCOPES: { value: OfferScope; label: string; icon: ReactNode }[] = [
  { value: 'store', label: 'Whole store', icon: <Store size={18} /> },
  { value: 'category', label: 'Categories', icon: <Tag size={18} /> },
  { value: 'sub_category', label: 'Sub-categories', icon: <Layers size={18} /> },
  { value: 'products', label: 'Selected products', icon: <ShoppingBag size={18} /> },
]

function ScopeButton({ on, icon, label, onClick }: { on: boolean; icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left text-sm font-medium transition-colors ${on ? 'border-[#8B7355] bg-[#F3ECDF] text-[#141414]' : 'border-[#E4DDCE] bg-white text-[#141414] hover:border-[#C9BBA0] hover:bg-[#FAF7F1]'}`}
    >
      <span className={on ? 'text-[#6B5636]' : 'text-[#6f685d]'}>{icon}</span>
      {label}
    </button>
  )
}

/** Where the items of one side of the offer come from. */
export default function SelectionPicker({ title, value, onChange, same, categories, products }: {
  title: string
  value: OfferSelection
  onChange: (value: OfferSelection) => void
  same?: { on: boolean; choose: () => void }
  categories: OfferCategory[]
  products: PickerProduct[]
}) {
  const scope = same?.on ? null : value.scope

  return (
    <div role="group" aria-label={title}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        {same && <ScopeButton on={same.on} icon={<Check size={18} />} label="Same as step 2" onClick={same.choose} />}
        {SCOPES.map((option) => (
          <ScopeButton key={option.value} on={scope === option.value} icon={option.icon} label={option.label} onClick={() => onChange({ ...value, scope: option.value })} />
        ))}
      </div>

      {scope === 'category' && (
        <PhotoChoices
          groups={[{ id: 'all', name: 'Choose one or more categories', options: categories }]}
          selected={categoryIdsOf(value)}
          onChange={(category_ids) => onChange({ ...value, category_ids, category_id: null })}
        />
      )}
      {scope === 'sub_category' && (
        <PhotoChoices
          groups={categories.filter((c) => c.sub_categories.length > 0).map((c) => ({ id: c.id, name: c.name, options: c.sub_categories }))}
          selected={subCategoryIdsOf(value)}
          onChange={(sub_category_ids) => onChange({ ...value, sub_category_ids, sub_category_id: null })}
        />
      )}
      {scope === 'products' && (
        <ChosenProducts title={title} categories={categories} products={products} ids={value.product_ids} onChange={(product_ids) => onChange({ ...value, product_ids })} />
      )}
    </div>
  )
}

/** Photo cards to tick. Each group has its own "select all". */
function PhotoChoices({ groups, selected, onChange }: {
  groups: { id: string; name: string; options: { id: string; name: string; image_url?: string | null }[] }[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  if (groups.every((group) => group.options.length === 0)) return <p className="mt-4 text-sm text-[#6f685d]">Nothing to choose yet.</p>
  return (
    <div className="mt-5 space-y-5">
      {groups.map((group) => {
        const ids = group.options.map((option) => option.id)
        const others = selected.filter((id) => !ids.includes(id))
        const all = ids.every((id) => selected.includes(id))
        return (
          <div key={group.id} role="group" aria-label={group.name}>
            <div className="mb-2.5 flex items-center justify-between gap-3 text-sm">
              <p className="font-semibold">{group.name}</p>
              <button type="button" aria-label={`${all ? 'Clear' : 'Select all'}: ${group.name}`} onClick={() => onChange(all ? others : [...others, ...ids])} className="shrink-0 font-medium underline underline-offset-2 hover:no-underline">
                {all ? 'Clear' : 'Select all'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {group.options.map((option) => {
                const on = selected.includes(option.id)
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => onChange(on ? selected.filter((id) => id !== option.id) : [...selected, option.id])}
                    className={`relative overflow-hidden rounded-xl border-2 bg-white text-left transition-colors ${on ? 'border-[#8B7355]' : 'border-[#E4DDCE] hover:border-[#C9BBA0]'}`}
                  >
                    <span className="relative flex aspect-[4/3] items-center justify-center bg-[#F1ECE1] text-[#9b9282]">
                      {option.image_url ? <Image src={option.image_url} alt="" fill sizes="220px" className="object-cover object-top" /> : <Shirt size={26} />}
                    </span>
                    <span className={`block px-3 py-2.5 text-sm font-semibold ${on ? 'bg-[#F3ECDF]' : ''}`}>{option.name}</span>
                    <span className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 ${on ? 'border-white bg-[#6B5636] text-white' : 'border-white bg-black/25 text-transparent'}`}>
                      <Check size={14} strokeWidth={3} />
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

const SHOWN = 8

function ChosenProducts({ title, categories, products, ids, onChange }: {
  title: string
  categories: OfferCategory[]
  products: PickerProduct[]
  ids: string[]
  onChange: (ids: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const chosen = products.filter((product) => ids.includes(product.id))
  const visible = showAll ? chosen : chosen.slice(0, SHOWN)

  return (
    <div className="mt-5">
      {chosen.length === 0 ? (
        <button type="button" onClick={() => setOpen(true)} className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-[#CFC5B0] bg-[#FAF7F1] px-4 py-8 text-center transition-colors hover:border-[#8B7355]">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F3ECDF] text-[#6B5636]"><Plus size={20} /></span>
          <span className="text-base font-semibold">Choose products</span>
          <span className="text-sm text-[#6f685d]">See photos, search, and pick as many as you want</span>
        </button>
      ) : (
        <>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="font-semibold">{chosen.length} product{chosen.length === 1 ? '' : 's'} selected</p>
            <span className="flex gap-4 font-medium">
              <button type="button" onClick={() => onChange([])} className="underline underline-offset-2 hover:no-underline">Clear</button>
              <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 underline underline-offset-2 hover:no-underline"><Plus size={15} />Add or change</button>
            </span>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visible.map((product) => (
              <li key={product.id} className="relative min-w-0 overflow-hidden rounded-xl border border-[#E4DDCE] bg-white">
                <span className="relative flex aspect-square items-center justify-center bg-[#F1ECE1] text-[#9b9282]">
                  {product.image_url ? <Image src={product.image_url} alt="" fill sizes="220px" loading="lazy" className="object-cover object-top" /> : <Shirt size={26} />}
                </span>
                <span className="block px-3 py-2.5 text-sm">
                  <span className="block truncate font-medium" title={product.name}>{product.name}</span>
                  <span className="text-[#6f685d]">{product.status ?? (product.price !== null && `₹${product.price.toLocaleString('en-IN')}`)}</span>
                </span>
                <button type="button" onClick={() => onChange(ids.filter((id) => id !== product.id))} aria-label={`Remove ${product.name}`} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#141414] shadow hover:bg-[#F3ECDF]">
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
          {chosen.length > SHOWN && (
            <button type="button" onClick={() => setShowAll(!showAll)} className="mt-3 w-full rounded-xl border border-[#E4DDCE] py-2.5 text-sm font-semibold hover:border-[#C9BBA0] hover:bg-[#FAF7F1]">
              {showAll ? 'Show fewer' : `Show all ${chosen.length}`}
            </button>
          )}
        </>
      )}
      {open && <ProductDialog title={title} categories={categories} products={products} ids={ids} onClose={() => setOpen(false)} onDone={(next) => { onChange(next); setOpen(false) }} />}
    </div>
  )
}

function ProductDialog({ title, categories, products, ids, onClose, onDone }: {
  title: string
  categories: OfferCategory[]
  products: PickerProduct[]
  ids: string[]
  onClose: () => void
  onDone: (ids: string[]) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [picked, setPicked] = useState(ids)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element?.close()
      document.body.style.overflow = ''
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-label={`${title}: choose products`}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      // The popup is inside the offer form: Enter in the search box must not save the offer.
      onKeyDown={(event) => { if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault() }}
      className="fixed inset-0 m-auto h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-hidden rounded-2xl border border-[#E4DDCE] bg-[#FFFEFB] p-0 text-[#141414] shadow-[0_24px_60px_rgba(0,0,0,0.15)] backdrop:bg-black/40 backdrop:backdrop-blur-sm"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-[#E4DDCE] px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-semibold">Choose products</h2>
            <p className="text-sm text-[#6f685d]">{title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-[#6f685d] hover:bg-[#FAF7F1] hover:text-[#141414]"><X size={18} /></button>
        </div>
        <ProductList
          products={products}
          subCategories={categories.flatMap((c) => c.sub_categories)}
          picked={picked}
          disabled={false}
          onChoose={(id) => setPicked((now) => (now.includes(id) ? now.filter((other) => other !== id) : [...now, id]))}
          onChooseAll={(all) => setPicked((now) => [...new Set([...now, ...all])])}
        />
        <div className="flex items-center gap-3 border-t border-[#E4DDCE] px-5 py-4 sm:px-6">
          <p aria-live="polite" className="flex-1 text-sm font-semibold">{picked.length} selected</p>
          {picked.length > 0 && <button type="button" onClick={() => setPicked([])} className="px-2 text-sm font-medium underline underline-offset-2 hover:no-underline">Clear</button>}
          <button type="button" onClick={() => onDone(picked)} className="rounded-xl bg-[#141414] px-8 py-3 text-sm font-semibold text-white hover:opacity-90">Done</button>
        </div>
      </div>
    </dialog>
  )
}
