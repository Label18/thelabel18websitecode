import { Info } from "lucide-react";

export const SALE_REMINDER = "No exchange and no return on sale products";

/** Shown wherever a product from a running offer is chosen or paid for. */
export default function SaleReminder({ className = "" }: { className?: string }) {
  return (
    <p
      role="note"
      className={`flex items-center gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 font-outfit text-sm font-semibold leading-snug text-rose-800 ${className}`}
    >
      <Info aria-hidden="true" className="h-5 w-5 shrink-0" />
      {SALE_REMINDER}
    </p>
  );
}
