'use client'

import { useState, useSyncExternalStore, useTransition } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Poppins } from 'next/font/google'
import { ArrowLeft, Gift, Minus, Plus, ShoppingBag } from 'lucide-react'
import toast from 'react-hot-toast'
import { fieldClass, labelClass, Problem, Required, Step } from '@/components/admin/FormParts'
import type { PickerProduct } from '@/components/admin/ProductPicker'
import { categoryIdsOf, freeSelection, hasSeparateFree, subCategoryIdsOf, type Offer, type OfferSelection } from '@/lib/offers'
import { saveOffer } from '../actions'
import type { OfferCategory } from '../OffersClient'
import SelectionPicker from './SelectionPicker'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })

const PRESETS = [[1, 1], [2, 1], [3, 1]]
const NO_SELECTION: OfferSelection = { scope: 'category', category_id: null, sub_category_id: null, product_ids: [] }
const pickSelection = (selection: OfferSelection): OfferSelection => ({
  scope: selection.scope,
  category_id: null,
  sub_category_id: null,
  product_ids: selection.product_ids,
  category_ids: categoryIdsOf(selection),
  sub_category_ids: subCategoryIdsOf(selection),
})

// datetime-local inputs use the admin's own clock.
function toLocalInput(iso: string | null) {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
/** What is still missing in a selection, or undefined. */
function selectionProblem(selection: OfferSelection) {
  if (selection.scope === 'category' && !categoryIdsOf(selection).length) return 'Choose at least one category.'
  if (selection.scope === 'sub_category' && !subCategoryIdsOf(selection).length) return 'Choose at least one sub-category.'
  if (selection.scope === 'products' && !selection.product_ids.length) return 'Choose at least one product.'
}
const noChanges = () => () => {}

/** What a selection means for the shop: its name and the products shoppers can take. */
function describe(selection: OfferSelection, categories: OfferCategory[], products: PickerProduct[]) {
  const subIds = subCategoryIdsOf(selection)
  const categoryIds = categoryIdsOf(selection)
  if (selection.scope === 'products') {
    const chosen = products.filter((p) => selection.product_ids.includes(p.id))
    return { name: 'Selected products', products: chosen.filter((p) => !p.status) }
  }
  const onSale = products.filter((p) => !p.status && !p.is_pre_order)
  if (selection.scope === 'store') return { name: 'Whole store', products: onSale }
  const names = selection.scope === 'category'
    ? categories.filter((c) => categoryIds.includes(c.id)).map((c) => c.name)
    : categories.flatMap((c) => c.sub_categories).filter((s) => subIds.includes(s.id)).map((s) => s.name)
  return {
    name: names.join(', '),
    products: onSale.filter((p) => (selection.scope === 'category' ? !!p.category_id && categoryIds.includes(p.category_id) : !!p.sub_category_id && subIds.includes(p.sub_category_id))),
  }
}

/** Add Offer, or Edit Offer when an offer is given. */
export default function OfferForm({ offer, categories, products }: {
  offer: Offer | null
  categories: OfferCategory[]
  products: PickerProduct[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState(offer?.name ?? '')
  const [buy, setBuy] = useState(offer?.buy_quantity ?? 1)
  const [free, setFree] = useState(offer?.free_quantity ?? 1)
  const [buyFrom, setBuyFrom] = useState<OfferSelection>(offer ?? NO_SELECTION)
  const [separateFree, setSeparateFree] = useState(!!offer && hasSeparateFree(offer))
  const [freeFrom, setFreeFrom] = useState<OfferSelection>(offer && hasSeparateFree(offer) ? freeSelection(offer) : NO_SELECTION)
  const [active, setActive] = useState(offer?.active ?? true)

  // Dates are filled in only in the browser: the server's clock is in another time zone.
  const mounted = useSyncExternalStore(noChanges, () => true, () => false)
  const [now] = useState(() => new Date().toISOString())
  const [startsInput, setStarts] = useState<string | null>(null)
  const [endsInput, setEnds] = useState<string | null>(null)
  const starts = startsInput ?? (mounted ? toLocalInput(offer?.starts_at ?? now) : '')
  const ends = endsInput ?? (mounted ? toLocalInput(offer?.ends_at ?? null) : '')

  // Shown after the first try to save, and gone as soon as each one is fixed.
  const [tried, setTried] = useState(false)
  const problems = {
    name: name.trim() ? undefined : 'Enter the offer name.',
    buy: selectionProblem(buyFrom),
    free: separateFree ? selectionProblem(freeFrom) : undefined,
    starts: starts ? undefined : 'Choose the start date and time.',
    ends: starts && ends && ends <= starts ? 'The end date must be after the start date.' : undefined,
  }
  const shown: Partial<typeof problems> = tried ? problems : {}
  const missing = Object.values(shown).filter(Boolean).length

  // The free quantity can never be more than the buy quantity.
  function setQuantities(nextBuy: number, nextFree: number) {
    setBuy(nextBuy)
    setFree(Math.min(nextFree, nextBuy))
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setTried(true)
    const first = (Object.keys(problems) as (keyof typeof problems)[]).find((key) => problems[key])
    if (first) {
      const field = document.getElementById(`offer-${first}`)
      field?.focus({ preventScroll: true })
      field?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    startTransition(async () => {
      const result = await saveOffer({
        id: offer?.id ?? null,
        name,
        buy_quantity: buy,
        free_quantity: free,
        buy: pickSelection(buyFrom),
        free: separateFree ? pickSelection(freeFrom) : null,
        starts_at: new Date(starts).toISOString(),
        ends_at: ends ? new Date(ends).toISOString() : null,
        active,
      }).catch(() => ({ ok: false as const, error: 'Could not reach the server. Please try again.' }))
      if (!result.ok) { setError(result.error); return }
      toast.success(offer ? 'Offer updated' : 'Offer created')
      router.push('/admin/offers')
    })
  }

  return (
    <form noValidate onSubmit={submit} className={poppins.className}>
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white px-4 py-5 shadow-sm md:flex-row md:items-center md:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black">{offer ? 'Edit Offer' : 'Add Offer'}</h1>
          <p className="mt-1 text-sm font-medium text-stone-600">Fill in the 4 steps and check the preview before saving. <span className="text-rose-600">*</span> means compulsory.</p>
        </div>
        <Link href="/admin/offers" className="flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-stone-50">
          <ArrowLeft size={15} />
          Back to Offers
        </Link>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
        <fieldset disabled={pending} className="min-w-0 space-y-5 disabled:opacity-60">
          <Step number={1} title="Name and offer type">
            <label className="block">
              <span className={labelClass}>Offer name<Required /></span>
              <input id="offer-name" aria-invalid={!!shown.name} aria-describedby="offer-name-problem" className={fieldClass(shown.name)} value={name} onChange={(e) => setName(e.target.value)} placeholder="Diwali saree offer" required maxLength={100} />
            </label>
            <Problem id="offer-name-problem" text={shown.name} />
            <p className={`${labelClass} mt-5`}>Offer type<Required /></p>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {PRESETS.map(([b, f]) => {
                const on = buy === b && free === f
                return (
                  <button
                    key={`${b}-${f}`}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setQuantities(b, f)}
                    className={`flex flex-col items-center gap-3 rounded-xl border-2 px-1 py-4 transition-colors ${on ? 'border-[#8B7355] bg-[#F3ECDF]' : 'border-[#E4DDCE] bg-white hover:border-[#C9BBA0] hover:bg-[#FAF7F1]'}`}
                  >
                    <span aria-hidden="true" className="flex items-center gap-0.5 sm:gap-1">
                      {Array.from({ length: b }, (_, i) => <ShoppingBag key={i} className="h-3.5 w-3.5 sm:h-[18px] sm:w-[18px]" />)}
                      <Plus size={12} />
                      <Gift className="h-4 w-4 text-[#9c7d23] sm:h-5 sm:w-5" />
                    </span>
                    <span className="text-center text-sm font-semibold">Buy {b} Get {f}</span>
                  </button>
                )
              })}
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Counter label="Customer buys" value={buy} max={20} onChange={(next) => setQuantities(next, free)} />
              <Counter label="Gets free" value={free} max={buy} onChange={(next) => setQuantities(buy, next)} />
            </div>
          </Step>

          <Step number={2} id="offer-buy" required problem={shown.buy} title="Customer buys from" text="Which products count for this offer?">
            <SelectionPicker title="Customer buys from" value={buyFrom} onChange={setBuyFrom} categories={categories} products={products} />
          </Step>

          <Step number={3} id="offer-free" required problem={shown.free} title="Free items come from" text="Which products can the customer take free?">
            <SelectionPicker
              title="Free items come from"
              value={freeFrom}
              onChange={(next) => { setFreeFrom(next); setSeparateFree(true) }}
              same={{ on: !separateFree, choose: () => setSeparateFree(false) }}
              categories={categories}
              products={products}
            />
          </Step>

          <Step number={4} title="When it runs">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label><span className={labelClass}>Starts<Required /></span>
                  <input id="offer-starts" type="datetime-local" required aria-invalid={!!shown.starts} aria-describedby="offer-starts-problem" value={starts} onChange={(e) => setStarts(e.target.value)} className={fieldClass(shown.starts)} />
                </label>
                <Problem id="offer-starts-problem" text={shown.starts} />
              </div>
              <div>
                <label><span className={labelClass}>Ends (optional)</span>
                  <input id="offer-ends" type="datetime-local" aria-invalid={!!shown.ends} aria-describedby="offer-ends-problem" value={ends} onChange={(e) => setEnds(e.target.value)} className={fieldClass(shown.ends)} />
                </label>
                <Problem id="offer-ends-problem" text={shown.ends} />
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between gap-4 rounded-xl bg-[#FAF7F1] px-4 py-3">
              <span className="text-sm font-medium">{active ? 'Offer is on' : 'Offer is off'}</span>
              <button
                type="button"
                role="switch"
                aria-checked={active}
                aria-label="Offer on or off"
                onClick={() => setActive(!active)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors ${active ? 'bg-[#6B5636]' : 'bg-[#D1C9B8]'}`}
              >
                <span className={`inline-block h-5 w-5 rounded-full bg-white shadow-md transition-transform ${active ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>
          </Step>
        </fieldset>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <Preview
            name={name}
            buy={buy}
            free={free}
            buySide={describe(buyFrom, categories, products)}
            freeSide={describe(separateFree ? freeFrom : buyFrom, categories, products)}
          />
          {missing > 0 && (
            <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">
              {missing === 1 ? 'Please fix 1 field marked in red.' : `Please fix ${missing} fields marked in red.`}
            </p>
          )}
          {error && <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          <div className="flex gap-3">
            <Link href="/admin/offers" className="flex-1 rounded-xl border border-stone-300 bg-white py-3 text-center text-sm font-semibold text-black hover:bg-stone-50">Cancel</Link>
            <button disabled={pending} className="flex-[2] rounded-xl bg-black py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50">
              {pending ? 'Saving…' : offer ? 'Save Changes' : 'Save Offer'}
            </button>
          </div>
        </aside>
      </div>
    </form>
  )
}

function Counter({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (value: number) => void }) {
  const button = 'flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4DDCE] bg-white hover:border-[#C9BBA0] hover:bg-[#F3ECDF] disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF7F1] py-2.5 pl-4 pr-2.5">
      <span className="text-sm font-medium">{label}</span>
      <span className="flex items-center gap-1">
        <button type="button" disabled={value <= 1} onClick={() => onChange(value - 1)} aria-label={`${label}: less`} className={button}><Minus size={15} /></button>
        <output className="w-8 text-center text-base font-semibold">{value}</output>
        <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`${label}: more`} className={button}><Plus size={15} /></button>
      </span>
    </div>
  )
}

type Side = ReturnType<typeof describe>

/** How the offer reads for a customer, with real product photos. */
function Preview({ name, buy, free, buySide, freeSide }: { name: string; buy: number; free: number; buySide: Side; freeSide: Side }) {
  const photos = (side: Side) => [...new Set(side.products.map((p) => p.image_url).filter((url): url is string => !!url))]
  const freeCount = Math.min(free, 2)
  const buyCount = Math.min(buy, 4 - freeCount)
  const freePhotos = photos(freeSide).slice(0, freeCount)
  const buyPhotos = photos(buySide).filter((url) => !freePhotos.includes(url))
  const tiles = [
    ...Array.from({ length: buyCount }, (_, i) => ({ url: buyPhotos[i], isFree: false })),
    ...Array.from({ length: freeCount }, (_, i) => ({ url: freePhotos[i], isFree: true })),
  ]

  return (
    <section aria-label="Offer preview" className="overflow-hidden rounded-2xl border border-[#E4DDCE] bg-white text-[#141414] shadow-sm">
      <div className="p-5">
        <p className="text-sm font-medium text-[#6B5636]">Preview</p>
        <p className="mt-3 break-words text-sm text-[#6f685d]">{name.trim() || 'Your offer name'}</p>
        <p className="mt-0.5 text-3xl font-bold leading-tight">Buy {buy} Get {free} Free</p>
        <div aria-hidden="true" className="mt-4 flex items-center gap-1.5">
          {tiles.map((tile, index) => (
            <div key={index} className="contents">
              {index > 0 && <Plus size={14} className="shrink-0" />}
              <div className={`relative flex aspect-[3/4] max-w-[120px] min-w-0 flex-1 items-center justify-center overflow-hidden rounded-lg text-[#9b9282] ${tile.url ? 'bg-[#F1ECE1]' : 'border-2 border-dashed border-[#CFC5B0]'} ${tile.isFree ? 'ring-2 ring-[#8B7355]' : ''}`}>
                {tile.url ? <Image src={tile.url} alt="" fill sizes="120px" className="object-cover object-top" /> : tile.isFree ? <Gift size={22} /> : <ShoppingBag size={22} />}
                {tile.isFree && <span className="absolute inset-x-0 bottom-0 bg-[#F3ECDF] py-1 text-center text-xs font-bold text-[#141414]">FREE</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
      <dl className="space-y-3 border-t border-[#E4DDCE] p-5 text-sm">
        <PreviewRow label="Customer buys from" side={buySide} />
        <PreviewRow label="Free items from" side={freeSide} />
      </dl>
      <p className="bg-[#FAF7F1] px-5 py-3 text-sm text-[#6f685d]">The customer pays the higher price. The lowest price is free.</p>
    </section>
  )
}

function PreviewRow({ label, side }: { label: string; side: Side }) {
  return (
    <div>
      <dt className="text-[#6f685d]">{label}</dt>
      <dd className="mt-0.5 font-medium">
        {side.name || 'Not chosen yet'}
        {side.name && <span className="font-normal text-[#6f685d]"> · {side.products.length} product{side.products.length === 1 ? '' : 's'} available</span>}
      </dd>
    </div>
  )
}
