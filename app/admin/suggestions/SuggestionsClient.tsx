'use client'

import { useState, useTransition, type ReactNode } from 'react'
import Image from 'next/image'
import { Poppins } from 'next/font/google'
import { Check, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import type { SuggestionRules } from '@/lib/suggestions'
import { saveSuggestionRules } from './actions'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })

export type SuggestionSubCategory = { id: string; name: string; image_url: string | null; category: string }

export default function SuggestionsClient({ subCategories, saved, children }: { subCategories: SuggestionSubCategory[]; saved: SuggestionRules; children: ReactNode }) {
  const [rules, setRules] = useState<SuggestionRules>(() => Object.fromEntries(subCategories.map(({ id }) => [id, saved[id] ?? []])))
  const [changed, setChanged] = useState(false)
  const [pending, startTransition] = useTransition()

  function toggle(id: string, other: string) {
    setRules((current) => ({
      ...current,
      [id]: current[id].includes(other) ? current[id].filter((value) => value !== other) : [...current[id], other],
    }))
    setChanged(true)
  }

  function save() {
    startTransition(async () => {
      const result = await saveSuggestionRules(rules).catch(() => ({ ok: false as const, error: 'Could not reach the server. Please try again.' }))
      if (!result.ok) { toast.error(result.error); return }
      setChanged(false)
      toast.success('Suggestions saved')
    })
  }

  return (
    <div className={poppins.className}>
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white px-4 py-5 shadow-sm md:flex-row md:items-center md:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black">Suggested Products</h1>
          <p className="mt-1 text-sm font-medium text-stone-600">Choose what goes together. Customers see it on the product page and in the cart.</p>
        </div>
        <button
          type="button"
          onClick={save}
          disabled={pending || !changed}
          className="rounded-xl bg-black px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:bg-stone-200 disabled:text-stone-600"
        >
          {pending ? 'Saving…' : changed ? 'Save Changes' : 'Saved'}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {subCategories.map((sub) => (
          <section key={sub.id} aria-labelledby={`rule-${sub.id}`} className="flex gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-stone-100">
              {sub.image_url && <Image src={sub.image_url} alt="" fill sizes="80px" className="object-cover object-top" />}
            </div>
            <div className="min-w-0 flex-1">
              <h2 id={`rule-${sub.id}`} className="text-base font-semibold text-black">{sub.name}</h2>
              <p className="mt-0.5 text-sm text-stone-600">When a customer looks at {sub.name}, suggest:</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {subCategories.filter((other) => other.id !== sub.id).map((other) => {
                  const on = rules[sub.id].includes(other.id)
                  return (
                    <button
                      key={other.id}
                      type="button"
                      aria-pressed={on}
                      disabled={pending}
                      onClick={() => toggle(sub.id, other.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm transition-colors ${on ? 'border-[#141414] bg-[#141414] text-[#F5F1E8]' : 'border-[#E4DDCE] bg-[#FAF7F1] text-[#141414] hover:border-[#141414]'}`}
                    >
                      {on ? <Check size={14} /> : <Plus size={14} />}
                      {other.name}
                    </button>
                  )
                })}
              </div>
              {rules[sub.id].length === 0 && <p className="mt-2.5 text-sm text-stone-600">Nothing chosen: only similar {sub.name} are shown.</p>}
            </div>
          </section>
        ))}
      </div>

      {children}
    </div>
  )
}
