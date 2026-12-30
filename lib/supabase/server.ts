import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { ADMIN_SESSION_COOKIE } from './admin-session'

/** Website (customer) login. */
export async function createClient() {
  return createSessionClient()
}

/** Admin panel login, kept separate from the website login. */
export async function createAdminSessionClient() {
  return createSessionClient(ADMIN_SESSION_COOKIE)
}

async function createSessionClient(cookieOptions?: { name: string }) {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions,
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          } catch (error) {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing user sessions.
          }
        },
      },
    }
  )
}