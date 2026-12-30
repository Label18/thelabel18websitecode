"use client";

import { useState, type CSSProperties } from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import Link from "@/components/HoverPrefetchLink";
import type { CategoryTree } from "@/lib/categories";

type Tile = { key: string; name: string; href: string; photos: string[]; main: boolean };

const isPhoto = (url: string | null | undefined): url is string => !!url;

// The main category first, then its sub-categories, all with their admin photos.
function getTiles(category: CategoryTree): Tile[] {
  const href = `/categories/${category.id}`;
  const subPhotos = category.sub_categories.map((sub) => sub.image_url).filter(isPhoto);
  return [
    { key: category.id, name: `All ${category.name}`, href, photos: [category.image_url, ...subPhotos].filter(isPhoto), main: true },
    ...category.sub_categories.map((sub) => ({
      key: sub.id,
      name: sub.name,
      href: `${href}/${sub.id}`,
      photos: [sub.image_url, category.image_url].filter(isPhoto),
      main: false,
    })),
  ];
}

function CategoryTile({ tile }: { tile: Tile }) {
  // Moves to the next photo when a photo cannot be displayed (e.g. HEIC uploads).
  const [photoIndex, setPhotoIndex] = useState(0);
  const photo = tile.photos[photoIndex];

  return (
    <Link
      href={tile.href}
      className="group relative block aspect-[3/4] overflow-hidden rounded-xl bg-[#1F1F1F] sm:aspect-auto sm:h-[300px] lg:h-[360px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
    >
      {photo && (
        // Main photos are zoomed in so the product fills the narrow frame.
        <div className={`absolute inset-0 ${tile.main ? "origin-[64%_45%] scale-150" : ""}`}>
          <Image
            key={photo}
            src={photo}
            alt=""
            fill
            sizes="(max-width: 1024px) 50vw, 300px"
            onError={() => setPhotoIndex((index) => index + 1)}
            className={`object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none ${tile.main ? "object-center" : "object-top sm:max-lg:object-[50%_35%]"}`}
          />
        </div>
      )}
      <span className="absolute inset-x-0 bottom-0 break-words bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 pb-4 pt-16 text-center font-outfit text-lg font-medium leading-tight text-white underline-offset-4 group-hover:underline sm:text-xl">
        {tile.name}
      </span>
    </Link>
  );
}

export default function CategoryShowcase({ categories }: { categories: CategoryTree[] }) {
  if (categories.length === 0) return null;

  const groups = categories.map((category) => ({ category, tiles: getTiles(category) }));
  // On a computer everything sits in one row while it fits; more tiles get a row per category.
  const oneRow = groups.reduce((sum, group) => sum + group.tiles.length, 0) <= 7;
  const columns = { "--groups": groups.map((group) => `${group.tiles.length}fr`).join(" ") } as CSSProperties;

  return (
    <section aria-labelledby="shop-by-category" className="border-b border-[#222] bg-[#111111] py-5 text-white sm:py-6">
      <div className="mx-auto max-w-[1400px] px-3 sm:px-6 lg:px-12">
        <h2 id="shop-by-category" className="heading-font text-center text-[28px] leading-tight sm:text-4xl lg:text-5xl">
          SHOP BY <span className="text-[#9c7d23]">CATEGORY</span>
        </h2>
        <div className="mb-6 mt-2 flex flex-col items-center gap-4 text-center">
          <p className="max-w-xl font-outfit text-base text-white/80 sm:text-lg">
            Beautiful clothing and jewellery for every special day. Pick your favourite and start shopping.
          </p>
          <Link
            href="/shop"
            className="group inline-flex items-center gap-2 rounded-full bg-white px-7 py-3 font-outfit text-base font-medium text-[#111111] transition-colors hover:bg-[#F8F6F0] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            View all products
            <ArrowRight aria-hidden="true" className="h-5 w-5 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
          </Link>
        </div>
        <div style={columns} className={`grid gap-6 lg:gap-8 ${oneRow ? "lg:grid-cols-[var(--groups)]" : ""}`}>
          {groups.map(({ category, tiles }) => (
            <div key={category.id} className="min-w-0">
              <div className="mb-3 flex items-center gap-4">
                <h3 className="heading-font text-2xl sm:text-3xl">{category.name}</h3>
                <span aria-hidden="true" className="h-px flex-1 bg-white/20" />
              </div>
              <div
                style={{ "--tiles": tiles.length } as CSSProperties}
                className={`grid grid-cols-2 gap-3 ${oneRow ? "sm:grid-cols-[repeat(var(--tiles),minmax(0,1fr))]" : "sm:grid-cols-[repeat(auto-fill,minmax(170px,1fr))]"}`}
              >
                {tiles.map((tile) => (
                  <CategoryTile key={tile.key} tile={tile} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
