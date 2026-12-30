"use client";

import { Gift, Plus } from "lucide-react";
import Link from "@/components/HoverPrefetchLink";
import { hasSeparateFree, offerHref, offerLabel, type Offer, type OfferGroup } from "@/lib/offers";

const baseButton = "inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2.5 text-sm font-semibold";
const addButton = `${baseButton} bg-white text-[#2C1810] hover:bg-[#F5E6C8]`;

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Says what is in the cart and what is still needed. */
function describe(group: OfferGroup) {
  const { offer, bought, chosenFree, missingFree } = group;
  const addBuy = group.missing - missingFree;
  const added = `You added ${count(bought, "product")}`;

  let text: string;
  if (!hasSeparateFree(offer)) {
    text = `${added}. Add ${addBuy} more to complete ${offerLabel(offer)}.`;
  } else if (addBuy > 0) {
    const thenFree = missingFree > 0 ? ` and choose ${count(missingFree, "free item")}` : "";
    text = `${added}${chosenFree > 0 ? ` and chose ${count(chosenFree, "free item")}` : ""}. Add ${addBuy} more ${addBuy === 1 ? "product" : "products"}${thenFree}.`;
  } else if (chosenFree > 0) {
    text = `${added}, so you get ${count(chosenFree + missingFree, "free item")}. You chose ${chosenFree}. Choose ${missingFree} more.`;
  } else {
    text = `${added}, so you get ${count(missingFree, "free item")}. Choose ${missingFree === 1 ? "it" : "them"} now.`;
  }
  return { addBuy, text };
}

function AddLinks({ group }: { group: OfferGroup }) {
  const { addBuy } = describe(group);
  return (
    <>
      {addBuy > 0 && (
        <Link href={offerHref(group.offer)} className={addButton}>
          <Plus aria-hidden="true" className="h-4 w-4" />
          Add {count(addBuy, "product")}
        </Link>
      )}
      {group.missingFree > 0 && (
        <Link href={offerHref(group.offer, "free")} className={addButton}>
          <Gift aria-hidden="true" className="h-4 w-4" />
          Choose {count(group.missingFree, "free item")}
        </Link>
      )}
    </>
  );
}

/** Top of the cart: what an offer still needs. Only a reminder: without it the items are billed at the normal price. */
export default function OfferNotice({ groups, unused }: { groups: OfferGroup[]; unused: Offer[] }) {
  const unfinished = groups.filter((group) => group.missing > 0);
  if (unfinished.length + unused.length === 0) return null;

  const row = "flex flex-col gap-4 rounded-2xl bg-[#2C1810] p-4 text-white sm:flex-row sm:items-center sm:justify-between sm:p-5";
  return (
    <div role="status" className="mb-5 space-y-3 font-outfit">
      {unfinished.map((group) => (
        <div key={group.offer.id} className={row}>
          <div>
            <p className="text-base font-semibold">{offerLabel(group.offer)}</p>
            <p className="mt-0.5 text-sm text-white/85">{describe(group).text}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2"><AddLinks group={group} /></div>
        </div>
      ))}
      {unused.map((offer) => (
        <div key={offer.id} className={row}>
          <div>
            <p className="text-base font-semibold">{offerLabel(offer)}</p>
            <p className="mt-0.5 text-sm text-white/85">
              Add {offer.buy_quantity} {offer.buy_quantity === 1 ? "product" : "products"} from this offer to use your free item. Without it, you pay the full price.
            </p>
          </div>
          <Link href={offerHref(offer)} className={`${addButton} sm:flex-none`}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            Add {count(offer.buy_quantity, "product")}
          </Link>
        </div>
      ))}
    </div>
  );
}
