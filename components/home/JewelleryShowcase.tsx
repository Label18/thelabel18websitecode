"use client";

import Link from "@/components/HoverPrefetchLink";
import Image from "next/image";
import ExpandableCategoryDescription from "@/components/ExpandableCategoryDescription";
import ProductCard from "@/components/ProductCard";
import { CategoryTree } from "@/lib/categories";
import { ProductWithPrice } from "@/lib/supabase/products";
import { ArrowRight, Layers, Tag } from "lucide-react";





interface JewelleryShowcaseProps {
  category?: CategoryTree;
  products?: ProductWithPrice[];
}

export default function JewelleryShowcase({ category, products }: JewelleryShowcaseProps) {
  const displayProducts = products || [];

  return (
    <section className="bg-white text-[#1A1A1A] py-4 sm:py-6 border-b border-neutral-200 relative">
      <div className="w-full mx-auto px-3 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col items-center text-center mb-4 sm:mb-6">
          <h2 className="heading-font text-2xl sm:text-3xl lg:text-4xl font-light tracking-tight text-[#9c7d23] mb-1.5">
            <span className="font-semibold">JEWELLERY</span>
          </h2>

          <div className="w-8 sm:w-12 h-[1px] bg-[#1A1A1A]/30 mx-auto my-1.5" />

          <ExpandableCategoryDescription
            description={
              category?.description ||
              "Explore timeless fine jewellery, radiant stones, and signature pieces crafted to illuminate every momentous milestone."
            }
            variant="light"
          />
        </div>

        {/* Featured Products Section (Product Cards) */}
        <div>
          <div className="flex items-center justify-between mb-2.5 sm:mb-4">
            <h3 className="text-[10px] sm:text-xs uppercase tracking-[0.18em] font-semibold text-[#1A1A1A]/80">
              Featured Ornaments ({displayProducts.length})
            </h3>
            <Link
              href={category ? `/categories/${category.id}` : "/shop?category=jewellery"}
              className="text-[10px] sm:text-xs text-[#1A1A1A]/70 hover:text-black transition-colors font-medium flex items-center gap-1 uppercase tracking-wider"
            >
              <span>View All</span>
              <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </Link>
          </div>

          {displayProducts.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-4 lg:gap-5">
              {displayProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 sm:py-14 text-center">
              <p className="text-sm text-neutral-500 font-medium tracking-wide">No products available at the moment.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
