import HomePage from "@/components/home/HomePage";
import { fetchBanners } from "@/lib/banners";
import { createPublicClient } from "@/lib/supabase/public";

// Cached for an hour. Saving a banner in the admin refreshes it at once.
export const revalidate = 3600;

export default async function Page() {
  return <HomePage banners={await fetchBanners(createPublicClient())} />;
}
