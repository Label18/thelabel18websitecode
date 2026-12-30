export default function PreOrderSetup() {
  return (
    <div className="min-h-screen bg-[#FAF7F1] px-4 py-6 font-outfit md:px-10 md:py-10">
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        One setup step is needed. Run <strong>supabase/migrations/add_pre_orders.sql</strong> in the Supabase SQL editor, then refresh this page.
      </div>
    </div>
  )
}
