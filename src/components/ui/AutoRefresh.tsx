"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-renders the current route after a delay, e.g. while upstream data is still downloading. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setTimeout(() => router.refresh(), seconds * 1000);
    return () => clearTimeout(id);
  }, [router, seconds]);
  return null;
}
