// src/app/library/_components/LibraryStats.tsx
// The headline numbers plus a few memorable facts about your collection.
// Tapping a shelf in the overview filters the books below (tap again to show all).

"use client";

import type { ReactNode } from "react";
import { focusRing } from "../../components/ui/Button";
import type { BookStatus, LibraryStatsData } from "../_lib/library";

const ORDER: BookStatus[] = ["reading", "want_to_read", "finished", "did_not_finish"];

// Shelf colours on the navy card (finished is drawn in cream so it shows up)
const BAR: Record<BookStatus, string> = {
  reading: "bg-[#8fb091]",
  want_to_read: "bg-[#b4a3cf]",
  finished: "bg-[#fdfaf3]",
  did_not_finish: "bg-[#c99484]",
};

const SHELF_NAME: Record<BookStatus, string> = {
  reading: "Reading now",
  want_to_read: "Want to read",
  finished: "Finished",
  did_not_finish: "Didn't finish",
};

// Something real-world to compare the stacked height to
function heightComparison(m: number) {
  if (m < 0.3) return "about the length of a ruler";
  if (m < 1) return "about waist-high";
  if (m < 2.1) return "about as tall as a door";
  if (m < 5.5) return "taller than a door";
  if (m < 10) return "taller than a giraffe";
  return "taller than a three-storey house";
}

function formatHeight(m: number) {
  return m < 1 ? `${Math.round(m * 100)} cm` : `${m.toFixed(1)} m`;
}

function plural(n: number, word: string, words = `${word}s`) {
  return `${n.toLocaleString()} ${n === 1 ? word : words}`;
}

// "7 years", "since last year", "this year"
function howLong(sinceYear: number) {
  const years = new Date().getFullYear() - sinceYear;
  if (years <= 0) return "this year";
  if (years === 1) return "since last year";
  return `for ${years} years`;
}

// ------------------------------------------------------------
// Fact card
// ------------------------------------------------------------

const TINTS = {
  sage: "bg-[#eef3ee] text-[#4a5c4b]",
  lilac: "bg-[#f1edf6] text-[#6c5c85]",
  gold: "bg-[#fbf3df] text-[#8a6a22]",
  clay: "bg-[#f6ebe7] text-[#8a4c3e]",
};

function Fact({
  label,
  value,
  sub,
  icon,
  tint,
  empty = false,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: ReactNode;
  tint: keyof typeof TINTS;
  empty?: boolean;
}) {
  return (
    <div className="min-w-0 flex gap-3.5 rounded-2xl bg-white/80 border border-[#0f172a]/[0.06] shadow-[0_8px_30px_rgba(15,23,42,0.04)] p-4 sm:p-5">
      <span aria-hidden="true" className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${TINTS[tint]}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p
          className={`mt-1 font-classical font-semibold leading-snug break-words line-clamp-2 ${
            empty ? "text-base text-slate-400" : "text-lg sm:text-xl text-[#0f172a]"
          }`}
        >
          {value}
        </p>
        {sub && <p className="mt-1 text-xs text-slate-500 leading-5">{sub}</p>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------
// Stats
// ------------------------------------------------------------

export default function LibraryStats({
  stats,
  activeStatus,
  onPickStatus,
}: {
  stats: LibraryStatsData | null;
  activeStatus: string;
  onPickStatus: (status: BookStatus) => void;
}) {
  if (!stats) {
    return (
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-12" aria-hidden="true">
        <div className="lg:col-span-5 h-64 rounded-[1.6rem] bg-[#0f172a]/[0.07] animate-pulse motion-reduce:animate-none" />
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-[#0f172a]/[0.05] animate-pulse motion-reduce:animate-none" />
          ))}
        </div>
      </div>
    );
  }

  const total = stats.total || 1;
  const year = new Date().getFullYear();
  const since = stats.readingSince;
  const finishedShare = stats.counts.finished ? Math.round((stats.counts.finished / total) * 100) : 0;
  const filtering = ORDER.includes(activeStatus as BookStatus);

  return (
    <div className="grid gap-3 sm:gap-4 lg:grid-cols-12">
      {/* ---------- Overview ---------- */}
      <section
        aria-label="Your library at a glance"
        className="lg:col-span-5 relative overflow-hidden rounded-[1.6rem] bg-[#0f172a] text-[#fdfaf3] shadow-[0_20px_50px_rgba(15,23,42,0.18)] p-5 sm:p-6"
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 w-44 h-44 rounded-full bg-[#7a947c]/25 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -left-10 -bottom-16 w-40 h-40 rounded-full bg-[#9a86b9]/20 blur-3xl" />

        {/* Total + how long you've been reading */}
        <div className="relative flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div>
            <p className="text-xs tracking-[0.18em] uppercase text-[#a9bfaa]">Your library</p>
            <p className="mt-1.5 flex items-baseline gap-2.5">
              <span className="font-classical text-5xl sm:text-6xl leading-none tabular-nums">{stats.total.toLocaleString()}</span>
              <span className="text-sm text-[#fdfaf3]/70">{stats.total === 1 ? "book" : "books"}</span>
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-1.5 text-xs">
            {since && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[#fdfaf3]/85"
                title={
                  since.basis === "finished"
                    ? "Based on the earliest book you've marked as finished"
                    : "Based on the first book you added. Add finishing dates to your reviews to go further back."
                }
              >
                <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2.5z" />
                  <path d="M8 7h7" />
                </svg>
                {since.basis === "finished" ? "Reading since" : "In your library since"} {since.label}
              </span>
            )}
          
            {stats.addedThisMonth > 0 && (
              <span className="text-[#fdfaf3]/60">
                <span className="font-semibold text-[#c9dbca]">+{stats.addedThisMonth}</span> added this month
              </span>
            )}
          </div>
        </div>

        {/* Shelves: share of each, tap to filter */}
        <div className="relative mt-6">
          <div
            className="flex h-3 gap-[2px] rounded-full overflow-hidden bg-white/10"
            role="img"
            aria-label={ORDER.map((s) => `${SHELF_NAME[s]}: ${stats.counts[s]}`).join(", ")}
          >
            {ORDER.map((s) =>
              stats.counts[s] ? (
                <span
                  key={s}
                  className={`${BAR[s]} transition-[width,opacity] duration-700 ${filtering && activeStatus !== s ? "opacity-35" : ""}`}
                  style={{ width: `${(stats.counts[s] / total) * 100}%` }}
                />
              ) : null
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {ORDER.map((s) => {
              const active = activeStatus === s;
              const count = stats.counts[s];
              const pct = stats.total ? Math.round((count / stats.total) * 100) : 0;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => onPickStatus(s)}
                  aria-pressed={active}
                  aria-label={`${SHELF_NAME[s]}: ${plural(count, "book")}. ${active ? "Showing only these." : "Show only these."}`}
                  className={`group flex items-center gap-2.5 min-w-0 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${focusRing} focus-visible:ring-offset-[#0f172a] ${
                    active ? "bg-white/15 ring-1 ring-white/25" : "hover:bg-white/10"
                  }`}
                >
                  <span aria-hidden="true" className={`w-2.5 h-2.5 rounded-full shrink-0 ${BAR[s]}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[#fdfaf3]/85">{SHELF_NAME[s]}</span>
                    {count > 0 && <span className="block text-[11px] text-[#fdfaf3]/45">{pct}%</span>}
                  </span>
                  <span className="font-classical text-lg font-semibold tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------- Facts ---------- */}
      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 content-start">
        <Fact
          tint="sage"
          label={`Finished in ${year}`}
          value={stats.finishedThisYear ? plural(stats.finishedThisYear, "book") : "None yet this year"}
          empty={!stats.finishedThisYear}
          sub={
            stats.counts.finished
              ? `${plural(stats.counts.finished, "book")} finished in total, ${finishedShare}% of your library`
              : "Mark a book as finished to start your count"
          }
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.2 4.2L19 7" />
            </svg>
          }
        />

        <Fact
          tint="lilac"
          label="Stacked up, your books would stand"
          value={stats.pages > 0 ? formatHeight(stats.shelfMetres) : "Not enough to measure yet"}
          empty={stats.pages <= 0}
          sub={
            stats.pages > 0
              ? `That's ${heightComparison(stats.shelfMetres)}, from ${plural(stats.pages, "page")}`
              : "Add page counts to your books to see how tall your pile is"
          }
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <rect x="4" y="15" width="16" height="4" rx="1" />
              <rect x="6" y="10" width="13" height="4" rx="1" />
              <rect x="5" y="5" width="12" height="4" rx="1" />
            </svg>
          }
        />

        <Fact
          tint="gold"
          label="Your most-collected author"
          value={stats.topAuthor && stats.topAuthor.count > 1 ? stats.topAuthor.name : "No favourite yet"}
          empty={!(stats.topAuthor && stats.topAuthor.count > 1)}
          sub={
            stats.topAuthor && stats.topAuthor.count > 1
              ? `${plural(stats.topAuthor.count, "book")} by them on your shelves`
              : "Once you have two books by the same author, they'll show here"
          }
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M16 19c0-2.2-1.8-4-4-4s-4 1.8-4 4" />
              <circle cx="12" cy="9" r="3.5" />
            </svg>
          }
        />

        <Fact
          tint="clay"
          label="Favourite place to buy"
          value={stats.topSource ? stats.topSource.name : "Not recorded yet"}
          empty={!stats.topSource}
          sub={stats.topSource ? `${plural(stats.topSource.count, "book")} bought here` : "Add where you bought your books to see your favourite shop"}
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 9l1.5-4h13L20 9" />
              <path d="M4 9h16v10H4z" />
              <path d="M10 19v-5h4v5" />
            </svg>
          }
        />
      </div>
    </div>
  );
}