import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import Link from "@/components/HoverPrefetchLink";
import { categoryIdsOf, fetchActiveOffers, freeSelection, hasSeparateFree, isOfferRunning, offerEndText, offerLabel, subCategoryIdsOf, type OfferSelection } from "@/lib/offers";
import { getProducts } from "@/lib/supabase/products";
import { createPublicClient } from "@/lib/supabase/public";
import ShopBanner from "@/components/ShopBanner";
import OfferProductCard from "./OfferProductCard";

export const dynamic = "force-dynamic";

async function getSelectionProducts(selection: OfferSelection) {
  const products = await getProducts({
    categoryIds: selection.scope === "category" ? categoryIdsOf(selection) : undefined,
    subCategoryIds: selection.scope === "sub_category" ? subCategoryIdsOf(selection) : undefined,
    includePreOrder: selection.scope === "products",
  });
  const included = selection.scope === "products" ? products.filter((product) => selection.product_ids.includes(product.id)) : products;
  return included.sort((a, b) => Number(b.inStock) - Number(a.inStock)); // sold out last
}

const items = (count: number, name: string) => `${count} ${name}${count === 1 ? "" : "s"}`;

// Lists the products of an offer: the ones to buy, or the free ones with ?show=free.
export default async function OfferPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ show?: string }>;
}) {
  const [{ id }, { show }] = await Promise.all([params, searchParams]);
  const offer = (await fetchActiveOffers(createPublicClient())).find((o) => o.id === id);
  if (!offer || !isOfferRunning(offer)) notFound();

  const separate = hasSeparateFree(offer);
  const showFree = separate && show === "free";
  const products = await getSelectionProducts(showFree ? freeSelection(offer) : offer);
  const end = offerEndText(offer);
  const few = products.length <= 3;

  const available = products.filter((product) => product.inStock).length;

  return (
    <main className="min-h-screen bg-[#F8F6F0] pb-20 pt-20 font-outfit text-[#1A1A1A] sm:pt-24">
      <ShopBanner
        badge={offer.name}
        line={separate ? offerLabel(offer) : "Special Offer"}
        title={showFree ? `Choose Your Free ${offer.free_quantity === 1 ? "Item" : "Items"}` : separate ? "Choose What To Buy" : offerLabel(offer)}
        text={
          separate
            ? `Take ${items(offer.buy_quantity, "product")} and ${items(offer.free_quantity, "free item")} together. You pay the higher price, and the lowest price is free.`
            : `Take any ${offer.buy_quantity + offer.free_quantity} products from this page. The lowest priced ${offer.free_quantity === 1 ? "one is" : `${offer.free_quantity} are`} free.`
        }
        note={`${items(available, "product")} available${end ? ` · ${end}` : ""}`}
      />

      <div className="mx-auto w-full max-w-[1650px] px-2 pt-6 sm:px-4 sm:pt-9 lg:px-6">
        {products.length > 0 ? (
          // Same columns as the shop page. A few products keep that card width and sit in the centre.
          <div
            className={
              few
                ? "flex flex-wrap justify-center gap-3 sm:gap-4 [&>*]:w-[calc((100%-12px)/2)] sm:[&>*]:w-[calc((100%-32px)/3)] md:[&>*]:w-[calc((100%-48px)/4)] lg:[&>*]:w-[calc((100%-64px)/5)]"
                : "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5"
            }
          >
            {products.map((product) => <OfferProductCard key={product.id} product={product} free={showFree} />)}
          </div>
        ) : (
          <div className="py-14 text-center">
            <p className="text-lg">These products are not available right now.</p>
            <Link href="/shop" className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#111111] px-7 py-3 font-medium text-white hover:bg-[#2C1810]">
              View all products <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
