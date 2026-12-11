"use client";

// src/app/share/wishlist/[token]/SharedWishlistView.tsx
// What a gift-giver sees: the wishlist, a "Do they already have it?" checker,
// their favourite authors and the books they loved, so they can buy with confidence.
// Works from small phones up to desktop.

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";

// ============================================================
// Types (match supabase/shared-wishlist-page.sql)
// ============================================================

export interface SharedBook {
  title: string;
  author: string | null;
  cover_url: string | null;
  isbn_13: string | null;
  isbn_10: string | null;
  binding: string | null;
  pages: number | null;
  published: string | null;
}

export interface OwnedBook {
  title: string;
  author: string | null;
  isbn_13: string | null;
  isbn_10: string | null;
}

export interface AuthorStat {
  author: string;
  owned: number;
  read: number;
  avg_rating: number | null;
  rated: number;
}

export interface LovedBook {
  title: string;
  author: string | null;
  cover_url: string | null;
  rating: number;
}

export interface SharedWishlist {
  name: string | null;
  items: SharedBook[] | null;
  owned: OwnedBook[] | null;
  stats: { owned: number; read: number; reading: number } | null;
  authors: AuthorStat[] | null;
  loved: LovedBook[] | null;
  reading_now: { title: string; author: string | null; cover_url: string | null }[] | null;
}

type Result = { state: "ok"; data: SharedWishlist } | { state: "unavailable" } | { state: "error" };

// ============================================================
// Helpers: matching across editions (same rules as the wishlist page)
// ============================================================

const ISBN_PATTERN = /^(?:\d{10}|\d{9}X|\d{13})$/i;

const cleanIsbn = (value: string) => value.replace(/[-\s]/g, "").toUpperCase();

const stripAccents = (value: string) => value.normalize("NFKD").replace(/[̀-ͯ]/g, "");

/** "Things We Left Behind (Knockemout, #3)" -> "things we left behind" */
function normalizeTitle(title: string | null | undefined) {
  if (!title) return "";
  const base = stripAccents(title).toLowerCase().replace(/&/g, " and ");
  const withoutExtras = base.replace(/\s*[:([].*$/, "");
  const clean = (text: string) =>
    text
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/^(the|a|an)\s+/, "")
      .replace(/\s+/g, " ")
      .trim();
  return clean(withoutExtras) || clean(base);
}

function normalizeText(text: string | null | undefined) {
  if (!text) return "";
  return stripAccents(text).toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function toIsbn13(isbn: string | null | undefined): string | null {
  if (!isbn) return null;
  const clean = cleanIsbn(isbn);
  if (/^\d{13}$/.test(clean)) return clean;
  if (!/^\d{9}[\dX]$/.test(clean)) return null;
  const core = `978${clean.slice(0, 9)}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(core[i]) * (i % 2 === 0 ? 1 : 3);
  return `${core}${(10 - (sum % 10)) % 10}`;
}

const isbnKeys = (b: { isbn_13: string | null; isbn_10: string | null }) =>
  [toIsbn13(b.isbn_13), toIsbn13(b.isbn_10)].filter((k): k is string => !!k);

/** Covers must load over https on phones */
const safeCover = (url: string | null | undefined) =>
  typeof url === "string" && url ? url.replace(/^http:\/\//i, "https://") : null;

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

const formatRating = (v: number | null) => (v == null ? "" : String(Number(Number(v).toFixed(1))));

const yearOf = (date: string | null) => (date ? String(date).slice(0, 4) : null);

const findOnline = (b: { title: string; author: string | null }) =>
  `https://www.google.com/search?q=${encodeURIComponent(`${b.title} ${b.author ?? ""} book`.trim())}`;

const moreByAuthor = (author: string) =>
  `https://openlibrary.org/search?author=${encodeURIComponent(author)}&sort=new`;

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-[#7a947c] focus-visible:ring-offset-2 focus-visible:ring-offset-[#Fdfaf3]";

// ============================================================
// Page
// ============================================================

export default function SharedWishlistView({ result }: { result: Result }) {
  return (
    <main className="min-h-screen bg-[#Fdfaf3] text-[#0f172a] relative overflow-x-clip">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700&display=swap');
            .font-classical { font-family: 'Playfair Display', Georgia, serif; }
            .no-scrollbar::-webkit-scrollbar { display: none; }
            .no-scrollbar { scrollbar-width: none; }
          `,
        }}
      />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[min(900px,160vw)] h-[420px] bg-[#d8d0e3]/25 rounded-full blur-[120px] -z-10 pointer-events-none" />

      <header className="max-w-6xl mx-auto px-4 sm:px-8 pt-5 sm:pt-7 flex items-center justify-between">
        <Link href="/" className={`font-classical text-xl font-semibold rounded ${focusRing}`}>
          The Archive
        </Link>
        <span className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Shared wishlist</span>
      </header>

      {result.state === "ok" ? (
        <Wishlist data={result.data} />
      ) : (
        <Unavailable error={result.state === "error"} />
      )}

      <footer className="max-w-6xl mx-auto px-4 sm:px-8 pb-10 text-center text-xs text-slate-400">
        Made with The Archive. You can only view this list.
      </footer>
    </main>
  );
}

function Unavailable({ error }: { error: boolean }) {
  return (
    <section className="max-w-lg mx-auto px-5 py-20 sm:py-28 text-center">
      <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-[#d8d0e3]/50 flex items-center justify-center">
        <span className="font-classical text-2xl">A</span>
      </div>
      <h1 className="font-classical text-3xl sm:text-4xl font-semibold">
        {error ? "This wishlist couldn't load" : "This wishlist isn't available"}
      </h1>
      <p className="mt-4 text-slate-600 leading-7">
        {error
          ? "Something went wrong on our side. Try again in a few minutes."
          : "The link may have been replaced or turned off. Ask the person who shared it to send you a new one."}
      </p>
    </section>
  );
}

// ============================================================
// The wishlist and library view
// ============================================================

function Wishlist({ data }: { data: SharedWishlist }) {
  const items = data.items ?? [];
  const owned = data.owned ?? [];
  const authors = data.authors ?? [];
  const loved = data.loved ?? [];
  const readingNow = data.reading_now ?? [];
  const stats = data.stats ?? { owned: owned.length, read: 0, reading: 0 };
  const name = data.name?.trim() || null;
  const who = name ?? "They";

  const [filter, setFilter] = useState("");
  const filtered = useMemo(() => {
    const term = normalizeText(filter);
    if (!term) return items;
    return items.filter(
      (b) =>
        normalizeText(b.title).includes(term) ||
        normalizeText(b.author).includes(term) ||
        isbnKeys(b).some((k) => k.includes(term.replace(/\s/g, "")))
    );
  }, [items, filter]);

  const hasLibrary = stats.owned > 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-8 sm:pt-12 pb-16 space-y-12 sm:space-y-16">
      {/* ---------------- Intro ---------------- */}
      <section>
        <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.22em] text-[#7a947c]">
          Gift ideas
        </p>
        <h1 className="mt-2 font-classical text-4xl sm:text-5xl md:text-6xl font-semibold leading-[1.08] break-words">
          {name ? `${name}'s wishlist` : "A book wishlist"}
        </h1>
        <p className="mt-4 text-base sm:text-lg text-slate-600 font-light max-w-2xl leading-7">
          {items.length > 0
            ? `${plural(items.length, "book")} ${name ? `${name} would` : "they'd"} love to read. Anything here is a safe pick.`
            : "Nothing on the list yet. The library below shows what they already have and love."}
        </p>

        {hasLibrary && (
          <ul className="mt-6 flex flex-wrap gap-2 text-sm">
            <Chip>{plural(stats.owned, "book")} in their library</Chip>
            {stats.read > 0 && <Chip>{plural(stats.read, "book")} read</Chip>}
            {stats.reading > 0 && <Chip>Reading {stats.reading} now</Chip>}
          </ul>
        )}
      </section>

      {/* ---------------- Duplicate checker ---------------- */}
      {hasLibrary && <Checker owned={owned} wishlist={items} name={name} />}

      {/* ---------------- Wishlist ---------------- */}
      <section aria-labelledby="list-heading">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 id="list-heading" className="font-classical text-2xl sm:text-3xl font-semibold">
              On the wishlist
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Tap <span className="font-medium text-slate-600">Copy ISBN</span> to find the exact edition in a shop.
            </p>
          </div>
          {items.length > 8 && (
            <div className="sm:w-72">
              <label htmlFor="wish-filter" className="sr-only">
                Filter the wishlist
              </label>
              <input
                id="wish-filter"
                type="search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter by title or author"
                className="w-full h-11 px-5 bg-white border border-slate-200 rounded-full text-base sm:text-sm placeholder:text-slate-400 focus:outline-none focus:border-[#7a947c] focus:ring-4 focus:ring-[#7a947c]/15"
              />
            </div>
          )}
        </div>

        {items.length === 0 ? (
          <p className="bg-white/70 border border-dashed border-[#0f172a]/12 rounded-3xl p-8 text-center text-slate-500">
            The wishlist is empty right now.
          </p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-slate-500">No wishlist books match “{filter.trim()}”.</p>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-4 sm:gap-x-5 gap-y-8 sm:gap-y-10">
            {filtered.map((book, i) => (
              <WishCard key={`${book.isbn_13 ?? book.isbn_10 ?? book.title}-${i}`} book={book} />
            ))}
          </ul>
        )}
      </section>

      {/* ---------------- Favourite authors ---------------- */}
      {authors.length > 0 && <Authors authors={authors} who={who} />}

      {/* ---------------- Books they loved ---------------- */}
      {loved.length > 0 && (
        <section aria-labelledby="loved-heading">
          <h2 id="loved-heading" className="font-classical text-2xl sm:text-3xl font-semibold">
            Books {name ?? "they"} loved
          </h2>
          <p className="text-sm text-slate-500 mt-1 mb-6 max-w-2xl">
            Rated 4 stars or more. Something in the same style is a good bet, and they already own these.
          </p>
          <ul className="no-scrollbar flex gap-4 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 pb-2 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-4 lg:grid-cols-6 sm:overflow-visible">
            {loved.map((b, i) => (
              <li key={`${b.title}-${i}`} className="snap-start shrink-0 w-[38%] min-[420px]:w-[30%] sm:w-auto">
                <Cover src={b.cover_url} title={b.title} author={b.author} />
                <p className="mt-2.5 font-classical font-semibold text-[15px] leading-snug line-clamp-2">{b.title}</p>
                {b.author && <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{b.author}</p>}
                <p className="text-xs text-[#a67c2a] mt-1" aria-label={`Rated ${formatRating(b.rating)} out of 5`}>
                  ★ {formatRating(b.rating)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---------------- Reading now ---------------- */}
      {readingNow.length > 0 && (
        <section aria-labelledby="now-heading">
          <h2 id="now-heading" className="font-classical text-2xl sm:text-3xl font-semibold">
            Reading right now
          </h2>
          <p className="text-sm text-slate-500 mt-1 mb-5">Skip these: they already have them.</p>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {readingNow.map((b, i) => (
              <li key={`${b.title}-${i}`} className="flex items-center gap-3 bg-white rounded-2xl border border-[#0f172a]/5 p-3">
                <Cover src={b.cover_url} title={b.title} author={b.author} small className="w-11 shrink-0" />
                <div className="min-w-0">
                  <p className="font-classical font-semibold leading-snug line-clamp-2">{b.title}</p>
                  {b.author && <p className="text-xs text-slate-500 line-clamp-1">{b.author}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <li className="px-3.5 py-1.5 rounded-full bg-white border border-[#0f172a]/8 text-slate-600 shadow-[0_4px_14px_rgba(15,23,42,0.04)]">
      {children}
    </li>
  );
}

// ============================================================
// Wishlist card
// ============================================================

function WishCard({ book }: { book: SharedBook }) {
  const isbn = book.isbn_13 || book.isbn_10;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  async function copyIsbn() {
    if (!isbn) return;
    try {
      await navigator.clipboard.writeText(isbn);
      setCopied(true);
    } catch {
      // Clipboard blocked: the ISBN is still shown on the card
    }
  }

  const details = [book.binding, book.pages ? `${book.pages} pages` : null, yearOf(book.published)]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex flex-col min-w-0">
      <Cover src={book.cover_url} title={book.title} author={book.author} className="shadow-md" />
      <div className="mt-3 flex-1 min-w-0">
        <h3 className="font-classical font-semibold text-[15px] sm:text-[17px] leading-snug line-clamp-3 break-words">
          {book.title}
        </h3>
        {book.author && <p className="text-sm text-slate-500 mt-1 line-clamp-1">{book.author}</p>}
        {details && <p className="text-xs text-slate-400 mt-1 line-clamp-1">{details}</p>}
        {isbn && <p className="text-[11px] text-slate-400 mt-1 tabular-nums break-all">ISBN {isbn}</p>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {isbn && (
          <button
            type="button"
            onClick={copyIsbn}
            className={`flex-1 min-w-[96px] h-10 px-3 rounded-full bg-[#0f172a] text-[#Fdfaf3] text-xs sm:text-sm font-medium hover:bg-[#7a947c] transition-colors ${focusRing}`}
            aria-label={`Copy the ISBN of ${book.title}`}
          >
            {copied ? "Copied ✓" : "Copy ISBN"}
          </button>
        )}
        <a
          href={findOnline(book)}
          target="_blank"
          rel="noopener noreferrer"
          className={`flex-1 min-w-[96px] h-10 px-3 rounded-full border border-[#7a947c] text-[#4a5c4b] text-xs sm:text-sm font-medium hover:bg-[#7a947c] hover:text-white transition-colors inline-flex items-center justify-center ${focusRing}`}
          aria-label={`Find ${book.title} online`}
        >
          Find it
        </a>
      </div>
    </li>
  );
}

// ============================================================
// "Do they already have it?"
// ============================================================

type Verdict =
  | { kind: "owned"; matches: OwnedBook[] }
  | { kind: "wishlist"; matches: SharedBook[] }
  | { kind: "new" };

function Checker({ owned, wishlist, name }: { owned: OwnedBook[]; wishlist: SharedBook[]; name: string | null }) {
  const [query, setQuery] = useState("");

  const verdict = useMemo<Verdict | null>(() => {
    const raw = query.trim();
    if (raw.length < 3) return null;

    // An ISBN: match the exact edition
    const isbn = cleanIsbn(raw);
    if (ISBN_PATTERN.test(isbn)) {
      const key = toIsbn13(isbn);
      if (!key) return { kind: "new" };
      const ownedHits = owned.filter((b) => isbnKeys(b).includes(key));
      if (ownedHits.length) return { kind: "owned", matches: ownedHits };
      const wishHits = wishlist.filter((b) => isbnKeys(b).includes(key));
      if (wishHits.length) return { kind: "wishlist", matches: wishHits };
      return { kind: "new" };
    }

    // A title (any edition); also catches subtitles and series names
    const term = normalizeTitle(raw) || normalizeText(raw);
    if (term.length < 3) return null;
    const matchTitle = (t: string) => {
      const n = normalizeTitle(t);
      return n.includes(term) || (n.length >= 4 && term.includes(n));
    };
    const ownedHits = owned.filter((b) => matchTitle(b.title));
    if (ownedHits.length) return { kind: "owned", matches: ownedHits.slice(0, 6) };
    const wishHits = wishlist.filter((b) => matchTitle(b.title));
    if (wishHits.length) return { kind: "wishlist", matches: wishHits.slice(0, 6) };
    return { kind: "new" };
  }, [query, owned, wishlist]);

  return (
    <section
      aria-labelledby="check-heading"
      className="bg-white rounded-3xl border border-[#0f172a]/5 shadow-[0_15px_45px_rgba(15,23,42,0.06)] p-5 sm:p-8"
    >
      <h2 id="check-heading" className="font-classical text-2xl sm:text-3xl font-semibold">
        Do they already have it?
      </h2>
      <p className="text-sm text-slate-500 mt-1 leading-6 max-w-2xl">
        Found something in a shop? Type the title or the ISBN from the back cover to check{" "}
        {name ? `${name}'s` : "their"} library of {plural(owned.length, "book")}.
      </p>

      <label htmlFor="check-input" className="sr-only">
        Title or ISBN
      </label>
      <div className="mt-5 flex items-center gap-2 px-4 bg-[#Fdfaf3] border border-slate-200 rounded-2xl focus-within:border-[#7a947c] focus-within:ring-4 focus-within:ring-[#7a947c]/15 transition-all">
        <SearchIcon />
        <input
          id="check-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Title or ISBN"
          autoComplete="off"
          enterKeyHint="search"
          className="flex-1 min-w-0 h-12 bg-transparent text-base placeholder:text-slate-400 focus:outline-none"
        />
      </div>

      <div aria-live="polite">
        {verdict?.kind === "owned" && (
          <div className="mt-4 rounded-2xl border border-[#e0a79d]/60 bg-[#fbefed] p-4 sm:p-5">
            <p className="font-classical text-xl font-semibold text-[#8a3b30]">
              {verdict.matches.length === 1 ? "They already have this" : "They already have books like this"}
            </p>
            <p className="text-sm text-[#8a3b30]/80 mt-1">Best to pick something else.</p>
            <ul className="mt-3 space-y-1.5">
              {verdict.matches.map((b, i) => (
                <li key={`${b.title}-${i}`} className="text-sm text-slate-700">
                  <span className="font-medium">{b.title}</span>
                  {b.author && <span className="text-slate-500">, {b.author}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}

        {verdict?.kind === "wishlist" && (
          <div className="mt-4 rounded-2xl border border-[#7a947c]/30 bg-[#eef3ee] p-4 sm:p-5">
            <p className="font-classical text-xl font-semibold text-[#3f5541]">It&apos;s on their wishlist</p>
            <p className="text-sm text-[#4a5c4b] mt-1">Great pick. They don&apos;t have it yet.</p>
            <ul className="mt-3 space-y-1.5">
              {verdict.matches.map((b, i) => (
                <li key={`${b.title}-${i}`} className="text-sm text-slate-700">
                  <span className="font-medium">{b.title}</span>
                  {b.author && <span className="text-slate-500">, {b.author}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}

        {verdict?.kind === "new" && (
          <div className="mt-4 rounded-2xl border border-[#0f172a]/10 bg-[#Fdfaf3] p-4 sm:p-5">
            <p className="font-classical text-xl font-semibold">Not in their library</p>
            <p className="text-sm text-slate-600 mt-1">
              No match by title or ISBN, so it should be new to them.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

// ============================================================
// Favourite authors
// ============================================================

type AuthorSort = "owned" | "read" | "rating";

const AUTHOR_TABS: { value: AuthorSort; label: string }[] = [
  { value: "owned", label: "Most collected" },
  { value: "read", label: "Most read" },
  { value: "rating", label: "Highest rated" },
];

function Authors({ authors, who }: { authors: AuthorStat[]; who: string }) {
  const [sort, setSort] = useState<AuthorSort>("owned");

  const hasRatings = authors.some((a) => a.rated > 0);
  const tabs = hasRatings ? AUTHOR_TABS : AUTHOR_TABS.filter((t) => t.value !== "rating");

  const list = useMemo(() => {
    const copy = [...authors];
    if (sort === "owned") copy.sort((a, b) => b.owned - a.owned || b.read - a.read);
    if (sort === "read") return copy.filter((a) => a.read > 0).sort((a, b) => b.read - a.read || b.owned - a.owned).slice(0, 8);
    if (sort === "rating")
      return copy
        .filter((a) => a.rated > 0 && a.avg_rating != null)
        .sort((a, b) => Number(b.avg_rating) - Number(a.avg_rating) || b.rated - a.rated)
        .slice(0, 8);
    return copy.slice(0, 8);
  }, [authors, sort]);

  const max = Math.max(
    1,
    ...list.map((a) => (sort === "read" ? a.read : sort === "rating" ? Number(a.avg_rating ?? 0) : a.owned))
  );

  return (
    <section aria-labelledby="authors-heading">
      <h2 id="authors-heading" className="font-classical text-2xl sm:text-3xl font-semibold">
        {who === "They" ? "Authors they love" : `Authors ${who} loves`}
      </h2>
      <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-6">
        A new book by one of these authors makes a great gift. Check it above first, in case they already have it.
      </p>

      <div role="tablist" aria-label="Sort authors" className="no-scrollbar mt-5 flex gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={sort === t.value}
            onClick={() => setSort(t.value)}
            className={`shrink-0 h-10 px-4 rounded-full text-sm font-medium border transition-colors ${focusRing} ${
              sort === t.value
                ? "bg-[#0f172a] border-[#0f172a] text-[#Fdfaf3]"
                : "bg-white border-slate-200 text-slate-600 hover:border-[#7a947c]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ol className="mt-5 grid md:grid-cols-2 gap-3">
        {list.map((a, i) => {
          const value = sort === "read" ? a.read : sort === "rating" ? Number(a.avg_rating ?? 0) : a.owned;
          const width = Math.max(6, Math.round((value / max) * 100));
          return (
            <li key={a.author} className="bg-white rounded-2xl border border-[#0f172a]/5 p-4 flex items-start gap-3 sm:gap-4">
              <span className="w-8 h-8 shrink-0 rounded-full bg-[#d8d0e3]/50 flex items-center justify-center font-classical font-semibold text-sm">
                {i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-classical font-semibold text-lg leading-snug break-words">{a.author}</p>
                  <a
                    href={moreByAuthor(a.author)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`shrink-0 text-xs text-[#4a5c4b] underline underline-offset-4 decoration-[#7a947c]/40 hover:text-[#0f172a] mt-1 rounded ${focusRing}`}
                  >
                    Their books
                  </a>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-[#0f172a]/5 overflow-hidden" aria-hidden="true">
                  <div className="h-full rounded-full bg-[#7a947c]" style={{ width: `${width}%` }} />
                </div>
                <p className="mt-2 text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
                  <span>{plural(a.owned, "book")} owned</span>
                  {a.read > 0 && <span>{a.read} read</span>}
                  {a.rated > 0 && a.avg_rating != null && (
                    <span className="text-[#a67c2a]">★ {formatRating(a.avg_rating)} average</span>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ============================================================
// Small pieces
// ============================================================

function Cover({
  src,
  title,
  author,
  className = "",
  small = false,
}: {
  src: string | null;
  title: string;
  author?: string | null;
  className?: string;
  small?: boolean;
}) {
  const url = safeCover(src);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);

  return (
    <div className={`relative aspect-[2/3] rounded-lg overflow-hidden bg-[#e9e4d9] ${className}`}>
      {url && !failed ? (
        // Plain img: covers come from many sites, and this avoids image-domain setup
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={`Cover of ${title}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : small ? (
        <div className="w-full h-full bg-[#0f172a] flex items-center justify-center">
          <span className="font-classical text-[#Fdfaf3]/60 text-sm">A</span>
        </div>
      ) : (
        <div className="w-full h-full p-3 flex flex-col justify-between bg-[#0f172a] text-[#Fdfaf3]">
          <span className="text-[8px] tracking-[0.2em] opacity-50">The Archive</span>
          <div>
            <p className="font-classical text-sm leading-tight line-clamp-4">{title}</p>
            {author && <p className="text-[10px] opacity-70 mt-1 line-clamp-2">{author}</p>}
          </div>
          <span className="self-end font-classical text-base opacity-40">A</span>
        </div>
      )}
    </div>
  );
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-slate-400 shrink-0">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}