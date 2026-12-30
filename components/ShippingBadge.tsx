import { Truck } from "lucide-react";
import { PRE_ORDER_TIME } from "@/lib/pre-orders";

export const SHIPPING_TIME = "5–7 Working Days";

export default function ShippingBadge({ size = "sm", preOrder = false }: { size?: "sm" | "lg"; preOrder?: boolean }) {
  const large = size === "lg";
  return (
    <p
      className={`flex items-center rounded-md border border-[#D4AF37]/60 bg-[#FBF1D3] font-outfit text-[#2C1810] ${
        large ? "gap-2.5 px-4 py-3 text-sm" : "gap-1.5 px-2 py-1.5 text-[10px] sm:text-xs"
      }`}
    >
      <Truck aria-hidden="true" className={`shrink-0 text-[#9c7d23] ${large ? "h-5 w-5" : "h-3.5 w-3.5"}`} />
      <span className="leading-tight">
        {preOrder ? "Pre-Order Shipping" : "Shipping"}: <strong className="font-bold">{preOrder ? PRE_ORDER_TIME : SHIPPING_TIME}</strong>
      </span>
    </p>
  );
}

/** Shipping time in an order summary: one row for each kind of product in it. */
export function ShippingTimeRows({ items }: { items: { isPreOrder: boolean }[] }) {
  const preOrder = items.some((item) => item.isPreOrder);
  const regular = items.some((item) => !item.isPreOrder);
  const rows = [
    regular && ["Shipping Time", SHIPPING_TIME],
    preOrder && [regular ? "Pre-Order Items" : "Pre-Order Shipping", PRE_ORDER_TIME],
  ].filter((row): row is [string, string] => !!row);

  return rows.map(([label, time]) => (
    <div key={label} className="flex items-center justify-between text-xs text-[#1A1A1A]/70">
      <span>{label}</span>
      <span className="text-xs font-bold text-[#9c7d23] sm:text-[13px]">{time}</span>
    </div>
  ));
}
