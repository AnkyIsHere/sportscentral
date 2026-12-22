"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { FAVOURITES_COOKIE, MAX_FAVOURITES, isFavouriteKey, parseFavourites } from "@/lib/favourites";

/** Add or remove a favourite. Returns the new state for optimistic UI reconciliation. */
export async function toggleFavourite(key: string): Promise<{ favourite: boolean }> {
  if (!isFavouriteKey(key)) throw new Error("Invalid favourite key");
  const store = await cookies();
  const current = parseFavourites(store.get(FAVOURITES_COOKIE)?.value);
  const exists = current.includes(key);
  const next = exists ? current.filter((k) => k !== key) : [key, ...current].slice(0, MAX_FAVOURITES);
  store.set(FAVOURITES_COOKIE, JSON.stringify(next), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
  });
  revalidatePath("/favourites");
  return { favourite: !exists };
}
