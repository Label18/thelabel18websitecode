import type { ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'

// Shared by the full-page admin forms (offers, home banner).
export const inputClass = 'w-full rounded-xl border border-[#E4DDCE] bg-[#FAF7F1] px-3.5 py-3 text-sm text-[#141414] outline-none focus:border-[#141414]'
export const fieldClass = (problem?: string) => (problem ? inputClass.replace('border-[#E4DDCE]', 'border-rose-500') : inputClass)
export const labelClass = 'mb-1.5 block text-sm font-medium text-[#141414]'

export const Required = () => <span className="ml-0.5 text-rose-600" aria-label="compulsory">*</span>

export function Problem({ id, text }: { id?: string; text?: string }) {
  return (
    <p id={id} className={text ? 'mt-2 flex items-center gap-1.5 text-sm font-medium text-rose-600' : 'hidden'}>
      <AlertCircle size={15} className="shrink-0" />
      {text}
    </p>
  )
}

export function Step({ number, title, text, id, required, problem, children }: {
  number: number
  title: string
  text?: string
  id?: string
  required?: boolean
  problem?: string
  children: ReactNode
}) {
  return (
    <section id={id} tabIndex={id ? -1 : undefined} className={`rounded-2xl border bg-white p-4 shadow-sm outline-none md:p-6 ${problem ? 'border-rose-500' : 'border-stone-200'}`}>
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F3ECDF] text-sm font-semibold text-[#6B5636]">{number}</span>
        <div>
          <h2 className="text-lg font-semibold leading-tight text-black">{title}{required && <Required />}</h2>
          {text && <p className="mt-0.5 text-sm text-[#6f685d]">{text}</p>}
          <Problem text={problem} />
        </div>
      </div>
      {children}
    </section>
  )
}
