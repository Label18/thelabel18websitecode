'use client'

import { useState, useSyncExternalStore, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Poppins } from 'next/font/google'
import { ArrowLeft, Eye, EyeOff, IndianRupee, Percent, TicketPercent } from 'lucide-react'
import toast from 'react-hot-toast'
import { fieldClass, labelClass, Problem, Required, Step } from '@/components/admin/FormParts'
import { couponDiscount, couponInputProblems, couponTitle, isListed, type CouponInput } from '@/lib/coupons'
import { saveCoupon } from '../actions'
import type { Coupon } from '../CouponsClient'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })
const MIN_PRESETS = [5000, 10000, 15000, 20000]
const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`
const text = (value: number | null | undefined) => (value ? String(Number(value)) : '')
const noChanges = () => () => {}

// datetime-local inputs use the admin's own clock.
function toLocalInput(iso: string | null) {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const toIso = (local: string) => (local && !Number.isNaN(Date.parse(local)) ? new Date(local).toISOString() : '')

/** Add Coupon, or Edit Coupon when a coupon is given. */
export default function CouponForm({ coupon }: { coupon: Coupon | null }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [code, setCode] = useState(coupon?.code ?? '')
  const [note, setNote] = useState(coupon?.description ?? '')
  const [type, setType] = useState<CouponInput['discount_type']>(coupon?.discount_type ?? 'fixed')
  const [value, setValue] = useState(text(coupon?.discount_value))
  const [max, setMax] = useState(text(coupon?.max_discount_amount))
  const [min, setMin] = useState(text(coupon?.min_order_value))
  const [limit, setLimit] = useState(text(coupon?.usage_limit))

  // Until the admin chooses, a coupon that can be used once stays private.
  const [listChoice, setListChoice] = useState<boolean | null>(coupon ? isListed(coupon) : null)
  const listed = listChoice ?? limit !== '1'

  // Dates are filled in only in the browser: the server's clock is in another time zone.
  const mounted = useSyncExternalStore(noChanges, () => true, () => false)
  const [now] = useState(() => new Date().toISOString())
  const [startsInput, setStarts] = useState<string | null>(null)
  const [endsInput, setEnds] = useState<string | null>(null)
  const starts = startsInput ?? (mounted ? toLocalInput(coupon?.valid_from ?? now) : '')
  const ends = endsInput ?? (mounted ? toLocalInput(coupon?.valid_until ?? null) : '')

  const input: CouponInput = {
    code: code.trim().toUpperCase(),
    description: note,
    discount_type: type,
    discount_value: Number(value),
    max_discount_amount: max ? Number(max) : null,
    min_order_value: Number(min || 0),
    usage_limit: limit ? Number(limit) : null,
    valid_from: toIso(starts),
    valid_until: ends ? toIso(ends) : null,
    show_in_list: listed,
  }

  // Shown after the first try to save, and gone as soon as each one is fixed.
  const [tried, setTried] = useState(false)
  const problems = couponInputProblems(input)
  const shown: typeof problems = tried ? problems : {}
  const missing = Object.keys(shown).length

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setTried(true)
    const first = (['code', 'value', 'max', 'min', 'limit', 'from', 'until'] as const).find((key) => problems[key])
    if (first) {
      const field = document.getElementById(`coupon-${first}`)
      field?.focus({ preventScroll: true })
      field?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    startTransition(async () => {
      const result = await saveCoupon(coupon?.id ?? null, input)
        .catch(() => ({ ok: false as const, error: 'Could not reach the server. Please try again.' }))
      if (!result.ok) { setError(result.error); return }
      toast.success(coupon ? 'Coupon updated' : 'Coupon created')
      router.push('/admin/coupons')
    })
  }

  const field = (key: keyof typeof problems) => ({
    id: `coupon-${key}`,
    'aria-invalid': !!shown[key],
    'aria-describedby': `coupon-${key}-problem`,
    className: fieldClass(shown[key]),
  })

  return (
    <form noValidate onSubmit={submit} className={poppins.className}>
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white px-4 py-5 shadow-sm md:flex-row md:items-center md:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black">{coupon ? 'Edit Coupon' : 'Add Coupon'}</h1>
          <p className="mt-1 text-sm font-medium text-stone-600">Fill in the 5 steps and check the preview before saving. <span className="text-rose-600">*</span> means compulsory.</p>
        </div>
        <Link href="/admin/coupons" className="flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-stone-50">
          <ArrowLeft size={15} />
          Back to Coupons
        </Link>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
        <fieldset disabled={pending} className="min-w-0 space-y-5 disabled:opacity-60">
          <Step number={1} title="Coupon code" text="The customer types this code or picks it from the list.">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label><span className={labelClass}>Code<Required /></span>
                  <input {...field('code')} value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ''))} placeholder="SAVE500" autoComplete="off" maxLength={40} required />
                </label>
                <Problem id="coupon-code-problem" text={shown.code} />
              </div>
              <label><span className={labelClass}>Note for you (optional)</span>
                <input className={fieldClass()} value={note} onChange={(e) => setNote(e.target.value)} placeholder="New year sale" maxLength={300} />
                <span className="mt-1.5 block text-sm text-[#6f685d]">Customers do not see this.</span>
              </label>
            </div>
          </Step>

          <Step number={2} title="Discount" text="How much does the customer save?">
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              {([['fixed', 'Amount off', IndianRupee], ['percentage', 'Percentage off', Percent]] as const).map(([key, name, Icon]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={type === key}
                  onClick={() => setType(key)}
                  className={`flex flex-col items-center gap-2 rounded-xl border-2 px-2 py-4 text-sm font-semibold transition-colors ${type === key ? 'border-[#8B7355] bg-[#F3ECDF]' : 'border-[#E4DDCE] bg-white hover:border-[#C9BBA0] hover:bg-[#FAF7F1]'}`}
                >
                  <Icon size={20} aria-hidden="true" />
                  {name}
                </button>
              ))}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label><span className={labelClass}>{type === 'fixed' ? 'Discount in ₹' : 'Discount in %'}<Required /></span>
                  <input {...field('value')} type="number" inputMode="decimal" min="0" step="any" value={value} onChange={(e) => setValue(e.target.value)} placeholder={type === 'fixed' ? '500' : '10'} required />
                </label>
                <Problem id="coupon-value-problem" text={shown.value} />
              </div>
              {type === 'percentage' && (
                <div>
                  <label><span className={labelClass}>Highest discount in ₹ (optional)</span>
                    <input {...field('max')} type="number" inputMode="decimal" min="0" step="any" value={max} onChange={(e) => setMax(e.target.value)} placeholder="1000" />
                  </label>
                  <Problem id="coupon-max-problem" text={shown.max} />
                </div>
              )}
            </div>
          </Step>

          <Step number={3} title="Who can use it" text="Leave empty when there is no limit.">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label><span className={labelClass}>Order must be at least ₹ (optional)</span>
                  <input {...field('min')} type="number" inputMode="decimal" min="0" step="any" value={min} onChange={(e) => setMin(e.target.value)} placeholder="5000" />
                </label>
                <Problem id="coupon-min-problem" text={shown.min} />
                <div className="mt-2 flex flex-wrap gap-2">
                  {MIN_PRESETS.map((amount) => (
                    <button key={amount} type="button" aria-pressed={Number(min) === amount} onClick={() => setMin(String(amount))} className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${Number(min) === amount ? 'border-[#8B7355] bg-[#F3ECDF]' : 'border-[#E4DDCE] bg-white hover:border-[#C9BBA0] hover:bg-[#FAF7F1]'}`}>
                      {rupees(amount)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label><span className={labelClass}>How many times it can be used (optional)</span>
                  <input {...field('limit')} type="number" inputMode="numeric" min="1" step="1" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="100" />
                </label>
                <Problem id="coupon-limit-problem" text={shown.limit} />
                <p className="mt-1.5 text-sm text-[#6f685d]">{limit === '1' && listed ? 'Every customer will see this coupon, but only the first one can use it.' : 'Counts all customers together.'}</p>
              </div>
            </div>
          </Step>

          <Step number={4} title="Dates">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label><span className={labelClass}>Starts<Required /></span>
                  <input {...field('from')} type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} required />
                </label>
                <Problem id="coupon-from-problem" text={shown.from} />
              </div>
              <div>
                <label><span className={labelClass}>Ends (optional)</span>
                  <input {...field('until')} type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} />
                </label>
                <Problem id="coupon-until-problem" text={shown.until} />
              </div>
            </div>
          </Step>

          <Step number={5} title="Apply Promo Code list" text="Choose if customers see this coupon in the cart and checkout.">
            <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
              {([[true, 'Show in the list', 'Customers see it and choose it.', Eye], [false, 'Keep private', 'Works only when the code is typed.', EyeOff]] as const).map(([show, name, help, Icon]) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={listed === show}
                  onClick={() => setListChoice(show)}
                  className={`flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${listed === show ? 'border-[#8B7355] bg-[#F3ECDF]' : 'border-[#E4DDCE] bg-white hover:border-[#C9BBA0] hover:bg-[#FAF7F1]'}`}
                >
                  <Icon size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span><span className="block text-sm font-semibold">{name}</span><span className="mt-0.5 block text-sm text-[#6f685d]">{help}</span></span>
                </button>
              ))}
            </div>
          </Step>
        </fieldset>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <Preview input={input} />
          {missing > 0 && (
            <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">
              {missing === 1 ? 'Please fix 1 field marked in red.' : `Please fix ${missing} fields marked in red.`}
            </p>
          )}
          {error && <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          <div className="flex gap-3">
            <Link href="/admin/coupons" className="flex-1 rounded-xl border border-stone-300 bg-white py-3 text-center text-sm font-semibold text-black hover:bg-stone-50">Cancel</Link>
            <button disabled={pending} className="flex-[2] rounded-xl bg-black py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50">
              {pending ? 'Saving…' : coupon ? 'Save Changes' : 'Save Coupon'}
            </button>
          </div>
        </aside>
      </div>
    </form>
  )
}

/** How the coupon reads for a customer, with an example bill. */
function Preview({ input }: { input: CouponInput }) {
  const ready = input.discount_value > 0
  const order = input.min_order_value || 5000
  const saves = ready ? couponDiscount(input, order) : 0
  return (
    <section aria-label="Coupon preview" className="overflow-hidden rounded-2xl border border-[#E4DDCE] bg-white text-[#141414] shadow-sm">
      <div className="p-5">
        <p className="text-sm font-medium text-[#6B5636]">Preview</p>
        <div className="mt-3 rounded-xl border-2 border-dashed border-[#CFC5B0] bg-[#FAF7F1] p-4">
          <p className="flex items-center gap-2 break-all text-sm font-semibold"><TicketPercent size={18} className="shrink-0 text-[#9c7d23]" />{input.code || 'YOURCODE'}</p>
          <p className="mt-2 text-2xl font-bold leading-tight">{ready ? couponTitle(input) : 'Your discount'}</p>
          <p className="mt-1 text-sm text-[#6f685d]">{input.min_order_value > 0 ? `On orders of ${rupees(input.min_order_value)} or more` : 'On any order'}</p>
        </div>
      </div>
      <dl className="space-y-2 border-t border-[#E4DDCE] p-5 text-sm">
        <div className="flex justify-between gap-3"><dt className="text-[#6f685d]">Example order</dt><dd className="font-medium">{rupees(order)}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-[#6f685d]">Coupon</dt><dd className="font-medium">−{rupees(saves)}</dd></div>
        <div className="flex justify-between gap-3 border-t border-[#E4DDCE] pt-2 font-semibold"><dt>Customer pays</dt><dd>{rupees(Math.round((order - saves) * 100) / 100)}</dd></div>
      </dl>
      <p className="bg-[#FAF7F1] px-5 py-3 text-sm text-[#6f685d]">{input.show_in_list ? 'Customers see this in Apply Promo Code.' : 'Private: customers must type the code.'} Shipping is added at checkout.</p>
    </section>
  )
}
