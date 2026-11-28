// src/app/library/_components/layout.ts
// Shared column layouts so the books, skeleton and anything else line up.

// items-stretch (the grid default, kept explicit): each card fills its row's height,
// which is what lets the status tags sit on one line across the row
export const LIBRARY_GRID =
  "grid grid-cols-2 min-[520px]:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 items-stretch gap-x-4 sm:gap-x-6 gap-y-9";

export const LIBRARY_LIST = "grid grid-cols-1 gap-2.5";