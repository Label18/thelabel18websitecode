"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, TicketPercent } from "lucide-react";
import toast from "react-hot-toast";
import { couponTitle, minOrderProblem, type ListedCoupon } from "@/lib/coupons";
import type { useCoupon } from "@/lib/use-coupon";

type CouponState = ReturnType<typeof useCoupon>;
const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

/** "Apply Promo Code" in the cart and at checkout. Opens the coupon screen. */
export default function CouponBox({ coupon }: { coupon: CouponState }) {
  const [open, setOpen] = useState(false);
  const usable = coupon.list.filter((item) => canUse(item, coupon.amount)).length;
  const show = () => {
    coupon.clearError();
    setOpen(true);
  };

  return (
    <section aria-label="Coupon" className="font-outfit">
      {coupon.coupon ? (
        <div className="rounded-xl border border-[#D4AF37]/60 bg-[#FBF8F1] px-4 py-3">
          <div className="flex items-start gap-3">
            <TicketPercent aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#9c7d23]" />
            <div className="min-w-0 flex-1">
              <p className="break-all text-sm font-semibold text-[#1A1A1A]">{coupon.coupon.code}</p>
              {coupon.code && <p className="text-xs text-[#7d6317]">Applied. You save {rupees(coupon.discount)}</p>}
              {coupon.tooSmall && <p role="status" className="text-xs text-red-700">{coupon.tooSmall}</p>}
            </div>
          </div>
          <div className="mt-2 flex gap-5 pl-8 text-xs font-medium text-[#1A1A1A]/80">
            <button type="button" onClick={show} className="py-1 underline underline-offset-2 hover:text-[#1A1A1A]">Change</button>
            <button type="button" onClick={coupon.remove} className="py-1 underline underline-offset-2 hover:text-[#1A1A1A]">Remove</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={show} className="flex w-full items-center gap-3 rounded-xl border border-[#D4AF37]/60 bg-white px-4 py-3.5 text-left transition-colors hover:bg-[#FBF8F1]">
          <TicketPercent aria-hidden="true" className="h-5 w-5 shrink-0 text-[#9c7d23]" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-[#1A1A1A]">Apply Promo Code</span>
            {usable > 0 && <span className="block text-xs text-[#7d6317]">{usable} {usable === 1 ? "coupon" : "coupons"} for this order</span>}
          </span>
          <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#1A1A1A]/60" />
        </button>
      )}
      {!open && coupon.error && <p role="alert" className="mt-2 text-xs text-red-700">{coupon.error}</p>}
      {open && <CouponScreen coupon={coupon} onClose={() => setOpen(false)} />}
    </section>
  );
}

const canUse = (item: ListedCoupon, amount: number) => !item.startsOn && !minOrderProblem(item, amount);

/** Type a code or choose one from the admin panel, then press Apply. Full screen on phones. */
function CouponScreen({ coupon, onClose }: { coupon: CouponState; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const [chosen, setChosen] = useState(coupon.coupon?.code ?? "");
  const valid = coupon.list.filter((item) => canUse(item, coupon.amount));
  const notValid = coupon.list.filter((item) => !canUse(item, coupon.amount));
  const code = typed.trim() || chosen;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = before;
      element?.close();
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!code || coupon.checking) return;
    if (await coupon.apply(code)) {
      toast.success(`Coupon ${code.toUpperCase()} applied`);
      onClose();
    }
  }

  function clear() {
    setTyped("");
    setChosen("");
    coupon.remove();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="coupon-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === dialog.current) onClose(); }}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-white p-0 font-outfit text-[#1A1A1A] backdrop:bg-black/50 sm:m-auto sm:h-[min(720px,88dvh)] sm:w-[620px] sm:rounded-2xl"
    >
      <form onSubmit={submit} className="flex h-full flex-col">
        <header className="flex items-center gap-2 border-b border-[#1A1A1A]/10 px-3 py-3 sm:px-5">
          <button type="button" onClick={onClose} aria-label="Back" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#F8F6F0]">
            <ArrowLeft aria-hidden="true" className="h-5 w-5" />
          </button>
          <h2 id="coupon-title" className="text-lg font-semibold">Apply Coupon</h2>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6">
          <div className="p-4 sm:p-5">
            <input
              value={typed}
              onChange={(event) => { setTyped(event.target.value); setChosen(""); coupon.clearError(); }}
              aria-label="Coupon code"
              aria-invalid={!!coupon.error}
              placeholder="Type coupon code here"
              autoComplete="off"
              autoCapitalize="characters"
              className="h-13 w-full rounded-lg border border-[#1A1A1A]/20 bg-white px-4 text-base uppercase placeholder:normal-case placeholder:text-[#1A1A1A]/55 focus:border-[#9c7d23] focus:outline-none"
            />
            {coupon.error && <p role="alert" className="mt-2 text-sm text-red-700">{coupon.error}</p>}
          </div>

          <CouponGroup title="Choose a valid coupon">
            {valid.map((item) => (
              <label key={item.code} className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors ${chosen === item.code ? "border-[#9c7d23] bg-[#FBF8F1]" : "border-[#1A1A1A]/15 hover:border-[#D4AF37]"}`}>
                <input type="radio" name="coupon" checked={chosen === item.code} onChange={() => { setChosen(item.code); setTyped(""); coupon.clearError(); }} className="mt-0.5 h-5 w-5 shrink-0 accent-[#9c7d23]" />
                <CouponText item={item} />
              </label>
            ))}
            {valid.length === 0 && <p className="text-sm text-[#1A1A1A]/75">No coupon for this order now. You can still type a code above.</p>}
          </CouponGroup>

          {notValid.length > 0 && (
            <CouponGroup title="Coupons not valid for this order">
              {notValid.map((item) => (
                <div key={item.code} className="flex gap-3 rounded-lg border border-[#1A1A1A]/10 bg-[#FAFAF8] p-4">
                  <span aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 border-[#1A1A1A]/20" />
                  <CouponText item={item} note={item.startsOn ? `Starts on ${item.startsOn}` : `Shop for ${rupees(Math.round((Number(item.min_order_value) - coupon.amount) * 100) / 100)} more`} />
                </div>
              ))}
            </CouponGroup>
          )}
        </div>

        <footer className="grid grid-cols-2 gap-3 border-t border-[#1A1A1A]/10 bg-white p-4 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] sm:px-5">
          <button type="button" onClick={clear} className="h-12 rounded-lg border border-[#1A1A1A]/50 bg-white text-base font-semibold hover:bg-[#F8F6F0]">Clear</button>
          <button type="submit" disabled={!code || coupon.checking} className="h-12 rounded-lg bg-gradient-to-r from-[#F5E6C8] via-[#E6C35C] to-[#D4AF37] text-base font-semibold text-black disabled:cursor-not-allowed disabled:opacity-50">
            {coupon.checking ? "Checking" : "Apply"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

function CouponGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="bg-[#F5F3EE] px-4 py-3.5 text-base font-semibold sm:px-5">{title}</h3>
      <div className="space-y-3 p-4 sm:p-5">{children}</div>
    </section>
  );
}

/** note: why this coupon cannot be used now. */
function CouponText({ item, note }: { item: ListedCoupon; note?: string }) {
  const min = Number(item.min_order_value ?? 0);
  return (
    <span className="min-w-0">
      <span className="flex flex-wrap gap-x-3">
        <span className={`break-all text-base font-semibold ${note ? "text-[#1A1A1A]/70" : ""}`}>{item.code}</span>
        {note && <span className="text-sm font-semibold leading-6 text-[#7d6317]">{note}</span>}
      </span>
      <span className="mt-1 block text-sm text-[#1A1A1A]/75">{couponTitle(item)} on {min > 0 ? `orders of ${rupees(min)} or more` : "any order"}</span>
      {item.ends && <span className={`mt-0.5 block text-sm ${item.ends.startsWith("Expires") ? "text-red-700" : "text-[#1A1A1A]/75"}`}>{item.ends}</span>}
    </span>
  );
}

/** The coupon line in an order summary. */
export function CouponLine({ coupon }: { coupon: CouponState }) {
  if (!coupon.code || coupon.discount <= 0) return null;
  return (
    <div className="flex justify-between gap-4 font-medium text-[#7d6317]">
      <span className="min-w-0 break-all">Coupon ({coupon.code})</span>
      <span className="shrink-0 font-semibold">−{rupees(coupon.discount)}</span>
    </div>
  );
}
