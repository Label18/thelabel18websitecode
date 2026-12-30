import { offerLabel, type OfferGroup } from "@/lib/offers";

type Item = { key: string; name: string; detail?: string | null; price: number; quantity: number };

const rupees = (amount: number) => `₹${(Math.round(amount * 100) / 100).toLocaleString("en-IN")}`;

/** Every product with its price, the subtotal, then the free products of each offer. */
export default function OrderPriceLines({ items, groups }: { items: Item[]; groups: OfferGroup[] }) {
  const byKey = new Map(items.map((item) => [item.key, item]));
  const pieces = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <>
      <ul className="space-y-2.5 border-b border-neutral-100 pb-3">
        {items.map((item) => (
          <li key={item.key} className="flex items-start justify-between gap-4">
            <span className="min-w-0 break-words font-normal text-[#1A1A1A]">
              {item.name}
              <span className="block text-xs text-[#1A1A1A]/60">
                {[item.detail, item.quantity > 1 ? `${item.quantity} × ${rupees(item.price)}` : null].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="shrink-0 font-semibold text-[#1A1A1A]">{rupees(item.price * item.quantity)}</span>
          </li>
        ))}
      </ul>

      <div className="flex justify-between text-[#1A1A1A]/70">
        <span>Subtotal ({pieces} {pieces === 1 ? "product" : "products"})</span>
        <span className="font-semibold text-[#1A1A1A]">{rupees(subtotal)}</span>
      </div>

      {groups.filter((group) => group.discount > 0).map((group) => (
        <div key={group.offer.id} className="space-y-1.5 rounded-lg bg-emerald-50 px-3 py-2.5 text-emerald-800">
          <p className="font-semibold">{offerLabel(group.offer)}</p>
          {group.free.map(({ key, quantity }) => {
            const item = byKey.get(key);
            if (!item) return null;
            return (
              <div key={key} className="flex items-start justify-between gap-4 font-normal">
                <span className="min-w-0 break-words">
                  {item.name}
                  {quantity > 1 && ` × ${quantity}`}
                </span>
                <span className="shrink-0 font-semibold">−{rupees(item.price * quantity)}</span>
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}
