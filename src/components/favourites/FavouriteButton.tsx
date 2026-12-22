"use client";

import { useOptimistic, useTransition } from "react";
import clsx from "clsx";
import { Star } from "lucide-react";
import { toggleFavourite } from "@/app/actions/favourites";

export function FavouriteButton({ favKey, initial, label }: { favKey: string; initial: boolean; label: string }) {
  const [pending, startTransition] = useTransition();
  const [fav, setFav] = useOptimistic(initial);

  return (
    <button
      type="button"
      aria-pressed={fav}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          setFav(!fav);
          await toggleFavourite(favKey);
        })
      }
      className={clsx(
        "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition disabled:opacity-70",
        fav ? "border-amber-400/50 bg-amber-400/10 text-amber-300 hover:bg-amber-400/15" : "border-ink-600 text-mute hover:border-ink-500 hover:text-white",
      )}
    >
      <Star className={clsx("size-4", fav && "fill-amber-300")} />
      {fav ? "Favourited" : "Add to favourites"}
      <span className="sr-only"> — {label}</span>
    </button>
  );
}
