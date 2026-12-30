'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { Poppins } from 'next/font/google'
import { CheckCircle2, Layers, Pencil, Plus, Power, Search, Trash2, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { categoryIdsOf, freeSelection, hasSeparateFree, isOfferRunning, offerLabel, subCategoryIdsOf, type Offer, type OfferSelection } from '@/lib/offers'
import { deleteOffer, setOfferActive, stopAllOffers } from './actions'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })

type Place = { id: string; name: string; image_url?: string | null }
export type OfferCategory = Place & { sub_categories: Place[] }
type Props = { offers: Offer[]; categories: OfferCategory[] }

type ActionResult = { ok: true } | { ok: false; error: string }
type StatusFilter = 'all' | 'Running' | 'Scheduled' | 'Off' | 'Ended'

const formatDate = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

const STATUS_STYLES = {
  Running: 'bg-emerald-50 text-emerald-700',
  Scheduled: 'bg-sky-50 text-sky-700',
  Off: 'bg-stone-100 text-stone-600',
  Ended: 'bg-rose-50 text-rose-600',
}

function statusOf(offer: Offer): Exclude<StatusFilter, 'all'> {
  if (!offer.active) return 'Off'
  if (isOfferRunning(offer)) return 'Running'
  return new Date(offer.starts_at) > new Date() ? 'Scheduled' : 'Ended'
}

function StatusBadge({ offer }: { offer: Offer }) {
  const status = statusOf(offer)
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[status]}`}>{status}</span>
}

const attempt = (action: () => Promise<ActionResult>) =>
  action().catch((): ActionResult => ({ ok: false, error: 'Could not reach the server. Please try again.' }))

export default function OffersClient({ offers, categories }: Props) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [pending, startTransition] = useTransition()

  const anyActive = offers.some((offer) => offer.active)
  const runningCount = offers.filter((offer) => statusOf(offer) === 'Running').length

  const query = search.trim().toLowerCase()
  const visible = offers.filter(
    (offer) =>
      (!query || offer.name.toLowerCase().includes(query) || offerLabel(offer).toLowerCase().includes(query)) &&
      (statusFilter === 'all' || statusOf(offer) === statusFilter)
  )

  function run(action: () => Promise<ActionResult>, success: string) {
    startTransition(async () => {
      const result = await attempt(action)
      if (result.ok) toast.success(success)
      else toast.error(result.error)
    })
  }

  function describe(selection: OfferSelection) {
    if (selection.scope === 'store') return 'Whole store'
    if (selection.scope === 'products') return `${selection.product_ids.length} selected product${selection.product_ids.length === 1 ? '' : 's'}`
    if (selection.scope === 'category') {
      const ids = categoryIdsOf(selection)
      return categories.filter((c) => ids.includes(c.id)).map((c) => c.name).join(', ') || 'Deleted category'
    }
    const ids = subCategoryIdsOf(selection)
    return categories
      .map((c) => ({ name: c.name, subs: c.sub_categories.filter((s) => ids.includes(s.id)).map((s) => s.name) }))
      .filter((c) => c.subs.length > 0)
      .map((c) => `${c.name} → ${c.subs.join(', ')}`)
      .join('; ') || 'Deleted sub-category'
  }
  const describeFree = (offer: Offer) => (hasSeparateFree(offer) ? describe(freeSelection(offer)) : 'Same as buy')

  const toggle = (offer: Offer) => (
    <button
      type="button"
      role="switch"
      aria-checked={offer.active}
      aria-label={`${offer.name} on or off`}
      disabled={pending}
      onClick={() => run(() => setOfferActive(offer.id, !offer.active), offer.active ? 'Offer is off' : 'Offer is on')}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 disabled:opacity-50 ${offer.active ? 'bg-[#141414]' : 'bg-[#D1C9B8]'}`}
    >
      <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-[#FAF7F1] shadow-md transition-transform duration-200 ${offer.active ? 'translate-x-5' : 'translate-x-0'}`} />
    </button>
  )
  const actions = (offer: Offer) => (
    <div className="flex items-center justify-end gap-1">
      <Link href={`/admin/offers/add?edit_id=${offer.id}`} aria-label={`Edit ${offer.name}`} className="rounded-lg p-2 text-stone-500 transition-colors hover:bg-stone-100 hover:text-black">
        <Pencil size={16} />
      </Link>
      <button
        type="button"
        disabled={pending}
        onClick={() => window.confirm(`Delete "${offer.name}"? This cannot be undone.`) && run(() => deleteOffer(offer.id), 'Offer deleted')}
        aria-label={`Delete ${offer.name}`}
        className="rounded-lg p-2 text-stone-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
      >
        <Trash2 size={16} />
      </button>
    </div>
  )
  const emptyText = offers.length === 0 ? 'No offers yet. Click "Add Offer" to create your first one.' : 'No offers match your search.'

  return (
    <div className={poppins.className}>
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white px-4 py-5 shadow-sm md:flex-row md:items-center md:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black">Offers</h1>
          <p className="mt-1 text-sm font-medium text-stone-600">
            {offers.length} offer{offers.length === 1 ? '' : 's'} · the higher price is always billed
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            disabled={pending || !anyActive}
            onClick={() => window.confirm('Switch off every offer now? You can turn them on again later.') && run(stopAllOffers, 'All offers are off')}
            className="flex items-center justify-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-stone-300 disabled:text-stone-500 disabled:hover:bg-white"
          >
            <Power size={15} />
            {anyActive ? 'No sale now' : 'No sale is running'}
          </button>
          <Link href="/admin/offers/add" className="flex items-center justify-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 active:scale-[0.99]">
            <Plus size={15} strokeWidth={2} />
            Add Offer
          </Link>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {[
          { label: 'Total Offers', value: offers.length, icon: <Layers size={18} />, style: 'bg-stone-100 text-stone-600' },
          { label: 'Running', value: runningCount, icon: <CheckCircle2 size={18} />, style: 'bg-emerald-50 text-emerald-600' },
          { label: 'Not Running', value: offers.length - runningCount, icon: <XCircle size={18} />, style: 'bg-rose-50 text-rose-500' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm sm:gap-4 sm:p-5">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.style}`}>{stat.icon}</div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">{stat.label}</p>
              <p className="mt-0.5 text-2xl font-bold text-black">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search offers"
            placeholder="Search by offer name or type…"
            className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-black outline-none focus:border-black"
          />
        </div>
        <select aria-label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)} className="rounded-xl border border-[#E4DDCE] bg-[#FAF7F1] px-3.5 py-2.5 text-sm text-[#141414] outline-none focus:border-[#141414]">
          <option value="all">All Statuses</option>
          {Object.keys(STATUS_STYLES).map((status) => <option key={status} value={status}>{status}</option>)}
        </select>
        {(search || statusFilter !== 'all') && (
          <button type="button" onClick={() => { setSearch(''); setStatusFilter('all') }} className="rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-50">
            Clear
          </button>
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-[11px] uppercase tracking-wider text-stone-500">
                {['Offer', 'Buy From', 'Free From', 'Dates', 'Status', 'Enabled'].map((heading) => <th key={heading} className="px-5 py-3 font-semibold">{heading}</th>)}
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((offer) => (
                <tr key={offer.id} className="border-t border-stone-100 transition-colors hover:bg-stone-50">
                  <td className="px-5 py-3.5">
                    <p className="whitespace-nowrap font-semibold text-black">{offerLabel(offer)}</p>
                    <p className="mt-0.5 max-w-[200px] truncate text-stone-600">{offer.name}</p>
                  </td>
                  <td className="px-5 py-3.5 text-black">{describe(offer)}</td>
                  <td className="px-5 py-3.5 text-black">{describeFree(offer)}</td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-stone-600" suppressHydrationWarning>
                    {formatDate(offer.starts_at)}<br />{offer.ends_at ? `to ${formatDate(offer.ends_at)}` : 'No end date'}
                  </td>
                  <td className="px-5 py-3.5"><StatusBadge offer={offer} /></td>
                  <td className="px-5 py-3.5">{toggle(offer)}</td>
                  <td className="px-5 py-3.5">{actions(offer)}</td>
                </tr>
              ))}
              {visible.length === 0 && <tr><td colSpan={7} className="px-6 py-12 text-center text-sm text-stone-600">{emptyText}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile cards */}
      <div className="flex flex-col gap-4 md:hidden">
        {visible.map((offer) => (
          <div key={offer.id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold text-black">{offerLabel(offer)}</h3>
                <p className="mt-0.5 truncate text-sm text-stone-600">{offer.name}</p>
              </div>
              <StatusBadge offer={offer} />
            </div>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-stone-500">Buy from</dt><dd className="text-black">{describe(offer)}</dd>
              <dt className="text-stone-500">Free from</dt><dd className="text-black">{describeFree(offer)}</dd>
              <dt className="text-stone-500">Starts</dt><dd className="text-black" suppressHydrationWarning>{formatDate(offer.starts_at)}</dd>
              <dt className="text-stone-500">Ends</dt><dd className="text-black" suppressHydrationWarning>{offer.ends_at ? formatDate(offer.ends_at) : 'No end date'}</dd>
            </dl>
            <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">{toggle(offer)}{actions(offer)}</div>
          </div>
        ))}
        {visible.length === 0 && <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">{emptyText}</div>}
      </div>

    </div>
  )
}
