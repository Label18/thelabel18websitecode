"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowRight, Gift, ShoppingBag, Tag } from "lucide-react";
import { toast } from "react-hot-toast";
import Link from "@/components/HoverPrefetchLink";
import { useAuth } from "@/contexts/AuthContext";
import { useGuestCartWishlist } from "@/contexts/GuestCartWishlistContext";
import type { ProductWithPrice } from "@/lib/supabase/products";

const buttonClass =
  "flex w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-2 py-2 text-xs font-medium text-white sm:text-sm transition-colors hover:bg-[#2C1810] disabled:bg-[#111111]/15 disabled:text-[#1A1A1A]/70";

/** Product on an offer page: pick a size or colour, then add it straight to the cart. */
export default function OfferProductCard({ product, free }: { product: ProductWithPrice; free: boolean }) {
  const { user, addToCart } = useAuth();
  const guest = useGuestCartWishlist();
  const available = product.product_variations.filter((variation) => variation.stock_quantity > 0);
  const [selectedId, setSelectedId] = useState(available[0]?.id ?? "");
  const [status, setStatus] = useState<"idle" | "added">("idle");

  const selected = available.find((variation) => variation.id === selectedId) ?? product.product_variations[0];
  const image = selected?.image_urls?.[0] || selected?.image_url || product.image_url;
  // The shop page photo, until the shopper picks another colour or size.
  const photo = (selectedId === available[0]?.id && product.image_url) || image;
  const price = Number(selected?.price ?? product.minPrice ?? 0);
  const mrp = Number(selected?.compare_at_price ?? 0);
  const percentOff = mrp > price ? Math.round((1 - price / mrp) * 100) : 0;
  const optionName = (variation: { color: string | null; size: string | null }) =>
    [variation.color, variation.size].filter(Boolean).join(" / ") || "Standard";

  async function handleAdd() {
    if (!selected || available.length === 0) return;
    // Show it at once and save in the background; undo it if saving fails.
    setStatus("added");
    const message = toast.success("Added to cart");
    try {
      if (user) await addToCart(product.id, selected.id, 1);
      else
        guest.addToCart(
          { productId: product.id, variationId: selected.id, name: product.name, price: Number(selected.price), image, color: selected.color, size: selected.size },
          1
        );
    } catch {
      setStatus("idle");
      toast.error("Couldn't add to cart. Please try again.", { id: message });
    }
  }

  return (
    <article className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-[#1A1A1A]/10 bg-white transition-all duration-500 hover:border-[#9c7d23]/40 hover:shadow-xl hover:shadow-[#9c7d23]/5 sm:rounded-2xl">
      <Link href={`/product/${product.id}`} className="relative block aspect-[4/5] w-full overflow-hidden bg-[#F8F6F0]">
        {photo && (
          <Image src={photo} alt={product.name} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw" className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105" />
        )}
        {free && (
          <span className="absolute left-2 top-2 rounded-full bg-[#111111] px-2.5 py-1 text-xs font-semibold text-[#E6C35C] sm:left-3 sm:top-3">Free item</span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-2.5 sm:p-4">
        <div className="flex flex-col gap-0.5 sm:gap-1">
          <h2 className="line-clamp-1 text-[11px] font-medium uppercase tracking-wide text-[#1A1A1A] sm:text-[13px]">
            <Link href={`/product/${product.id}`} className="transition-colors hover:text-[#9c7d23]">{product.name}</Link>
          </h2>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <p className="text-[11px] font-bold text-[#9c7d23] sm:text-sm">₹{price.toLocaleString("en-IN")}</p>
            {percentOff > 0 && (
              <>
                <p className="text-[9px] font-light text-[#1A1A1A]/35 line-through sm:text-xs">₹{mrp.toLocaleString("en-IN")}</p>
                <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-widest text-emerald-700 sm:text-[8px]">
                  <Tag aria-hidden="true" className="h-2 w-2" />
                  {percentOff}% OFF
                </span>
              </>
            )}
          </div>
        </div>

        <div className="mt-auto space-y-2">
          {available.length > 1 ? (
            <select
              aria-label={`Colour or size for ${product.name}`}
              value={selectedId}
              onChange={(event) => { setSelectedId(event.target.value); setStatus("idle"); }}
              className="w-full rounded-lg border border-[#1A1A1A]/25 bg-white px-2 py-2 text-sm text-[#1A1A1A]"
            >
              {available.map((variation) => <option key={variation.id} value={variation.id}>{optionName(variation)}</option>)}
            </select>
          ) : (
            selected && available.length === 1 && <p className="text-xs text-[#1A1A1A]/75 sm:text-sm">{optionName(selected)}</p>
          )}

          {status === "added" ? (
            <Link href="/cart" className={buttonClass}>
              Go to cart <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </Link>
          ) : (
            <button type="button" onClick={handleAdd} disabled={available.length === 0} className={buttonClass}>
              {available.length === 0 ? "Sold out" : (
                <>
                  {free ? <Gift aria-hidden="true" className="h-4 w-4 shrink-0" /> : <ShoppingBag aria-hidden="true" className="h-4 w-4 shrink-0" />}
                  {free ? "Choose this" : "Add to cart"}
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
