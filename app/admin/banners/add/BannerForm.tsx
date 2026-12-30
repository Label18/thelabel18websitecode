'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Poppins } from 'next/font/google'
import { ArrowLeft, ImagePlus, Monitor, RefreshCw, Smartphone, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { fieldClass, inputClass, labelClass, Problem, Required, Step } from '@/components/admin/FormParts'
import { BANNER_IMAGES, BANNER_LIMITS, formatBytes, imageAdvice, isBannerLink, type Banner, type BannerImageKind, type ImageInfo } from '@/lib/banners'
import { convertHeicToJpeg } from '@/lib/utils/image-helpers'
import { saveBanner } from '../actions'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })

export type LinkGroup = { name: string; links: { href: string; name: string }[] }
/** A photo in the form: the saved one, or a new one that has a file. */
type Photo = { url: string; info: ImageInfo | null; file?: File }

const OTHER = 'other'
const SEND_AS_IS = 1.5 * 1024 * 1024

/** Reads the photo's size and shrinks big ones in the browser, so the upload is quick. The server does the final optimising. */
async function preparePhoto(original: File, kind: BannerImageKind): Promise<Photo> {
  const file = /\.hei[cf]$/i.test(original.name) ? await convertHeicToJpeg(original) : original
  const url = URL.createObjectURL(file)
  const image = new window.Image()
  image.src = url
  try {
    await image.decode()
  } catch {
    URL.revokeObjectURL(url)
    throw new Error('This photo could not be opened. Please use a JPG, PNG or WebP photo.')
  }
  const { naturalWidth: width, naturalHeight: height } = image
  const info = { width, height, bytes: original.size }
  const { width: best } = BANNER_IMAGES[kind]
  if (file.size <= SEND_AS_IS) return { url, info, file }

  const scale = Math.min(1, best / width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d')
  if (!context) return { url, info, file }
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
  return { url, info, file: blob ? new File([blob], 'banner.jpg', { type: 'image/jpeg' }) : file }
}

export default function BannerForm({ banner, links }: { banner: Banner | null; links: LinkGroup[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [desktop, setDesktop] = useState<Photo | null>(banner ? { url: banner.desktop_image, info: banner.desktop_info } : null)
  const [mobile, setMobile] = useState<Photo | null>(banner?.mobile_image ? { url: banner.mobile_image, info: banner.mobile_info } : null)
  const [focus, setFocus] = useState(banner?.mobile_focus ?? 50)
  const [text, setText] = useState({
    small_title: banner?.small_title ?? '',
    title: banner?.title ?? '',
    description: banner?.description ?? '',
    button1_text: banner?.button1_text ?? '',
    button1_link: banner?.button1_link ?? '',
    button2_text: banner?.button2_text ?? '',
    button2_link: banner?.button2_link ?? '',
  })
  const [visible, setVisible] = useState(banner?.is_visible ?? true)
  const set = (name: keyof typeof text, value: string) => setText((now) => ({ ...now, [name]: value }))

  // Shown after the first try to save, and gone as soon as each one is fixed.
  const [tried, setTried] = useState(false)
  const linkProblem = (label: string, link: string) => (label.trim() && !isBannerLink(link.trim()) ? 'Choose where this button opens.' : undefined)
  const problems = {
    desktop: desktop ? undefined : 'Choose the computer image.',
    title: text.title.trim() ? undefined : 'Enter the main title.',
    button1: linkProblem(text.button1_text, text.button1_link),
    button2: linkProblem(text.button2_text, text.button2_link),
  }
  const shown: Partial<typeof problems> = tried ? problems : {}
  const missing = Object.values(shown).filter(Boolean).length

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setTried(true)
    const first = (Object.keys(problems) as (keyof typeof problems)[]).find((key) => problems[key])
    if (first) {
      const field = document.getElementById(`banner-${first}`)
      field?.focus({ preventScroll: true })
      field?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    const form = new FormData()
    form.set('id', banner?.id ?? '')
    for (const [name, value] of Object.entries(text)) form.set(name, value)
    form.set('mobile_focus', String(focus))
    form.set('is_visible', String(visible))
    form.set('remove_mobile', String(!mobile))
    if (desktop?.file) form.set('desktop_file', desktop.file)
    if (mobile?.file) form.set('mobile_file', mobile.file)
    const before = [desktop, mobile].reduce((sum, photo) => sum + (photo?.file ? photo.info?.bytes ?? 0 : 0), 0)

    startTransition(async () => {
      const result = await saveBanner(form).catch(() => ({ ok: false as const, error: 'Could not reach the server. Please try again.' }))
      if (!result.ok) { setError(result.error); return }
      const after = (result.images ?? []).reduce((sum, image) => sum + image.bytes, 0)
      toast.success(after && after < before ? `Banner saved. Photos optimised: ${formatBytes(before)} to ${formatBytes(after)}` : 'Banner saved', { duration: 5000 })
      router.push('/admin/banners')
    })
  }

  return (
    <form noValidate onSubmit={submit} className={poppins.className}>
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white px-4 py-5 shadow-sm md:flex-row md:items-center md:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black">{banner ? 'Edit Banner' : 'Add Banner'}</h1>
          <p className="mt-1 text-sm font-medium text-stone-600">Add the photos and text, and check the preview before saving. <span className="text-rose-600">*</span> means compulsory.</p>
        </div>
        <Link href="/admin/banners" className="flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-stone-50">
          <ArrowLeft size={15} />
          Back to Home Banner
        </Link>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:gap-6">
        <fieldset disabled={pending} className="min-w-0 space-y-5 disabled:opacity-60">
          <Step number={1} title="Photos" text="Big photos are made smaller automatically when you save">
            <div className="grid gap-5 sm:grid-cols-2">
              <PhotoField kind="desktop" photo={desktop} problem={shown.desktop} required onChange={setDesktop} />
              <PhotoField kind="mobile" photo={mobile} onChange={setMobile} onRemove={() => setMobile(null)} />
            </div>
            {desktop && !mobile && (
              <label className="mt-5 block rounded-xl bg-[#FAF7F1] px-4 py-3">
                <span className="text-sm font-medium">Which part of the computer image should phones show?</span>
                <span className="mt-2 flex items-center gap-3 text-sm text-[#6f685d]">
                  Left
                  <input type="range" min={0} max={100} value={focus} onChange={(e) => setFocus(Number(e.target.value))} className="w-full accent-[#6B5636]" />
                  Right
                </span>
              </label>
            )}
          </Step>

          <Step number={2} title="Text">
            <div className="space-y-4">
              <TextField id="banner-small" label="Small title (optional)" value={text.small_title} max={BANNER_LIMITS.small_title} placeholder="IMPERIAL PALATIAL" onChange={(value) => set('small_title', value)} />
              <TextField id="banner-title" label="Main title" required problem={shown.title} value={text.title} max={BANNER_LIMITS.title} placeholder="ROYAL COUTURE" onChange={(value) => set('title', value)} />
              <TextField id="banner-description" label="Description (optional)" long value={text.description} max={BANNER_LIMITS.description} placeholder="Handcrafted lehengas and silks for royal celebrations." onChange={(value) => set('description', value)} />
            </div>
          </Step>

          <Step number={3} title="Buttons" text="Optional. Leave the text empty for no button">
            <div className="grid gap-5 sm:grid-cols-2">
              <ButtonField number={1} text={text.button1_text} link={text.button1_link} links={links} problem={shown.button1} onText={(value) => set('button1_text', value)} onLink={(value) => set('button1_link', value)} />
              <ButtonField number={2} text={text.button2_text} link={text.button2_link} links={links} problem={shown.button2} onText={(value) => set('button2_text', value)} onLink={(value) => set('button2_link', value)} />
            </div>
          </Step>
        </fieldset>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <Preview text={text} desktop={desktop} mobile={mobile} focus={focus} />
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-sm">
            <span className="text-sm font-medium">{visible ? 'Show on the home page' : 'Hidden from the home page'}</span>
            <button type="button" role="switch" aria-checked={visible} aria-label="Show on the home page" disabled={pending} onClick={() => setVisible(!visible)} className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors ${visible ? 'bg-[#6B5636]' : 'bg-[#D1C9B8]'}`}>
              <span className={`inline-block h-5 w-5 rounded-full bg-white shadow-md transition-transform ${visible ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
          </div>
          {(missing > 0 || error) && (
            <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">
              {missing > 0 ? `Please fix ${missing} field${missing === 1 ? '' : 's'} marked in red.` : error}
            </p>
          )}
          <div className="flex gap-3">
            <Link href="/admin/banners" className="flex-1 rounded-xl border border-stone-300 bg-white py-3 text-center text-sm font-semibold text-black hover:bg-stone-50">Cancel</Link>
            <button disabled={pending} className="flex-[2] rounded-xl bg-black py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50">
              {pending ? 'Optimising and saving…' : banner ? 'Save Changes' : 'Save Banner'}
            </button>
          </div>
        </aside>
      </div>
    </form>
  )
}

function PhotoField({ kind, photo, problem, required, onChange, onRemove }: {
  kind: BannerImageKind
  photo: Photo | null
  problem?: string
  required?: boolean
  onChange: (photo: Photo) => void
  onRemove?: () => void
}) {
  const [busy, setBusy] = useState(false)
  const best = BANNER_IMAGES[kind]
  const advice = photo?.info && imageAdvice(kind, photo.info)

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // the same photo can be chosen again
    if (!file) return
    setBusy(true)
    try {
      onChange(await preparePhoto(file, kind))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'This photo could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <p className={labelClass}>{best.label}{required ? <Required /> : ' (optional)'}</p>
      <label className={`relative flex h-48 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed bg-[#FAF7F1] px-3 text-center transition-colors focus-within:border-[#6B5636] hover:border-[#8B7355] ${problem ? 'border-rose-500' : 'border-[#CFC5B0]'}`}>
        <input id={`banner-${kind}`} type="file" accept="image/*,.heic,.heif" disabled={busy} aria-invalid={!!problem} aria-describedby={`banner-${kind}-problem`} onChange={choose} className="sr-only" />
        {photo ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- also shows photos that are not uploaded yet */}
            <img src={photo.url} alt="" className="absolute inset-0 h-full w-full object-contain" />
            <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold shadow"><RefreshCw size={14} />{busy ? 'Reading…' : 'Change'}</span>
          </>
        ) : (
          <>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F3ECDF] text-[#6B5636]"><ImagePlus size={20} /></span>
            <span className="text-sm font-semibold">{busy ? 'Reading photo…' : 'Choose photo'}</span>
          </>
        )}
      </label>
      <Problem id={`banner-${kind}-problem`} text={problem} />
      <p className="mt-2 text-sm text-[#6f685d]">Best size: <strong className="text-[#141414]">{best.width} × {best.height}</strong></p>
      {photo?.info && <p className="mt-0.5 text-sm text-[#6f685d]">{photo.file ? 'Your photo' : 'Now'}: {photo.info.width} × {photo.info.height} · {formatBytes(photo.info.bytes)}</p>}
      {advice && <p className="mt-1.5 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{advice}</p>}
      {!photo && kind === 'mobile' && <p className="mt-0.5 text-sm text-[#6f685d]">Without it, phones show the computer image.</p>}
      {photo && onRemove && <button type="button" onClick={onRemove} className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-2 hover:no-underline"><Trash2 size={14} />Remove phone image</button>}
    </div>
  )
}

function TextField({ id, label, value, max, placeholder, required, problem, long, onChange }: {
  id: string
  label: string
  value: string
  max: number
  placeholder: string
  required?: boolean
  problem?: string
  long?: boolean
  onChange: (value: string) => void
}) {
  const props = { id, value, maxLength: max, placeholder, 'aria-invalid': !!problem, 'aria-describedby': `${id}-problem`, className: fieldClass(problem) }
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className={labelClass}>{label}{required && <Required />}</label>
        <span className="text-sm text-[#6f685d]">{value.length}/{max}</span>
      </div>
      {long ? <textarea {...props} rows={3} onChange={(e) => onChange(e.target.value)} /> : <input {...props} onChange={(e) => onChange(e.target.value)} />}
      <Problem id={`${id}-problem`} text={problem} />
    </div>
  )
}

function ButtonField({ number, text, link, links, problem, onText, onLink }: {
  number: number
  text: string
  link: string
  links: LinkGroup[]
  problem?: string
  onText: (value: string) => void
  onLink: (value: string) => void
}) {
  const known = links.some((group) => group.links.some((item) => item.href === link))
  const [other, setOther] = useState(!!link && !known)
  const id = `banner-button${number}`
  return (
    <div className="space-y-3">
      <TextField id={`${id}-text`} label={`Button ${number} text`} value={text} max={BANNER_LIMITS.button} placeholder={number === 1 ? 'EXPLORE CLOTHING' : '+ FINE JEWELLERY'} onChange={onText} />
      <div>
        <label htmlFor={id} className={labelClass}>Opens{text.trim() && <Required />}</label>
        <select id={id} value={other ? OTHER : link} aria-invalid={!!problem} aria-describedby={`${id}-problem`} onChange={(e) => { setOther(e.target.value === OTHER); onLink(e.target.value === OTHER ? '' : e.target.value) }} className={fieldClass(problem)}>
          <option value="">Choose a page</option>
          {links.map((group) => <optgroup key={group.name} label={group.name}>{group.links.map((item) => <option key={item.href} value={item.href}>{item.name}</option>)}</optgroup>)}
          <option value={OTHER}>Other link…</option>
        </select>
        {other && <input value={link} onChange={(e) => onLink(e.target.value)} aria-label={`Button ${number} link`} placeholder="/offers/… or https://…" className={`${inputClass} mt-2`} />}
        <Problem id={`${id}-problem`} text={problem} />
      </div>
    </div>
  )
}

type PreviewText = { small_title: string; title: string; description: string; button1_text: string; button2_text: string }

/** Small copies of the banner in the shape a computer and a phone show it. */
function Preview({ text, desktop, mobile, focus }: { text: PreviewText; desktop: Photo | null; mobile: Photo | null; focus: number }) {
  return (
    <section aria-label="Banner preview" className="space-y-4 rounded-2xl border border-[#E4DDCE] bg-white p-4 shadow-sm">
      <div>
        <p className="mb-2 flex items-center gap-2 text-sm font-medium"><Monitor size={16} />On a computer</p>
        <PreviewFrame text={text} url={desktop?.url} position="center top" className="aspect-[1440/580]" />
      </div>
      <div>
        <p className="mb-2 flex items-center gap-2 text-sm font-medium"><Smartphone size={16} />On a phone</p>
        <PreviewFrame phone text={text} url={(mobile ?? desktop)?.url} position={`${mobile ? 50 : focus}% top`} className="aspect-[390/480] max-w-[220px]" />
      </div>
    </section>
  )
}

function PreviewFrame({ text, url, position, className, phone }: { text: PreviewText; url?: string; position: string; className: string; phone?: boolean }) {
  const button = 'rounded-full px-2 py-1 text-center text-[8px] font-semibold uppercase leading-tight'
  return (
    <div className={`relative flex items-end overflow-hidden rounded-xl bg-[#2C2620] text-white ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- also shows photos that are not uploaded yet */}
      {url && <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: position }} />}
      <div className={`absolute inset-0 ${phone ? 'bg-gradient-to-t from-black via-black/60 via-45% to-transparent' : 'w-1/2 bg-gradient-to-r from-black/90 via-black/60 to-transparent'}`} />
      <div className={`relative p-3 ${phone ? 'w-full' : 'w-[55%]'}`}>
        <p className="truncate text-[8px] uppercase tracking-widest text-white/90">{text.small_title}</p>
        <p className="break-words text-xs font-bold uppercase leading-tight tracking-wide text-[#E8C766]">{text.title || 'Main title'}</p>
        <p className="mt-1 line-clamp-3 text-[8px] leading-snug text-white/80">{text.description}</p>
        <div className={`mt-1.5 gap-1 ${phone ? 'grid grid-cols-2' : 'flex flex-wrap'}`}>
          {text.button1_text && <span className={`${button} bg-[#E6C35C] text-black`}>{text.button1_text}</span>}
          {text.button2_text && <span className={`${button} border border-[#D4AF37]/60 bg-black/70 text-[#F5E6C8]`}>{text.button2_text}</span>}
        </div>
      </div>
    </div>
  )
}
