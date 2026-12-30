"use client";

import { useEffect, useState } from "react";
import { checkCouponAction, listCouponsAction } from "@/app/(site)/coupon-actions";
import { couponDiscount, minOrderProblem, type Coupon, type ListedCoupon } from "@/lib/coupons";

const KEY = "applied_coupon_v1";

function remember(code: string | null) {
  try {
    if (code) window.sessionStorage.setItem(KEY, code);
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the coupon then only stays on this page.
  }
}
function remembered() {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** One coupon shared by the cart and the checkout page. `amount`: what the products cost after free items. */
export function useCoupon(amount: number) {
  const [list, setList] = useState<ListedCoupon[]>([]);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  /** False until a coupon added on the other page has been checked again. */
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      listCouponsAction().then((coupons) => { if (!cancelled) setList(coupons); }).catch(() => {});
      const code = remembered();
      const result = await (code ? checkCouponAction(code).catch(() => null) : null);
      if (cancelled) return;
      if (result?.ok) setCoupon(result.coupon);
      else if (code) {
        setError(result?.error ?? "Could not check your coupon. Please add it again.");
        remember(null);
      }
      setReady(true);
    })();
    return () => { cancelled = true; };
  }, []);

  async function apply(code: string) {
    setChecking(true);
    setError(null);
    try {
      const result = await checkCouponAction(code);
      const problem = result.ok ? minOrderProblem(result.coupon, amount) : result.error;
      if (!result.ok || problem) {
        setError(problem);
        return false;
      }
      setCoupon(result.coupon);
      remember(result.coupon.code);
      return true;
    } catch {
      setError("Could not check the coupon. Please try again.");
      return false;
    } finally {
      setChecking(false);
    }
  }

  function remove() {
    setCoupon(null);
    setError(null);
    remember(null);
  }

  // The cart can change after the coupon was added.
  const tooSmall = coupon ? minOrderProblem(coupon, amount) : null;
  const used = coupon && !tooSmall ? coupon : null;
  return { coupon, code: used?.code ?? null, discount: used ? couponDiscount(used, amount) : 0, amount, list, tooSmall, error, checking, ready, clearError: () => setError(null), apply, remove };
}
