"use client";

import { Fragment, useEffect, useState } from "react";
import Image from "next/image";
import { ArrowRight, Plus } from "lucide-react";
import Link from "@/components/HoverPrefetchLink";
import { SALE_REMINDER } from "@/components/SaleReminder";
import type { CategoryTree } from "@/lib/categories";
import { categoryIdsOf, freeSelection, hasSeparateFree, isOfferRunning, offerEndText, offerHref, subCategoryIdsOf, type Offer, type OfferSelection } from "@/lib/offers";
import { createClient } from "@/lib/supabase/client";
import { useOffers } from "@/lib/use-offers";

function placeName(selection: OfferSelection, categories: CategoryTree[]) {
  if (selection.scope === "store") return "the whole store";
  if (selection.scope === "products") return "selected products";
  const isCategory = selection.scope === "category";
  const ids = isCategory ? categoryIdsOf(selection) : subCategoryIdsOf(selection);
  const places = isCategory ? categories : categories.flatMap((c) => c.sub_categories);
  const names = places.filter((place) => ids.includes(place.id)).map((place) => place.name);
  if (names.length <= 1) return names[0];
  // "Sarees, Salwars and Blouses", or "Sarees, Salwars and 4 more"
  const shown = names.length > 3 ? names.slice(0, 2) : names.slice(0, -1);
  return `${shown.join(", ")} and ${names.length > 3 ? `${names.length - 2} more` : names.at(-1)}`;
}

function whereText(offer: Offer, categories: CategoryTree[]) {
  const buy = placeName(offer, categories);
  if (!buy) return null; // category names are still loading
  if (!hasSeparateFree(offer)) return `On ${buy}`;
  const free = placeName(freeSelection(offer), categories);
  return free ? `Buy from ${buy}, free from ${free}` : `Buy from ${buy}`;
}

// Photos of the sub-categories a selection includes.
function subCategoryPhotos(selection: OfferSelection, categories: CategoryTree[]) {
  if (selection.scope === "products") return [];
  return categories
    .filter((c) => selection.scope !== "category" || categoryIdsOf(selection).includes(c.id))
    .flatMap((c) => c.sub_categories)
    .filter((sub) => selection.scope !== "sub_category" || subCategoryIdsOf(selection).includes(sub.id))
    .map((sub) => sub.image_url);
}

// The newest product photos a selection includes. The banner works without them.
async function loadProductPhotos(selection: OfferSelection): Promise<(string | null)[]> {
  let query = createClient().from("products").select("image_url").eq("is_visible", true).not("is_pre_order", "is", true).not("image_url", "is", null);
  if (selection.scope === "products") query = query.in("id", selection.product_ids);
  if (selection.scope === "category") query = query.in("category_id", categoryIdsOf(selection));
  if (selection.scope === "sub_category") query = query.in("sub_category_id", subCategoryIdsOf(selection));
  const { data } = await query.order("created_at", { ascending: false }).limit(8);
  return (data ?? []).map((product) => product.image_url);
}

const MAX_PHOTOS = 4;

type ProductPhotos = { buy: (string | null)[]; free: (string | null)[] };

/** Different photos for every item in one set, or null when there are not enough. */
function setPhotos(offer: Offer, categories: CategoryTree[], products: ProductPhotos, failed: string[]) {
  if (offer.buy_quantity + offer.free_quantity > MAX_PHOTOS) return null;
  const usable = (selection: OfferSelection, productPhotos: (string | null)[]) =>
    [...new Set([...subCategoryPhotos(selection, categories), ...productPhotos])].filter((url): url is string => !!url && !failed.includes(url));
  const free = usable(freeSelection(offer), products.free).slice(0, offer.free_quantity);
  const buy = usable(offer, products.buy).filter((url) => !free.includes(url)).slice(0, offer.buy_quantity);
  return free.length === offer.free_quantity && buy.length === offer.buy_quantity ? { buy, free } : null;
}

function OfferRow({ offer, categories }: { offer: Offer; categories: CategoryTree[] }) {
  const [products, setProducts] = useState<ProductPhotos>({ buy: [], free: [] });
  const [failed, setFailed] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadProductPhotos(offer), loadProductPhotos(freeSelection(offer))]).then(([buy, free]) => {
      if (!cancelled) setProducts({ buy, free });
    });
    return () => { cancelled = true; };
  }, [offer]);

  const photos = setPhotos(offer, categories, products, failed);
  const details = [whereText(offer, categories), offerEndText(offer)].filter(Boolean);

  return (
    <div className="flex flex-col items-center justify-between gap-5 py-5 text-center md:flex-row md:gap-8 md:text-left">
      <div className="min-w-0">
        <p className="break-words text-lg font-medium text-[#7D631A] sm:text-xl">{offer.name}</p>
        <h2 className="heading-font text-[38px] leading-[1.05] sm:text-5xl lg:text-[68px]">
          Buy {offer.buy_quantity} <span className={photos ? "md:block" : ""}>Get {offer.free_quantity} Free</span>
        </h2>
        {details.length > 0 && <p className="mt-2 text-sm text-[#2C1810]/80 sm:text-base">{details.join(" · ")}</p>}
        {photos && <div className="mt-4 hidden md:block"><SaleAction offer={offer} /></div>}
      </div>

      {/* "product + product + FREE product" */}
      {photos && (
        <div aria-hidden="true" className="flex w-full max-w-[420px] items-center justify-center gap-1.5 px-1 sm:gap-2 md:justify-end lg:max-w-[640px]">
          {[...photos.buy, ...photos.free].map((url, index) => {
            const isFree = index >= photos.buy.length;
            return (
              <Fragment key={url}>
                {index > 0 && <Plus className="h-4 w-4 shrink-0 sm:h-6 sm:w-6" strokeWidth={2.5} />}
                <div className={`relative aspect-[3/4] min-w-0 max-w-[180px] flex-1 overflow-hidden rounded-xl ${isFree ? "bg-[#111111] ring-4 ring-[#111111]" : "bg-[#EAE5D9]"}`}>
                  <Image src={url} alt="" fill sizes="180px" onError={() => setFailed((urls) => [...urls, url])} className="object-cover object-top" />
                  {isFree && (
                    <span className="absolute inset-x-0 bottom-0 bg-[#111111] py-1.5 text-center text-base font-bold leading-none tracking-wide text-[#E6C35C] sm:py-2 sm:text-xl">
                      FREE
                    </span>
                  )}
                </div>
              </Fragment>
            );
          })}
        </div>
      )}

      <div className={photos ? "md:hidden" : "shrink-0 md:text-center"}><SaleAction offer={offer} /></div>
    </div>
  );
}

/** Shows every running offer on the home page. Nothing is shown when no sale is on. */
export default function SaleBanner({ categories }: { categories: CategoryTree[] }) {
  const { offers } = useOffers();
  const running = offers.filter((offer) => isOfferRunning(offer));
  if (running.length === 0) return null;

  return (
    <section aria-label="Current sale" className="bg-[#F8F6F0] font-outfit text-[#2C1810]">
      <div className="mx-auto max-w-[1400px] divide-y divide-[#2C1810]/15 px-4 sm:px-6 lg:px-12">
        {running.map((offer) => (
          <OfferRow key={offer.id} offer={offer} categories={categories} />
        ))}
      </div>
    </section>
  );
}

function SaleAction({ offer }: { offer: Offer }) {
  return (
    <>
      <Link
        href={offerHref(offer)}
        className="group inline-flex items-center gap-2 rounded-full bg-[#2C1810] px-8 py-3.5 text-base font-medium text-white transition-colors hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2C1810]"
      >
        Shop the sale
        <ArrowRight aria-hidden="true" className="h-5 w-5 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
      </Link>
      <p className="mt-2.5 text-sm text-[#2C1810]/80">{SALE_REMINDER}</p>
    </>
  );
}
