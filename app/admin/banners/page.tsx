import { requireAdminPath } from '@/lib/admin-access'
import { isMissingBannersTable, type Banner } from '@/lib/banners'
import BannersClient from './BannersClient'

export const dynamic = 'force-dynamic'

export default async function BannersPage() {
  const db = await requireAdminPath('/admin/banners')
  const { data, error } = await db.from('home_banners').select('*').order('position').order('created_at')
  if (error && !isMissingBannersTable(error)) throw error

  return (
    <div className="min-h-screen bg-[#FAF7F1] px-4 py-6 font-outfit text-[#141414] md:px-10 md:py-10" style={{ colorScheme: 'light' }}>
      {error ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          One setup step is needed. Run <strong>supabase/migrations/add_home_banners.sql</strong> in the Supabase SQL editor, then refresh this page.
        </div>
      ) : (
        <BannersClient banners={(data ?? []) as Banner[]} />
      )}
    </div>
  )
}
