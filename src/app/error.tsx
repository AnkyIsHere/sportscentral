"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { Container } from "@/components/ui/primitives";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Container className="py-24 text-center">
      <p className="eyebrow text-f1-soft">Something went wrong</p>
      <h1 className="mt-2 font-display text-3xl font-black">We couldn&apos;t load this page</h1>
      <p className="mx-auto mt-3 max-w-md text-mute">
        A data provider may be temporarily unavailable. No substitute figures are shown in its place.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-f1 px-5 py-2.5 font-semibold text-white transition hover:bg-red-600"
      >
        <RotateCcw className="size-4" /> Try again
      </button>
    </Container>
  );
}
