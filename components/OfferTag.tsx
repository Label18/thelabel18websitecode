"use client";

import { ArrowRight, Gift } from "lucide-react";
import Link from "@/components/HoverPrefetchLink";
import { hasSeparateFree, offerEndText, offerHref, offerLabel, productOffers, type OfferProduct, type ProductOffer } from "@/lib/offers";
import { useOffers } from "@/lib/use-offers";

const products = (count: number) => (count === 1 ? "1 product" : `${count} products`);

/** Offer type on a product photo, such as "Buy 1 Get 1 Free". Its parent must be positioned. */
export default function OfferTag({ product }: { product: OfferProduct }) {
  const { offers } = useOffers();
  const [first] = productOffers(product, offers);
  if (!first) return null;
  return (
    <span className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-1 rounded-full bg-[#111111] px-2.5 py-1 font-outfit text-[10px] font-semibold text-white sm:bottom-3 sm:left-3 sm:gap-1.5 sm:text-xs">
      <Gift aria-hidden="true" className="h-3 w-3 shrink-0 text-[#E6C35C] sm:h-3.5 sm:w-3.5" />
      <span className="truncate">{first.free ? `Free with ${offerLabel(first.offer).replace(/ Free$/, "")}` : offerLabel(first.offer)}</span>
    </span>
  );
}

function explain({ offer, free }: ProductOffer) {
  const { buy_quantity: buy, free_quantity: get } = offer;
  const lowest = get === 1 ? "The lowest priced one is free." : `The ${get} lowest priced ones are free.`;
  if (free) return `Buy ${products(buy)} and choose this as your free item. ${lowest}`;
  if (hasSeparateFree(offer)) return `Buy ${buy === 1 ? "this" : `${products(buy)} from this offer`} and choose ${get === 1 ? "1 free item" : `${get} free items`}. ${lowest}`;
  return `Add ${products(buy + get)} from this offer to your cart. ${lowest}`;
}

/** The offers of one product, explained on its page. */
export function ProductOfferBox({ product, className = "" }: { product: OfferProduct; className?: string }) {
  const { offers } = useOffers();
  const list = productOffers(product, offers);
  if (list.length === 0) return null;
  return (
    <ul className={`space-y-2 font-outfit ${className}`}>
      {list.map((item) => {
        const { offer, free } = item;
        const end = offerEndText(offer);
        const chooseFree = !free && hasSeparateFree(offer);
        return (
          <li key={offer.id} className="flex gap-3 rounded-xl bg-[#111111] p-4 text-white">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#E6C35C]"><Gift aria-hidden="true" className="h-5 w-5" /></span>
            <div className="min-w-0">
              <p className="text-base font-semibold">{offerLabel(offer)}</p>
              <p className="mt-0.5 text-sm text-white/85">{explain(item)}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <Link href={offerHref(offer, chooseFree ? "free" : "buy")} className="inline-flex items-center gap-1.5 font-semibold text-[#E6C35C] underline-offset-4 hover:underline">
                  {chooseFree ? "See free items" : free ? "Choose what to buy" : "See offer products"}
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
                {end && <span className="text-white/75">{end}</span>}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
