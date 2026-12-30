"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fetchActiveOffers, type Offer } from "@/lib/offers";

let shared: { request: Promise<Offer[]>; at: number } | null = null;

/** One request for the whole page, since every product card asks. Loaded again after 30 seconds. */
function loadOffers() {
  if (shared && Date.now() - shared.at < 30_000) return shared.request;
  const entry = { request: fetchActiveOffers(createClient()), at: Date.now() };
  shared = entry;
  entry.request.catch(() => { if (shared === entry) shared = null; });
  return entry.request;
}

/** Current offers for display. Checkout recalculates everything on the server. */
export function useOffers() {
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadOffers()
      .then((data) => { if (!cancelled) setOffers(data); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, []);

  return { offers: offers ?? [], loading: offers === null && !failed, failed };
}
