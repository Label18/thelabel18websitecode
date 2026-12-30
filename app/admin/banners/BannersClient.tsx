'use client'

import { useTransition } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Poppins } from 'next/font/google'
import { ArrowDown, ArrowUp, CheckCircle2, EyeOff, Images, Monitor, Pencil, Plus, Smartphone, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { BANNER_IMAGES, formatBytes, type Banner, type ImageInfo } from '@/lib/banners'
import { deleteBanner, moveBanner, setBannerVisible } from './actions'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })
type ActionResult = { ok: true } | { ok: false; error: string }

const sizeText = (info: ImageInfo | null) => (info ? `${info.width} × ${info.height} · ${formatBytes(info.bytes)}` : 'Size not known')

function Photos({ banner }: { banner: Banner }) {
  return (
    <div className="flex items-end gap-2">
      <span className="relative block h-16 w-36 shrink-0 overflow-hidden rounded-lg bg-stone-100">
        <Image src={banner.desktop_image} alt="" fill sizes="144px" loading="lazy" className="object-cover object-top" />
      </span>
      <span className="relative block h-16 w-[52px] shrink-0 overflow-hidden rounded-lg bg-stone-100">
        <Image src={banner.mobile_image ?? banner.desktop_image} alt="" fill sizes="52px" loading="lazy" className="object-cover" style={{ objectPosition: `${banner.mobile_image ? 50 : banner.mobile_focus}% top` }} />
      </span>
    </div>
  )
}

function Sizes({ banner }: { banner: Banner }) {
  return (
    <div className="space-y-1.5 text-stone-700">
      <p className="flex items-center gap-2 whitespace-nowrap"><Monitor size={15} className="shrink-0 text-stone-500" aria-label="Computer" />{sizeText(banner.desktop_info)}</p>
      <p className="flex items-center gap-2 whitespace-nowrap"><Smartphone size={15} className="shrink-0 text-stone-500" aria-label="Phone" />{banner.mobile_image ? sizeText(banner.mobile_info) : 'Uses computer image'}</p>
    </div>
  )
}

export default function BannersClient({ banners }: { banners: Banner[] }) {
  const [pending, startTransition] = useTransition()
  const on = banners.filter((banner) => banner.is_visible).length

  function run(action: () => Promise<ActionResult>, success: string) {
    startTransition(async () => {
      const result = await action().catch((): ActionResult => ({ ok: false, error: 'Could not reach the server. Please try again.' }))
      if (result.ok) toast.success(success)
      else toast.error(result.error)
    })
  }

  const order = (banner: Banner, index: number) => (
    <div className="flex items-center gap-1">
      <span className="w-6 text-center font-semibold">{index + 1}</span>
      <button type="button" disabled={pending || index === 0} onClick={() => run(() => moveBanner(banner.id, -1), 'Order changed')} aria-label={`Move ${banner.title} up`} className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 disabled:opacity-30"><ArrowUp size={16} /></button>
      <button type="button" disabled={pending || index === banners.length - 1} onClick={() => run(() => moveBanner(banner.id, 1), 'Order changed')} aria-label={`Move ${banner.title} down`} className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 disabled:opacity-30"><ArrowDown size={16} /></button>
    </div>
  )
  const toggle = (banner: Banner) => (
    <button
      type="button"
      role="switch"
      aria-checked={banner.is_visible}
      aria-label={`Show ${banner.title}`}
      disabled={pending}
      onClick={() => run(() => setBannerVisible(banner.id, !banner.is_visible), banner.is_visible ? 'Banner is hidden' : 'Banner is showing')}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors disabled:opacity-50 ${banner.is_visible ? 'bg-[#141414]' : 'bg-[#D1C9B8]'}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-[#FAF7F1] shadow-md transition-transform ${banner.is_visible ? 'translate-x-5' : 'translate-x-0'}`} />
    </button>
  )
  const actions = (banner: Banner) => (
    <div className="flex items-center justify-end gap-1">
      <Link href={`/admin/banners/add?edit_id=${banner.id}`} aria-label={`Edit ${banner.title}`} className="rounded-lg p-2 text-stone-500 transition-colors hover:bg-stone-100 hover:text-black"><Pencil size={16} /></Link>
      <button type="button" disabled={pending} onClick={() => window.confirm(`Delete the banner "${banner.title}"? This cannot be undone.`) && run(() => deleteBanner(banner.id), 'Banner deleted')} aria-label={`Delete ${banner.title}`} className="rounded-lg p-2 text-stone-500 transition-colors hover:bg-rose-50 hover:text-rose-600"><Trash2 size={16} /></button>
    </div>
  )
  const words = (banner: Banner) => (
    <div className="min-w-0">
      {banner.small_title && <p className="text-xs text-stone-600">{banner.small_title}</p>}
      <p className="font-semibold text-black">{banner.title}</p>
      {banner.description && <p className="mt-0.5 line-clamp-2 max-w-[280px] text-stone-600">{banner.description}</p>}
    </div>
  )
  const buttons = (banner: Banner) => [banner.button1_text, banner.button2_text].filter(Boolean)
  const empty = 'No banners yet. Click "Add Banner" to create your first one.'

  return (
    <div className={poppins.className}>
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white px-4 py-5 shadow-sm md:flex-row md:items-center md:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black">Home Banner</h1>
          <p className="mt-1 text-sm font-medium text-stone-600">Photos and text at the top of the home page, shown in this order</p>
        </div>
        <Link href="/admin/banners/add" className="flex items-center justify-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90">
          <Plus size={15} />
          Add Banner
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {[
          { label: 'Total Banners', value: banners.length, icon: <Images size={18} />, style: 'bg-stone-100 text-stone-600' },
          { label: 'Showing', value: on, icon: <CheckCircle2 size={18} />, style: 'bg-emerald-50 text-emerald-600' },
          { label: 'Hidden', value: banners.length - on, icon: <EyeOff size={18} />, style: 'bg-rose-50 text-rose-500' },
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

      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#E4DDCE] bg-[#F3ECDF] px-4 py-4 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-8 md:px-6">
        <p className="font-semibold">Best image sizes</p>
        <p className="flex items-center gap-2"><Monitor size={16} />Computer: <strong>{BANNER_IMAGES.desktop.width} × {BANNER_IMAGES.desktop.height}</strong></p>
        <p className="flex items-center gap-2"><Smartphone size={16} />Phone: <strong>{BANNER_IMAGES.mobile.width} × {BANNER_IMAGES.mobile.height}</strong></p>
        <p className="text-[#5d564b]">Photos are made smaller automatically when you save.</p>
      </div>

      <div className="hidden overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm lg:block">
        <table className="w-full min-w-[1000px] text-left text-sm">
          <thead>
            <tr className="border-b border-stone-200 bg-stone-50 text-[11px] uppercase tracking-wider text-stone-500">
              {['Order', 'Computer / Phone', 'Text', 'Buttons', 'Image size', 'Show'].map((heading) => <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>)}
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {banners.map((banner, index) => (
              <tr key={banner.id} className="border-t border-stone-100 transition-colors hover:bg-stone-50">
                <td className="px-4 py-3.5">{order(banner, index)}</td>
                <td className="px-4 py-3.5"><Photos banner={banner} /></td>
                <td className="px-4 py-3.5">{words(banner)}</td>
                <td className="px-4 py-3.5 text-stone-700">{buttons(banner).map((label) => <p key={label} className="whitespace-nowrap">{label}</p>)}{buttons(banner).length === 0 && 'No buttons'}</td>
                <td className="px-4 py-3.5"><Sizes banner={banner} /></td>
                <td className="px-4 py-3.5">{toggle(banner)}</td>
                <td className="px-4 py-3.5">{actions(banner)}</td>
              </tr>
            ))}
            {banners.length === 0 && <tr><td colSpan={7} className="px-6 py-12 text-center text-stone-600">{empty}</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:hidden">
        {banners.map((banner, index) => (
          <div key={banner.id} className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 text-sm shadow-sm">
            <Photos banner={banner} />
            {words(banner)}
            <Sizes banner={banner} />
            <div className="flex items-center justify-between border-t border-stone-100 pt-3">{order(banner, index)}{toggle(banner)}{actions(banner)}</div>
          </div>
        ))}
        {banners.length === 0 && <p className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">{empty}</p>}
      </div>
    </div>
  )
}
