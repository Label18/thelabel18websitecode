import { createBrowserClient } from "@supabase/ssr";
import { ADMIN_SESSION_COOKIE } from "./admin-session";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

let adminSessionClient: ReturnType<typeof createBrowserClient> | undefined;

/** Admin panel login, kept separate from the website login. */
export function createAdminSessionClient() {
  // isSingleton: false, otherwise the library hands back the website's client.
  adminSessionClient ??= createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookieOptions: ADMIN_SESSION_COOKIE, isSingleton: false }
  );
  return adminSessionClient;
}
