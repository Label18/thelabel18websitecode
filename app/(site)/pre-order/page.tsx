import type { Metadata } from "next";
import { ArrowRight, CreditCard, PackageCheck, Scissors } from "lucide-react";
import Link from "@/components/HoverPrefetchLink";
import ProductCard from "@/components/ProductCard";
import ShopBanner from "@/components/ShopBanner";
import { PRE_ORDER_TIME } from "@/lib/pre-orders";
import { getPreOrderProducts } from "@/lib/supabase/products";

export const metadata: Metadata = {
  title: "Pre-Order | The Label 18",
  description: `Order now and we send it within ${PRE_ORDER_TIME.toLowerCase()}.`,
};

// Cached for an hour. Admin changes refresh it through revalidateStorefront.
export const revalidate = 3600;

const STEPS = [
  { icon: CreditCard, title: "Order and pay", text: "Choose your product and pay online" },
  { icon: Scissors, title: "We make it", text: "Your piece is made after you order" },
  { icon: PackageCheck, title: "We send it", text: `Sent within ${PRE_ORDER_TIME.toLowerCase()}` },
];

export default async function PreOrderPage() {
  const products = await getPreOrderProducts();

  return (
    <main className="min-h-screen bg-[#F8F6F0] pb-20 pt-20 font-outfit text-[#1A1A1A] sm:pt-24">
      <ShopBanner
        badge="Pre-Order"
        line="Launching Soon"
        title="Pre-Order"
        text={`Be the first to own our new pieces. Order now and we send it within ${PRE_ORDER_TIME.toLowerCase()}.`}
        note={products.length ? `${products.length} ${products.length === 1 ? "product" : "products"} available` : "New pieces coming soon"}
      />

      <ol className="mx-auto grid max-w-4xl gap-4 px-4 pt-6 sm:grid-cols-3 sm:pt-9">
        {STEPS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-center gap-3 sm:flex-col sm:text-center">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[#E6C35C]"><Icon aria-hidden="true" className="h-5 w-5" /></span>
            <span>
              <span className="block text-base font-semibold">{title}</span>
              <span className="block text-sm text-[#1A1A1A]/75">{text}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="mx-auto w-full max-w-[1650px] px-2 pt-6 sm:px-4 sm:pt-9 lg:px-6">
        {products.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
            {products.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <div className="py-10 text-center">
            <p className="text-lg">No pre-order products right now. Please check again soon.</p>
            <Link href="/shop" className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#111111] px-7 py-3 font-medium text-white hover:bg-[#2C1810]">
              View all products <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
