"use client";

// src/app/share/wishlist/[token]/SharedWishlistView.tsx
// What a gift-giver sees. Laid out like the Reading page: section shortcuts that stay
// at the top, a stats strip, then one section per job:
//   1. Wishlist     – the safest gifts, marked "Top pick" / "Owns another edition"
//   2. Check a book – "Do they already have it?" for something found in a shop
//   3. Authors      – favourite authors (collected / read / rated) for a surprise gift
//   4. Loved        – 4★+ books, for "something like this"
//   5. Reading now  – books to skip

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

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
// Matching across editions (same rules as the wishlist page)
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

const normalizeText = (text: string | null | undefined) =>
    text ? stripAccents(text).toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim() : "";

const AUTHOR_STOPWORDS = new Set(["and", "the", "jr", "sr", "phd", "dr", "mrs", "mr"]);

/** "Score, Lucy" and "Lucy Score" both -> { "lucy", "score" } */
function authorTokens(author: string | null | undefined) {
    if (!author) return new Set<string>();
    return new Set(
        stripAccents(author)
            .toLowerCase()
            .replace(/[^a-z\s]/g, " ")
            .split(/\s+/)
            .filter((w) => w.length >= 3 && !AUTHOR_STOPWORDS.has(w))
    );
}

/** Same person if they share both names (or the only name one of them has) */
function sameAuthor(a: Set<string>, b: Set<string>) {
    if (!a.size || !b.size) return false;
    let common = 0;
    a.forEach((t) => {
        if (b.has(t)) common++;
    });
    return common > 0 && common >= Math.min(2, a.size, b.size);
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

// ============================================================
// Formatting helpers
// ============================================================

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
// Page shell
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
            html { scroll-behavior: smooth; }
            @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
          `,
                }}
            />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[min(900px,160vw)] h-[420px] bg-[#d8d0e3]/25 rounded-full blur-[120px] -z-10 pointer-events-none" />

            <header className="max-w-6xl mx-auto px-4 sm:px-8 pt-5 sm:pt-7 flex items-center justify-between gap-4">
                <Link href="/" className={`font-classical text-xl font-semibold rounded ${focusRing}`}>
                    The Archive
                </Link>
                <span className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Shared wishlist</span>
            </header>

            {result.state === "ok" ? <Wishlist data={result.data} /> : <Unavailable error={result.state === "error"} />}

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
// The page
// ============================================================

type SectionId = "wishlist" | "check" | "authors" | "loved" | "reading";

type Pick = SharedBook & {
    index: number;
    favourite: string | null; // the favourite author it's by
    owns: "exact" | "edition" | null;
};

type SortKey = "best" | "recent" | "title" | "author" | "short";

const SORTS: { value: SortKey; label: string }[] = [
    { value: "best", label: "Top picks first" },
    { value: "recent", label: "Recently added" },
    { value: "title", label: "Title A–Z" },
    { value: "author", label: "Author A–Z" },
    { value: "short", label: "Shortest first" },
];

function Wishlist({ data }: { data: SharedWishlist }) {
    const items = useMemo(() => data.items ?? [], [data.items]);
    const owned = useMemo(() => data.owned ?? [], [data.owned]);
    const authors = useMemo(() => data.authors ?? [], [data.authors]);
    const loved = data.loved ?? [];
    const readingNow = data.reading_now ?? [];
    const stats = data.stats ?? { owned: owned.length, read: 0, reading: 0 };
    const name = data.name?.trim() || null;
    const possessive = name ? `${name}'s` : "their";

    // ---------- Favourite authors: the top by collected, read and rating ----------
    const favourites = useMemo(() => {
        const pick = (list: AuthorStat[]) => list.slice(0, 6).map((a) => a.author);
        const byOwned = pick([...authors].filter((a) => a.owned >= 2).sort((a, b) => b.owned - a.owned));
        const byRead = pick([...authors].filter((a) => a.read >= 2).sort((a, b) => b.read - a.read));
        const byRating = pick(
            [...authors]
                .filter((a) => a.rated > 0 && Number(a.avg_rating) >= 4)
                .sort((a, b) => Number(b.avg_rating) - Number(a.avg_rating))
        );
        const names = Array.from(new Set([...byOwned, ...byRead, ...byRating]));
        return names.map((n) => ({ name: n, tokens: authorTokens(n) }));
    }, [authors]);

    const favouriteFor = useCallback(
        (author: string | null) => {
            const tokens = authorTokens(author);
            return favourites.find((f) => sameAuthor(tokens, f.tokens))?.name ?? null;
        },
        [favourites]
    );

    // ---------- Each wishlist book, marked to help decide ----------
    const picks = useMemo<Pick[]>(() => {
        const ownedIsbns = new Set(owned.flatMap(isbnKeys));
        const ownedTitles = new Map<string, Set<string>[]>();
        for (const b of owned) {
            const key = normalizeTitle(b.title);
            if (!key) continue;
            const list = ownedTitles.get(key) ?? [];
            list.push(authorTokens(b.author));
            ownedTitles.set(key, list);
        }

        return items.map((b, index) => {
            let owns: Pick["owns"] = null;
            if (isbnKeys(b).some((k) => ownedIsbns.has(k))) owns = "exact";
            else {
                const candidates = ownedTitles.get(normalizeTitle(b.title));
                const tokens = authorTokens(b.author);
                if (
                    candidates?.some((c) =>
                        c.size === 0 || tokens.size === 0 ? c.size === tokens.size : sameAuthor(c, tokens)
                    )
                )
                    owns = "edition";
            }
            return { ...b, index, owns, favourite: favouriteFor(b.author) };
        });
    }, [items, owned, favouriteFor]);

    const topPickCount = picks.filter((p) => p.favourite && !p.owns).length;

    // ---------- Wishlist toolbar ----------
    const [query, setQuery] = useState("");
    const [sort, setSort] = useState<SortKey>("best");
    const [view, setView] = useState<"grid" | "list">("grid");
    const [onlyTop, setOnlyTop] = useState(false);
    const [authorFilter, setAuthorFilter] = useState<string | null>(null);

    const shown = useMemo(() => {
        const term = normalizeText(query);
        const authorTok = authorFilter ? authorTokens(authorFilter) : null;
        const list = picks.filter((p) => {
            if (onlyTop && !(p.favourite && !p.owns)) return false;
            if (authorTok && !sameAuthor(authorTokens(p.author), authorTok)) return false;
            if (!term) return true;
            return (
                normalizeText(p.title).includes(term) ||
                normalizeText(p.author).includes(term) ||
                isbnKeys(p).some((k) => k.includes(term.replace(/\s/g, "")))
            );
        });

        const score = (p: Pick) => (p.owns === "exact" ? -10 : p.owns === "edition" ? -3 : 0) + (p.favourite ? 2 : 0);
        const byText = (a: string | null, b: string | null) => {
            if (!a && !b) return 0;
            if (!a) return 1; // missing values last
            if (!b) return -1;
            return a.localeCompare(b, undefined, { sensitivity: "base" });
        };

        return [...list].sort((a, b) => {
            switch (sort) {
                case "best":
                    return score(b) - score(a) || a.index - b.index;
                case "title":
                    return byText(a.title, b.title);
                case "author":
                    return byText(a.author, b.author) || byText(a.title, b.title);
                case "short":
                    return (a.pages ?? 99999) - (b.pages ?? 99999);
                default:
                    return a.index - b.index;
            }
        });
    }, [picks, query, sort, onlyTop, authorFilter]);

    // Remember grid or list for next time
    useEffect(() => {
        try {
            const saved = localStorage.getItem("archive.share.view");
            if (saved === "grid" || saved === "list") setView(saved);
        } catch {
            // storage blocked: keep the default
        }
    }, []);
    const changeView = (v: "grid" | "list") => {
        setView(v);
        try {
            localStorage.setItem("archive.share.view", v);
        } catch {
            // ignore
        }
    };

    const filtering = !!query.trim() || onlyTop || !!authorFilter;
    const clearFilters = () => {
        setQuery("");
        setOnlyTop(false);
        setAuthorFilter(null);
    };

    // ---------- Section shortcuts ----------
    const sections = useMemo(
        () =>
            [
                { id: "wishlist" as const, label: "Wishlist", count: items.length as number | null, show: true },
                { id: "check" as const, label: "Check a book", count: null, show: owned.length > 0 },
                { id: "authors" as const, label: "Favourite authors", count: null, show: authors.length > 0 },
                { id: "loved" as const, label: "Loved", count: loved.length, show: loved.length > 0 },
                { id: "reading" as const, label: "Reading now", count: readingNow.length, show: readingNow.length > 0 },
            ].filter((s) => s.show),
        [items.length, owned.length, authors.length, loved.length, readingNow.length]
    );

    const active = useActiveSection(sections.map((s) => s.id));

    const jumpTo = (id: SectionId) => {
        document.getElementById(id)?.scrollIntoView({ block: "start" });
    };

    const showAuthorOnWishlist = (author: string) => {
        setQuery("");
        setOnlyTop(false);
        setAuthorFilter(author);
        jumpTo("wishlist");
    };

    const topAuthor = [...authors].sort((a, b) => b.owned - a.owned)[0];
    const step2 = owned.length > 0;

    return (
        <>
            {/* ================= Intro ================= */}
            <section className="max-w-6xl mx-auto px-4 sm:px-8 pt-8 sm:pt-12">
                <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.22em] text-[#7a947c]">Gift ideas</p>
                <h1 className="mt-2 font-classical text-4xl sm:text-5xl md:text-6xl font-semibold leading-[1.08] break-words">
                    {name ? `${name}'s wishlist` : "A book wishlist"}
                </h1>
                <p className="mt-4 text-base sm:text-lg text-slate-600 font-light max-w-2xl leading-7">
                    Every book here is one {name ?? "they"} would love and doesn&apos;t have yet. Pick one, or use the
                    sections below to find something just as good.
                </p>

                {/* Stats strip */}
                <dl className="mt-7 grid grid-cols-2 lg:grid-cols-4 bg-white rounded-3xl border border-[#0f172a]/5 shadow-[0_10px_35px_rgba(15,23,42,0.05)] overflow-hidden">
                    <Stat icon="gift" tint="bg-[#d8d0e3]/50" label="On the wishlist" value={items.length.toLocaleString()} />
                    <Stat icon="shelf" tint="bg-[#eef3ee]" label="Already own" value={stats.owned.toLocaleString()} />
                    <Stat icon="done" tint="bg-[#0f172a]/[0.06]" label="Books read" value={stats.read.toLocaleString()} />
                    <Stat
                        icon="star"
                        tint="bg-[#f6ecd6]"
                        label="Most collected author"
                        value={topAuthor ? topAuthor.author : "—"}
                        small={!!topAuthor}
                    />
                </dl>

                {/* How to choose */}
                <h2 className="sr-only">How to choose a book</h2>
                <ol className="mt-4 grid sm:grid-cols-3 gap-3">
                    <ChoiceCard
                        step="1"
                        title="Pick from the wishlist"
                        body={
                            topPickCount
                                ? `The safest gift. ${plural(topPickCount, "top pick")} by authors ${name ?? "they"} love.`
                                : "The safest gift. They don't have any of these yet."
                        }
                        cta="See the wishlist"
                        onClick={() => jumpTo("wishlist")}
                    />
                    {step2 && (
                        <ChoiceCard
                            step="2"
                            title="Found a book in a shop?"
                            body={`Check it against ${possessive} ${plural(stats.owned, "book")} before you buy.`}
                            cta="Check a book"
                            onClick={() => jumpTo("check")}
                        />
                    )}
                    {authors.length > 0 && (
                        <ChoiceCard
                            step={step2 ? "3" : "2"}
                            title="Want to surprise them?"
                            body="Go for a book by one of their favourite authors."
                            cta="Favourite authors"
                            onClick={() => jumpTo("authors")}
                        />
                    )}
                </ol>
            </section>

            {/* ================= Section shortcuts (stay at the top) ================= */}
            <nav aria-label="Sections" className="sticky top-0 z-30 mt-8 bg-[#Fdfaf3]/90 backdrop-blur-md border-b border-[#0f172a]/5">
                <div className="no-scrollbar max-w-6xl mx-auto px-4 sm:px-8 py-3 flex gap-2 overflow-x-auto">
                    {sections.map((s) => {
                        const on = active === s.id;
                        return (
                            <button
                                key={s.id}
                                type="button"
                                onClick={() => jumpTo(s.id)}
                                aria-current={on ? "true" : undefined}
                                className={`shrink-0 h-10 pl-4 ${s.count != null ? "pr-2" : "pr-4"} rounded-full text-sm font-medium border inline-flex items-center gap-2 transition-colors ${focusRing} ${on ? "bg-[#0f172a] border-[#0f172a] text-[#Fdfaf3]" : "bg-white border-slate-200 text-slate-600 hover:border-[#7a947c]"
                                    }`}
                            >
                                {s.label}
                                {s.count != null && (
                                    <span
                                        className={`min-w-6 h-6 px-1.5 rounded-full text-xs inline-flex items-center justify-center ${on ? "bg-white/15 text-[#Fdfaf3]" : "bg-[#0f172a]/[0.06] text-slate-600"
                                            }`}
                                    >
                                        {s.count}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </nav>

            <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-8 sm:pt-10 pb-16 space-y-14 sm:space-y-20">
                {/* ================= 1. Wishlist ================= */}
                <section id="wishlist" aria-labelledby="wishlist-heading" className="scroll-mt-20">
                    <SectionHead
                        id="wishlist-heading"
                        title="On the wishlist"
                        sub={items.length ? "Every book here is new to them. Top picks are by authors they already love." : undefined}
                    />

                    {items.length === 0 ? (
                        <EmptyNote>
                            Nothing on the list right now.{" "}
                            {authors.length > 0 && (
                                <button type="button" onClick={() => jumpTo("authors")} className={`underline underline-offset-4 rounded ${focusRing}`}>
                                    See their favourite authors
                                </button>
                            )}
                        </EmptyNote>
                    ) : (
                        <>
                            {/* Toolbar */}
                            <div className="flex flex-col md:flex-row gap-2 md:items-center">
                                {/* Same look as the "Title or ISBN" box. md:flex-1 (not flex-1): in the stacked
                    phone layout flex-1 squashed the box's height */}
                                <div className="w-full md:flex-1 md:w-auto flex items-center gap-2 px-4 bg-[#Fdfaf3] border border-slate-200 rounded-2xl focus-within:border-[#7a947c] focus-within:ring-4 focus-within:ring-[#7a947c]/15 transition-all">
                                    <SearchIcon />
                                    <label htmlFor="wish-search" className="sr-only">
                                        Search the wishlist
                                    </label>
                                    <input
                                        id="wish-search"
                                        type="search"
                                        value={query}
                                        onChange={(e) => setQuery(e.target.value)}
                                        placeholder="Search by title or author"
                                        autoComplete="off"
                                        enterKeyHint="search"
                                        className="flex-1 min-w-0 h-12 bg-transparent text-base placeholder:text-slate-400 focus:outline-none"
                                    />
                                </div>
                                <div className="flex gap-2">
                                    <label htmlFor="wish-sort" className="sr-only">
                                        Sort
                                    </label>
                                    <select
                                        id="wish-sort"
                                        value={sort}
                                        onChange={(e) => setSort(e.target.value as SortKey)}
                                        className={`flex-1 md:flex-none h-12 pl-4 pr-9 bg-white border border-slate-200 rounded-2xl text-sm text-slate-700 ${focusRing}`}
                                    >
                                        {SORTS.map((s) => (
                                            <option key={s.value} value={s.value}>
                                                {s.label}
                                            </option>
                                        ))}
                                    </select>
                                    <ViewToggle view={view} onChange={changeView} />
                                </div>
                            </div>

                            {/* Quick filters */}
                            <div className="mt-3 flex flex-wrap items-center gap-2 min-h-9">
                                {topPickCount > 0 && (
                                    <FilterChip on={onlyTop} onClick={() => setOnlyTop((v) => !v)}>
                                        ★ Top picks <span className="opacity-70">{topPickCount}</span>
                                    </FilterChip>
                                )}
                                {authorFilter && (
                                    <FilterChip on onClick={() => setAuthorFilter(null)} label={`Remove the ${authorFilter} filter`}>
                                        By {authorFilter} <span aria-hidden="true">×</span>
                                    </FilterChip>
                                )}
                                <p className="text-sm text-slate-500 ml-auto" aria-live="polite">
                                    {filtering ? `${shown.length} of ${items.length}` : plural(items.length, "book")}
                                </p>
                            </div>

                            {shown.length === 0 ? (
                                <EmptyNote>
                                    No wishlist books match.{" "}
                                    <button type="button" onClick={clearFilters} className={`underline underline-offset-4 rounded ${focusRing}`}>
                                        Show all
                                    </button>
                                </EmptyNote>
                            ) : view === "grid" ? (
                                <ul className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-4 sm:gap-x-5 gap-y-9">
                                    {shown.map((p) => (
                                        <GridCard key={p.index} pick={p} />
                                    ))}
                                </ul>
                            ) : (
                                <ul className="mt-6 bg-white rounded-3xl border border-[#0f172a]/5 divide-y divide-[#0f172a]/5 overflow-hidden">
                                    {shown.map((p) => (
                                        <ListRow key={p.index} pick={p} />
                                    ))}
                                </ul>
                            )}

                            <Legend />
                        </>
                    )}
                </section>

                {/* ================= 2. Check a book ================= */}
                {owned.length > 0 && (
                    <section id="check" aria-labelledby="check-heading" className="scroll-mt-20">
                        <Checker owned={owned} wishlist={items} possessive={possessive} total={stats.owned} />
                    </section>
                )}

                {/* ================= 3. Favourite authors ================= */}
                {authors.length > 0 && (
                    <section id="authors" aria-labelledby="authors-heading" className="scroll-mt-20">
                        <Authors authors={authors} name={name} picks={picks} onShowWishlist={showAuthorOnWishlist} />
                    </section>
                )}

                {/* ================= 4. Loved ================= */}
                {loved.length > 0 && (
                    <section id="loved" aria-labelledby="loved-heading" className="scroll-mt-20">
                        <SectionHead
                            id="loved-heading"
                            title={`Books ${name ?? "they"} loved`}
                            sub="Rated 4 stars or more. Ask a bookseller for something similar. They already own these, so don't buy them."
                        />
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

                {/* ================= 5. Reading now ================= */}
                {readingNow.length > 0 && (
                    <section id="reading" aria-labelledby="reading-heading" className="scroll-mt-20">
                        <SectionHead id="reading-heading" title="Reading right now" sub="Skip these: they already have them." />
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

            <BackToTop />
        </>
    );
}

// ============================================================
// Which section is on screen (highlights its shortcut)
// ============================================================

function useActiveSection(ids: SectionId[]) {
    const [active, setActive] = useState<SectionId | null>(null);
    const key = ids.join(",");

    useEffect(() => {
        const els = key
            .split(",")
            .map((id) => document.getElementById(id))
            .filter((el): el is HTMLElement => !!el);
        if (!els.length || typeof IntersectionObserver === "undefined") return;

        const visible = new Map<string, boolean>();
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((e) => visible.set(e.target.id, e.isIntersecting));
                const first = els.find((el) => visible.get(el.id));
                setActive(first ? (first.id as SectionId) : null);
            },
            { rootMargin: "-80px 0px -55% 0px" }
        );
        els.forEach((el) => observer.observe(el));
        return () => observer.disconnect();
    }, [key]);

    return active;
}

// ============================================================
// Wishlist cards
// ============================================================

function Badges({ pick }: { pick: Pick }) {
    if (!pick.favourite && !pick.owns) return null;
    return (
        <div className="flex flex-wrap gap-1.5 mb-2">
            {pick.favourite && !pick.owns && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#f6ecd6] text-[#7a5a17]">★ Top pick</span>
            )}
            {pick.owns === "edition" && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#fbefed] text-[#8a3b30]">Owns another edition</span>
            )}
            {pick.owns === "exact" && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#fbefed] text-[#8a3b30]">Already owned</span>
            )}
        </div>
    );
}

function useCopy() {
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!copied) return;
        const t = window.setTimeout(() => setCopied(false), 2000);
        return () => window.clearTimeout(t);
    }, [copied]);
    const copy = async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
        } catch {
            // Clipboard blocked: the ISBN is still shown
        }
    };
    return { copied, copy };
}

const detailsOf = (p: SharedBook) =>
    [p.binding, p.pages ? `${p.pages} pages` : null, yearOf(p.published)].filter(Boolean).join(" · ");

function Actions({ pick, compact = false }: { pick: Pick; compact?: boolean }) {
    const isbn = pick.isbn_13 || pick.isbn_10;
    const { copied, copy } = useCopy();
    const size = compact ? "h-9 px-3.5 text-xs" : "flex-1 min-w-[96px] h-10 px-3 text-xs sm:text-sm";
    return (
        <div className={`flex gap-2 ${compact ? "" : "flex-wrap"}`}>
            {isbn && (
                <button
                    type="button"
                    onClick={() => copy(isbn)}
                    className={`${size} rounded-full bg-[#0f172a] text-[#Fdfaf3] font-medium hover:bg-[#7a947c] transition-colors whitespace-nowrap ${focusRing}`}
                    aria-label={`Copy the ISBN of ${pick.title}`}
                >
                    {copied ? "Copied ✓" : "Copy ISBN"}
                </button>
            )}
            <a
                href={findOnline(pick)}
                target="_blank"
                rel="noopener noreferrer"
                className={`${size} rounded-full border border-[#7a947c] text-[#4a5c4b] font-medium hover:bg-[#7a947c] hover:text-white transition-colors inline-flex items-center justify-center whitespace-nowrap ${focusRing}`}
                aria-label={`Find ${pick.title} online`}
            >
                Find it
            </a>
        </div>
    );
}

function GridCard({ pick }: { pick: Pick }) {
    const isbn = pick.isbn_13 || pick.isbn_10;
    const d = detailsOf(pick);
    return (
        <li className={`flex flex-col min-w-0 ${pick.owns ? "opacity-75" : ""}`}>
            <div className="relative">
                <Cover src={pick.cover_url} title={pick.title} author={pick.author} className="shadow-md" />
                {pick.favourite && !pick.owns && (
                    <span
                        className="absolute top-2 left-2 w-7 h-7 rounded-full bg-[#f6ecd6] text-[#7a5a17] text-sm flex items-center justify-center shadow"
                        aria-hidden="true"
                    >
                        ★
                    </span>
                )}
            </div>
            <div className="mt-3 flex-1 min-w-0">
                <Badges pick={pick} />
                <h3 className="font-classical font-semibold text-[15px] sm:text-[17px] leading-snug line-clamp-3 break-words">{pick.title}</h3>
                {pick.author && <p className="text-sm text-slate-500 mt-1 line-clamp-1">{pick.author}</p>}
                {d && <p className="text-xs text-slate-400 mt-1 line-clamp-1">{d}</p>}
                {isbn && <p className="text-[11px] text-slate-400 mt-1 tabular-nums break-all">ISBN {isbn}</p>}
            </div>
            <div className="mt-3">
                <Actions pick={pick} />
            </div>
        </li>
    );
}

function ListRow({ pick }: { pick: Pick }) {
    const isbn = pick.isbn_13 || pick.isbn_10;
    const d = detailsOf(pick);
    return (
        <li className={`p-3 sm:p-4 flex gap-3 sm:gap-4 ${pick.owns ? "opacity-75" : ""}`}>
            <Cover src={pick.cover_url} title={pick.title} author={pick.author} small className="w-14 sm:w-16 shrink-0 shadow-sm" />
            <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                    <Badges pick={pick} />
                    <h3 className="font-classical font-semibold leading-snug line-clamp-2 break-words">{pick.title}</h3>
                    <p className="text-sm text-slate-500 line-clamp-1">{[pick.author, d].filter(Boolean).join(" · ")}</p>
                    {isbn && <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">ISBN {isbn}</p>}
                </div>
                <Actions pick={pick} compact />
            </div>
        </li>
    );
}

function Legend() {
    return (
        <p className="mt-8 text-xs text-slate-500 flex flex-wrap gap-x-5 gap-y-2">
            <span>
                <span className="px-2 py-0.5 rounded-full bg-[#f6ecd6] text-[#7a5a17] font-medium">★ Top pick</span> by an author they love
            </span>
            <span>
                <span className="px-2 py-0.5 rounded-full bg-[#fbefed] text-[#8a3b30] font-medium">Owns another edition</span> they may not need it
            </span>
        </p>
    );
}

// ============================================================
// "Do they already have it?"
// ============================================================

type Verdict = { kind: "owned"; matches: OwnedBook[] } | { kind: "wishlist"; matches: SharedBook[] } | { kind: "new" };

function Checker({
    owned,
    wishlist,
    possessive,
    total,
}: {
    owned: OwnedBook[];
    wishlist: SharedBook[];
    possessive: string;
    total: number;
}) {
    const [query, setQuery] = useState("");
    const inputRef = useRef<HTMLInputElement>(null);

    const verdict = useMemo<Verdict | null>(() => {
        const raw = query.trim();
        if (raw.length < 3) return null;

        // An ISBN: the exact edition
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

        // A title: any edition, ignoring subtitles and series names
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
        <div className="bg-white rounded-3xl border border-[#0f172a]/5 shadow-[0_15px_45px_rgba(15,23,42,0.06)] p-5 sm:p-8 grid lg:grid-cols-[1fr_1.1fr] gap-6 lg:gap-10">
            <div>
                <h2 id="check-heading" className="font-classical text-2xl sm:text-3xl font-semibold">
                    Do they already have it?
                </h2>
                <p className="text-sm text-slate-500 mt-2 leading-6">
                    Found something in a shop? Check it against {possessive} library of {plural(total, "book")}.
                </p>
                <ol className="mt-4 space-y-2 text-sm text-slate-600">
                    <li className="flex gap-2">
                        <StepDot>1</StepDot> Type the title, or the 13-digit number under the barcode.
                    </li>
                    <li className="flex gap-2">
                        <StepDot>2</StepDot> Green means go. Red means they already have it.
                    </li>
                </ol>
            </div>

            <div>
                <label htmlFor="check-input" className="sr-only">
                    Title or ISBN
                </label>
                <div className="flex items-center gap-2 px-4 bg-[#Fdfaf3] border border-slate-200 rounded-2xl focus-within:border-[#7a947c] focus-within:ring-4 focus-within:ring-[#7a947c]/15 transition-all">
                    <SearchIcon />
                    <input
                        ref={inputRef}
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

                <div aria-live="polite" className="mt-4">
                    {!verdict && (
                        <p className="rounded-2xl border border-dashed border-[#0f172a]/12 p-4 text-sm text-slate-400">
                            The answer shows here as you type.
                        </p>
                    )}

                    {verdict?.kind === "owned" && (
                        <VerdictBox
                            tone="stop"
                            title={verdict.matches.length === 1 ? "They already have this" : "They have books like this"}
                            note="Best to pick something else."
                        >
                            {verdict.matches.map((b, i) => (
                                <li key={`${b.title}-${i}`}>
                                    <span className="font-medium">{b.title}</span>
                                    {b.author && <span className="text-slate-500">, {b.author}</span>}
                                </li>
                            ))}
                        </VerdictBox>
                    )}

                    {verdict?.kind === "wishlist" && (
                        <VerdictBox tone="go" title="It's on their wishlist" note="Great pick. They don't have it yet.">
                            {verdict.matches.map((b, i) => (
                                <li key={`${b.title}-${i}`}>
                                    <span className="font-medium">{b.title}</span>
                                    {b.author && <span className="text-slate-500">, {b.author}</span>}
                                </li>
                            ))}
                        </VerdictBox>
                    )}

                    {verdict?.kind === "new" && (
                        <VerdictBox tone="go" title="Not in their library" note="No match by title or ISBN, so it should be new to them." />
                    )}

                    {verdict && (
                        <button
                            type="button"
                            onClick={() => {
                                setQuery("");
                                inputRef.current?.focus();
                            }}
                            className={`mt-3 text-sm text-slate-500 underline underline-offset-4 hover:text-[#0f172a] rounded ${focusRing}`}
                        >
                            Check another book
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

function VerdictBox({ tone, title, note, children }: { tone: "go" | "stop"; title: string; note: string; children?: ReactNode }) {
    const go = tone === "go";
    return (
        <div className={`rounded-2xl border p-4 sm:p-5 ${go ? "border-[#7a947c]/30 bg-[#eef3ee]" : "border-[#e0a79d]/60 bg-[#fbefed]"}`}>
            <div className="flex items-start gap-3">
                <span
                    aria-hidden="true"
                    className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-white text-sm ${go ? "bg-[#7a947c]" : "bg-[#c0675b]"}`}
                >
                    {go ? "✓" : "!"}
                </span>
                <div className="min-w-0">
                    <p className={`font-classical text-xl font-semibold ${go ? "text-[#3f5541]" : "text-[#8a3b30]"}`}>{title}</p>
                    <p className={`text-sm mt-0.5 ${go ? "text-[#4a5c4b]" : "text-[#8a3b30]/80"}`}>{note}</p>
                    {children && <ul className="mt-3 space-y-1.5 text-sm text-slate-700">{children}</ul>}
                </div>
            </div>
        </div>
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

function Authors({
    authors,
    name,
    picks,
    onShowWishlist,
}: {
    authors: AuthorStat[];
    name: string | null;
    picks: Pick[];
    onShowWishlist: (author: string) => void;
}) {
    const [sort, setSort] = useState<AuthorSort>("owned");

    const hasRead = authors.some((a) => a.read > 0);
    const hasRatings = authors.some((a) => a.rated > 0);
    const tabs = AUTHOR_TABS.filter((t) => (t.value === "read" ? hasRead : t.value === "rating" ? hasRatings : true));

    const list = useMemo(() => {
        const copy = [...authors];
        if (sort === "read") return copy.filter((a) => a.read > 0).sort((a, b) => b.read - a.read || b.owned - a.owned).slice(0, 8);
        if (sort === "rating")
            return copy
                .filter((a) => a.rated > 0 && a.avg_rating != null)
                .sort((a, b) => Number(b.avg_rating) - Number(a.avg_rating) || b.rated - a.rated)
                .slice(0, 8);
        return copy.sort((a, b) => b.owned - a.owned || b.read - a.read).slice(0, 8);
    }, [authors, sort]);

    const valueOf = (a: AuthorStat) => (sort === "read" ? a.read : sort === "rating" ? Number(a.avg_rating ?? 0) : a.owned);
    const max = Math.max(1, ...list.map(valueOf));

    const onWishlist = (author: string) => {
        const tokens = authorTokens(author);
        return picks.filter((p) => !p.owns && sameAuthor(authorTokens(p.author), tokens)).length;
    };

    return (
        <>
            <SectionHead
                id="authors-heading"
                title={name ? `Authors ${name} loves` : "Authors they love"}
                sub="A book by one of these authors makes a safe surprise. Check it above before you buy."
            />

            <div role="tablist" aria-label="Rank authors by" className="no-scrollbar flex gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                {tabs.map((t) => (
                    <button
                        key={t.value}
                        type="button"
                        role="tab"
                        aria-selected={sort === t.value}
                        onClick={() => setSort(t.value)}
                        className={`shrink-0 h-10 px-4 rounded-full text-sm font-medium border transition-colors ${focusRing} ${sort === t.value ? "bg-[#0f172a] border-[#0f172a] text-[#Fdfaf3]" : "bg-white border-slate-200 text-slate-600 hover:border-[#7a947c]"
                            }`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            <ol className="mt-5 grid md:grid-cols-2 gap-3">
                {list.map((a, i) => {
                    const width = Math.max(6, Math.round((valueOf(a) / max) * 100));
                    const wished = onWishlist(a.author);
                    return (
                        <li key={a.author} className="bg-white rounded-2xl border border-[#0f172a]/5 p-4 flex items-start gap-3 sm:gap-4">
                            <span
                                className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center font-classical font-semibold text-sm ${i === 0 ? "bg-[#f6ecd6] text-[#7a5a17]" : "bg-[#d8d0e3]/50"
                                    }`}
                            >
                                {i + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                                <p className="font-classical font-semibold text-lg leading-snug break-words">{a.author}</p>
                                <div className="mt-2 h-1.5 rounded-full bg-[#0f172a]/5 overflow-hidden" aria-hidden="true">
                                    <div className="h-full rounded-full bg-[#7a947c]" style={{ width: `${width}%` }} />
                                </div>
                                <p className="mt-2 text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
                                    <span>{plural(a.owned, "book")} owned</span>
                                    {a.read > 0 && <span>{a.read} read</span>}
                                    {a.rated > 0 && a.avg_rating != null && <span className="text-[#a67c2a]">★ {formatRating(a.avg_rating)} average</span>}
                                </p>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {wished > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => onShowWishlist(a.author)}
                                            className={`h-9 px-3.5 rounded-full bg-[#0f172a] text-[#Fdfaf3] text-xs font-medium hover:bg-[#7a947c] transition-colors ${focusRing}`}
                                        >
                                            {plural(wished, "book")} on the wishlist
                                        </button>
                                    )}
                                    <a
                                        href={moreByAuthor(a.author)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={`h-9 px-3.5 rounded-full border border-[#7a947c] text-[#4a5c4b] text-xs font-medium hover:bg-[#7a947c] hover:text-white transition-colors inline-flex items-center ${focusRing}`}
                                    >
                                        Browse their books
                                    </a>
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ol>
        </>
    );
}

// ============================================================
// Small pieces
// ============================================================

function SectionHead({ id, title, sub }: { id: string; title: string; sub?: string }) {
    return (
        <div className="mb-5">
            <h2 id={id} className="font-classical text-2xl sm:text-3xl font-semibold">
                {title}
            </h2>
            {sub && <p className="text-sm text-slate-500 mt-1.5 max-w-2xl leading-6">{sub}</p>}
        </div>
    );
}

function EmptyNote({ children }: { children: ReactNode }) {
    return (
        <p className="mt-6 bg-white/70 border border-dashed border-[#0f172a]/12 rounded-3xl p-8 text-center text-sm text-slate-500">
            {children}
        </p>
    );
}

function StepDot({ children }: { children: ReactNode }) {
    return (
        <span className="w-5 h-5 shrink-0 mt-px rounded-full bg-[#0f172a] text-[#Fdfaf3] text-[11px] flex items-center justify-center">
            {children}
        </span>
    );
}

function ChoiceCard({ step, title, body, cta, onClick }: { step: string; title: string; body: string; cta: string; onClick: () => void }) {
    return (
        <li>
            <button
                type="button"
                onClick={onClick}
                className={`group w-full h-full text-left bg-white/80 hover:bg-white rounded-2xl border border-[#0f172a]/5 hover:border-[#7a947c]/40 p-4 sm:p-5 flex sm:flex-col gap-3 transition-colors ${focusRing}`}
            >
                <span className="w-8 h-8 shrink-0 rounded-full bg-[#eef3ee] text-[#4a5c4b] font-classical font-semibold flex items-center justify-center">
                    {step}
                </span>
                <span className="flex-1 min-w-0">
                    <span className="block font-classical text-lg font-semibold leading-snug">{title}</span>
                    <span className="block text-sm text-slate-500 mt-1 leading-6">{body}</span>
                    <span className="inline-flex items-center gap-1 mt-2 text-sm font-medium text-[#4a5c4b]">
                        {cta}
                        <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
                            →
                        </span>
                    </span>
                </span>
            </button>
        </li>
    );
}

const STAT_ICONS: Record<string, string[]> = {
    gift: ["M3 8h18v4H3z", "M12 8v13M5 12v9h14v-9", "M12 8c-1.5-3-5-3.5-5-1.5S10 8 12 8zM12 8c1.5-3 5-3.5 5-1.5S14 8 12 8z"],
    shelf: ["M5 4h3v16H5zM10 4h3v16h-3z", "m15 5 3-.8 3.4 15.2-3 .8z"],
    done: ["M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3Z", "m9 12 2.2 2.2L15.5 10"],
    star: ["m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z"],
};

function Stat({ icon, tint, label, value, small = false }: { icon: string; tint: string; label: string; value: string; small?: boolean }) {
    return (
        <div className="p-3.5 sm:p-5 flex items-center gap-2.5 sm:gap-3 min-w-0 border-[#0f172a]/5 odd:border-r [&:nth-child(-n+2)]:border-b lg:border-r lg:last:border-r-0 lg:[&:nth-child(-n+2)]:border-b-0">
            <span className={`w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-full flex items-center justify-center ${tint}`} aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0f172a" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    {STAT_ICONS[icon].map((d) => (
                        <path key={d} d={d} />
                    ))}
                </svg>
            </span>
            <div className="min-w-0">
                <dt className="text-[10px] sm:text-[11px] uppercase tracking-[0.08em] sm:tracking-[0.12em] leading-tight text-slate-400">{label}</dt>
                <dd className={`font-classical font-semibold leading-tight truncate ${small ? "text-base sm:text-lg" : "text-2xl"}`}>{value}</dd>
            </div>
        </div>
    );
}

function FilterChip({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label?: string }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={on}
            aria-label={label}
            className={`h-9 px-3.5 rounded-full text-sm font-medium border inline-flex items-center gap-1.5 transition-colors ${focusRing} ${on ? "bg-[#0f172a] border-[#0f172a] text-[#Fdfaf3]" : "bg-white border-slate-200 text-slate-600 hover:border-[#7a947c]"
                }`}
        >
            {children}
        </button>
    );
}

function ViewToggle({ view, onChange }: { view: "grid" | "list"; onChange: (v: "grid" | "list") => void }) {
    return (
        <div role="radiogroup" aria-label="Layout" className="h-12 p-1 bg-white border border-slate-200 rounded-2xl flex shrink-0">
            {(["grid", "list"] as const).map((v) => {
                const on = view === v;
                return (
                    <button
                        key={v}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={v === "grid" ? "Grid" : "List"}
                        onClick={() => onChange(v)}
                        className={`w-10 rounded-xl flex items-center justify-center transition-colors ${focusRing} ${on ? "bg-[#0f172a] text-[#Fdfaf3]" : "text-slate-400 hover:text-[#0f172a]"
                            }`}
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                            {v === "grid" ? (
                                <>
                                    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
                                    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
                                    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
                                    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
                                </>
                            ) : (
                                <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
                            )}
                        </svg>
                    </button>
                );
            })}
        </div>
    );
}

function BackToTop() {
    const [show, setShow] = useState(false);
    useEffect(() => {
        const onScroll = () => setShow(window.scrollY > 900);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);
    return (
        <button
            type="button"
            onClick={() => window.scrollTo({ top: 0 })}
            aria-label="Back to top"
            tabIndex={show ? 0 : -1}
            className={`fixed bottom-5 right-5 z-40 w-12 h-12 rounded-full bg-[#0f172a] text-[#Fdfaf3] shadow-[0_10px_30px_rgba(15,23,42,0.25)] flex items-center justify-center transition-all ${focusRing} ${show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3 pointer-events-none"
                }`}
        >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m6 14 6-6 6 6" />
            </svg>
        </button>
    );
}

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