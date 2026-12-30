"use client";

import { useEffect, useMemo, useState } from "react";
import ProductCard from "@/components/ProductCard";
import SuggestionRow from "@/components/SuggestionRow";
import { cartTargets, fetchSuggestionRules, mixSuggestions } from "@/lib/suggestions";
import { createClient } from "@/lib/supabase/client";
import { getChosenProducts, getInStockProducts, type ProductWithPrice } from "@/lib/supabase/products";

type Item = { productId: string; subCategoryId: string | null };

const LIMIT = 4;

/** Below the cart: products that go with the ones in it. */
export default function CartSuggestions({ items }: { items: Item[] }) {
  // One key per kind of suggestion, so changing a quantity does not load again.
  const subIds = [...new Set(items.map((item) => item.subCategoryId).filter((id): id is string => !!id))].sort().join(",");
  const productIds = [...new Set(items.map((item) => item.productId))].sort().join(",");
  const key = `${subIds}|${productIds}`;
  const [loaded, setLoaded] = useState<{ chosen: ProductWithPrice[]; groups: ProductWithPrice[][] } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const db = createClient();
      const [chosen, rules] = await Promise.all([getChosenProducts(db, productIds.split(",")), fetchSuggestionRules(db)]);
      const targets = cartTargets(subIds.split(",").filter(Boolean), rules);
      return { chosen, groups: await Promise.all(targets.map((subCategoryId) => getInStockProducts(db, { subCategoryId }))) };
    }
    load()
      .then((result) => { if (!cancelled) setLoaded(result); })
      // Suggestions are an extra: the cart works without them.
      .catch((error) => console.warn("Could not load suggestions:", error));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key covers the products
  }, [key]);

  const products = useMemo(() => {
    // Until new suggestions arrive the last ones stay, so the page does not jump.
    if (!loaded) return [];
    const canAdd = (product: ProductWithPrice) => !items.some((item) => item.productId === product.id);
    // Products the admin chose come first, then the category rules fill the row.
    const chosen = loaded.chosen.filter((product) => product.inStock && canAdd(product));
    const rest = loaded.groups.map((group) => group.filter((product) => canAdd(product) && !chosen.some((c) => c.id === product.id)));
    return [...chosen, ...mixSuggestions(rest, LIMIT, "")].slice(0, LIMIT);
  }, [loaded, items]);

  if (products.length === 0) return null;

  return (
    <SuggestionRow title="Goes well with" highlight="your cart" text="Picked to match your products">
      {products.map((product) => <ProductCard key={product.id} product={product} />)}
    </SuggestionRow>
  );
}
