import { requireAdminPath } from '@/lib/admin-access'
import { loadPickerProducts } from '@/lib/admin-products'
import { isMissingRulesTable } from '@/lib/suggestions'
import ProductSuggestions from './ProductSuggestions'
import SuggestionsClient, { type SuggestionSubCategory } from './SuggestionsClient'

export const dynamic = 'force-dynamic'

export default async function SuggestionsPage() {
  const db = await requireAdminPath('/admin/suggestions')
  const [rules, categories, chosen, products] = await Promise.all([
    db.from('suggestion_rules').select('sub_category_id, suggested_ids'),
    db.from('categories').select('name, sub_categories(id, name, image_url, priority)').order('priority'),
    db.from('product_suggestions').select('product_id, suggested_ids').order('updated_at', { ascending: false }),
    loadPickerProducts(db),
  ])
  if (rules.error) {
    if (!isMissingRulesTable(rules.error)) throw rules.error
    return (
      <div className="min-h-screen bg-[#FAF7F1] px-4 py-6 font-outfit md:px-10 md:py-10">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          One setup step is needed. Run <strong>supabase/migrations/add_suggestions.sql</strong> in the Supabase SQL editor, then refresh this page.
        </div>
      </div>
    )
  }
  if (categories.error) throw categories.error
  if (chosen.error && !isMissingRulesTable(chosen.error)) throw chosen.error

  const subCategories: SuggestionSubCategory[] = categories.data.flatMap((category) =>
    [...category.sub_categories]
      .sort((a, b) => a.priority - b.priority)
      .map(({ id, name, image_url }) => ({ id, name, image_url, category: category.name }))
  )

  return (
    <div className="min-h-screen bg-[#FAF7F1] px-4 py-6 font-outfit text-[#141414] md:px-10 md:py-10" style={{ colorScheme: 'light' }}>
      <SuggestionsClient
        subCategories={subCategories}
        saved={Object.fromEntries(rules.data.map((row) => [row.sub_category_id, row.suggested_ids]))}
      >
        {chosen.error ? (
          <div className="mt-8 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            To choose products for one product, run <strong>supabase/migrations/add_product_suggestions.sql</strong> in the Supabase SQL editor, then refresh this page.
          </div>
        ) : (
          <ProductSuggestions products={products} subCategories={subCategories} chosen={chosen.data} />
        )}
      </SuggestionsClient>
    </div>
  )
}
