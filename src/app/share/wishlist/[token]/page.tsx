// src/app/share/wishlist/[token]/page.tsx
// The public wishlist page people open from a share link. No account needed.
// Loads everything with one database call (get_shared_wishlist_page, see
// supabase/shared-wishlist-page.sql), then SharedWishlistView draws it.

import type { Metadata } from "next";
import { cache } from "react";

import { supabase } from "../../../../lib/supabase";
import SharedWishlistView, { type SharedWishlist } from "./SharedWishlistView";

export const dynamic = "force-dynamic";

type LoadResult =
  | { state: "ok"; data: SharedWishlist }
  | { state: "unavailable" }
  | { state: "error" };

// Share tokens are long random strings (letters, numbers, - and _)
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

const load = cache(async (token: string): Promise<LoadResult> => {
  if (!TOKEN_PATTERN.test(token)) return { state: "unavailable" };

  const { data, error } = await supabase.rpc("get_shared_wishlist_page", { p_token: token });

  if (error) {
    console.error("Shared wishlist load failed:", error.message);
    return { state: "error" };
  }
  if (!data) return { state: "unavailable" };

  return { state: "ok", data: data as SharedWishlist };
});

type PageProps = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { token } = await params;
  const result = await load(token);
  const name = result.state === "ok" ? result.data.name : null;

  return {
    title: name ? `${name}'s book wishlist · The Archive` : "Book wishlist · The Archive",
    description: "Books they'd love to read, and what they already have, so you don't buy a duplicate.",
    robots: { index: false, follow: false }, // private links stay out of search engines
  };
}

export default async function SharedWishlistPage({ params }: PageProps) {
  const { token } = await params;
  const result = await load(token);

  return <SharedWishlistView result={result} />;
}