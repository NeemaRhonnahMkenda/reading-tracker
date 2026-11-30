// src/app/reading/_components/FinishedByYear.tsx
// One card for everything you've finished: a timeline of books per year
// (only years with books in them) and how many of those you've reviewed.
// Tap a year to filter the Finished shelf; tap it again to clear.

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { focusRing } from "../../components/ui/Button";
import type { ShelfBook, YearCount } from "../../../lib/shelf";
import ShelfCover from "./ShelfCover";

export type YearFilter = number | "unknown" | null;

export interface ReviewSummary {
  finished: number;
  reviewed: number;
  written: number;
  unreviewed: ShelfBook[];
}

const books = (n: number) => `${n} ${n === 1 ? "book" : "books"}`;
const suffix = "block min-[480px]:inline min-[480px]:ml-1.5 font-sans text-[11px] min-[480px]:text-xs text-slate-500";

// ============================================================
// Reviews ring
// ============================================================

function Ring({ value, size = 112 }: { value: number; size?: number }) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(15,23,42,0.07)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#7a947c"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value / 100)}
        className="transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none"
      />
    </svg>
  );
}

function Reviews({ finished, reviewed, written, unreviewed }: ReviewSummary) {
  const pct = finished ? Math.round((reviewed / finished) * 100) : 0;
  const waiting = Math.max(0, finished - reviewed);

  return (
    <div className="h-full flex flex-col">
      <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#7a947c]">Reviews</p>
      <p className="mt-1 text-sm text-slate-600">How many of those you&apos;ve shared your thoughts on.</p>

      <div className="mt-4 flex items-center gap-5">
        <div className="relative shrink-0">
          <Ring value={pct} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-classical text-3xl text-[#0f172a] leading-none">{pct}%</span>
            <span className="text-[11px] text-slate-400 mt-1">reviewed</span>
          </div>
        </div>

        <dl className="flex-1 min-w-0 space-y-2.5 text-sm">
          {[
            { label: "Finished", value: finished, dot: "bg-[#0f172a]/15" },
            { label: "Reviewed", value: reviewed, dot: "bg-[#7a947c]" },
            { label: "With written thoughts", value: written, dot: "bg-[#c69a3d]" },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-slate-600 min-w-0">
                <span aria-hidden="true" className={`shrink-0 w-2.5 h-2.5 rounded-full ${row.dot}`} />
                <span className="truncate">{row.label}</span>
              </dt>
              <dd className="font-semibold text-[#0f172a] tabular-nums">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Pinned to the bottom so both halves of the card end together */}
      <div className="mt-auto pt-5">
        {waiting > 0 ? (
          <div className="rounded-2xl bg-[#f7f5fa] border border-[#9a86b9]/15 p-3.5">
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-[#6c5c85]">{waiting}</span> {waiting === 1 ? "book is" : "books are"} waiting for
              your review
            </p>
            <ul className="mt-3 flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none]">
              {unreviewed.slice(0, 7).map((book) => (
                <li key={book.id} className="shrink-0">
                  <Link
                    href={`/library/${book.id}`}
                    prefetch={false}
                    title={`Review ${book.title}`}
                    className={`block w-11 sm:w-12 aspect-[2/3] rounded-md overflow-hidden ring-1 ring-[#0f172a]/10 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all ${focusRing}`}
                  >
                    <ShelfCover src={book.cover} title={book.title} compact />
                    <span className="sr-only">Review {book.title}</span>
                  </Link>
                </li>
              ))}
              {waiting > 7 && (
                <li className="shrink-0 w-11 sm:w-12 aspect-[2/3] rounded-md bg-white border border-dashed border-[#9a86b9]/35 flex items-center justify-center text-xs font-semibold text-[#6c5c85]">
                  +{waiting - 7}
                </li>
              )}
            </ul>
          </div>
        ) : (
          <p className="rounded-2xl bg-[#eef3ee] px-4 py-3 text-sm text-[#4a5c4b]">
            <span aria-hidden="true">✓ </span>Every finished book has a review. Lovely.
          </p>
        )}
      </div>
    </div>
  );
}

// ============================================================
// Card
// ============================================================

export default function FinishedByYear({
  data,
  selected,
  onSelect,
  currentYear,
  reviews,
}: {
  data: YearCount[];
  selected: YearFilter;
  onSelect: (year: YearFilter) => void;
  currentYear: number;
  reviews: ReviewSummary;
}) {
  // Only years with books in them, oldest first; undated books go last
  const dated = data
    .filter((d): d is { year: number; count: number } => d.year !== null && d.count > 0)
    .sort((a, b) => a.year - b.year);
  const undated = data.find((d) => d.year === null)?.count ?? 0;
  const columns = [
    ...dated.map((d) => ({ key: d.year as YearFilter, label: String(d.year), count: d.count })),
    ...(undated ? [{ key: "unknown" as YearFilter, label: "No date", count: undated }] : []),
  ];

  const max = Math.max(1, ...columns.map((c) => c.count));
  const best = dated.length ? dated.reduce((a, b) => (b.count > a.count ? b : a)) : null;
  const thisYear = dated.find((d) => d.year === currentYear)?.count ?? 0;
  const totalDated = dated.reduce((n, d) => n + d.count, 0);
  const perYear = dated.length ? totalDated / dated.length : 0; // across the years you have books for

  // Start scrolled to the newest years on narrow screens
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [columns.length]);

  // Grow the columns in after the first paint
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const selectedLabel = selected === null ? null : selected === "unknown" ? "books with no finish date" : `books finished in ${selected}`;
  const nothingFinished = reviews.finished === 0 && columns.length === 0;

  return (
    <section
      aria-labelledby="finished-by-year-title"
      className="h-full flex flex-col rounded-[1.6rem] bg-white/75 backdrop-blur border border-[#0f172a]/[0.06] shadow-[0_15px_45px_rgba(15,23,42,0.05)] p-5 sm:p-6 lg:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#7a947c]">Year by year</p>
          <h3 id="finished-by-year-title" className="mt-1 font-classical text-2xl font-semibold text-[#0f172a]">
            Books finished
          </h3>
        </div>
        {reviews.finished > 0 && <p className="text-xs text-slate-400">{books(reviews.finished)} in total</p>}
      </div>

      {nothingFinished ? (
        <div className="mt-5 flex-1 min-h-[12rem] flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-[#0f172a]/12 bg-[#fdfaf3]/60 px-5 py-6">
          <div className="flex items-end gap-1.5 h-10" aria-hidden="true">
            {[40, 70, 55, 100].map((h) => (
              <span key={h} className="w-3 rounded-t bg-[#7a947c]/25" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="mt-3 font-classical text-lg text-[#0f172a]">Your timeline starts here</p>
          <p className="mt-1 max-w-sm text-sm text-slate-500 font-light leading-6">
            When you finish a book, add the month you finished it in its review. It&apos;ll appear on this timeline, and you&apos;ll see
            how many you&apos;ve reviewed.
          </p>
        </div>
      ) : (
        <div className="mt-5 flex-1 grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-0">
          {/* ================= Left: timeline ================= */}
          <div className="min-w-0 flex flex-col lg:pr-7">
            <dl className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-xl bg-[#eef3ee] px-3 py-2.5">
                <dt className="text-[11px] text-[#4a5c4b]/80">This year</dt>
                <dd className="mt-0.5 font-classical text-xl leading-tight text-[#0f172a] tabular-nums">
                  {thisYear}
                  <span className={suffix}>so far</span>
                </dd>
              </div>
              <div className="rounded-xl bg-[#fbf3df] px-3 py-2.5">
                <dt className="text-[11px] text-[#8a6a22]/80">Best year</dt>
                <dd className="mt-0.5 font-classical text-xl leading-tight text-[#0f172a] tabular-nums">
                  {best ? best.year : "—"}
                  {best && <span className={suffix}>{books(best.count)}</span>}
                </dd>
              </div>
              <div className="rounded-xl bg-[#f7f5fa] px-3 py-2.5">
                <dt className="text-[11px] text-[#6c5c85]/80">Per year</dt>
                <dd className="mt-0.5 font-classical text-xl leading-tight text-[#0f172a] tabular-nums">
                  {perYear ? (perYear >= 10 ? Math.round(perYear) : Math.round(perYear * 10) / 10) : "—"}
                  {perYear > 0 && <span className={suffix}>books</span>}
                </dd>
              </div>
            </dl>

            {columns.length === 0 ? (
              <p className="mt-5 flex-1 min-h-[8rem] flex items-center justify-center text-center rounded-2xl border border-dashed border-[#0f172a]/12 px-5 text-sm text-slate-500 font-light">
                Add the month you finished each book in its review to build your timeline.
              </p>
            ) : (
              <div ref={scroller} className="mt-5 flex-1 min-h-[12rem] overflow-x-auto [scrollbar-width:thin] -mx-1 px-1">
                <ul className="h-full min-w-full w-max flex items-stretch gap-1.5 sm:gap-2" aria-label="Books finished each year">
                  {columns.map((col) => {
                    const active = selected === col.key;
                    const dimmed = selected !== null && !active;
                    const isNow = col.key === currentYear;
                    const isUnknown = col.key === "unknown";
                    const isBest = best != null && col.key === best.year && !isNow;
                    const height = Math.max(6, (col.count / max) * 100);

                    return (
                      <li key={String(col.key)} className="flex-1 min-w-[2.6rem] flex">
                        <button
                          type="button"
                          aria-pressed={active}
                          onClick={() => onSelect(active ? null : col.key)}
                          aria-label={`${col.label}: ${books(col.count)}${active ? ", showing on your shelf" : ""}`}
                          className={`group w-full flex flex-col items-center rounded-xl pt-1 pb-1.5 transition-colors ${focusRing} ${
                            active ? "bg-[#eef3ee]" : "hover:bg-[#0f172a]/[0.03]"
                          }`}
                        >
                          <span className="relative flex-1 w-full flex flex-col justify-end items-center px-1.5 sm:px-2">
                            <span className={`text-xs font-semibold tabular-nums mb-1 ${dimmed ? "text-slate-400" : "text-[#0f172a]"}`}>{col.count}</span>
                            <span
                              className={`w-full max-w-[3.25rem] rounded-t-lg rounded-b-[3px] transition-[height,background-color] duration-700 ease-out motion-reduce:transition-none ${
                                isUnknown
                                  ? "bg-[repeating-linear-gradient(45deg,#d8d0e3,#d8d0e3_6px,#e7e1ee_6px,#e7e1ee_12px)]"
                                  : active
                                    ? "bg-[#4a5c4b]"
                                    : dimmed
                                      ? "bg-[#7a947c]/25"
                                      : isNow
                                        ? "bg-[#7a947c]"
                                        : isBest
                                          ? "bg-[#c69a3d]/80"
                                          : "bg-[#7a947c]/45 group-hover:bg-[#7a947c]/70"
                              }`}
                              style={{ height: ready ? `${height}%` : "0%" }}
                            />
                          </span>
                          <span
                            className={`mt-2 text-[11px] tabular-nums whitespace-nowrap ${
                              isUnknown ? "italic text-slate-400" : isNow || active ? "font-semibold text-[#0f172a]" : "text-slate-500"
                            }`}
                          >
                            {isUnknown ? "No date" : columns.length > 8 ? `’${col.label.slice(2)}` : col.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* Legend / current filter */}
            {columns.length > 0 && (
              <div className="mt-4 pt-3 border-t border-[#0f172a]/[0.06] min-h-[2.25rem] flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                {selectedLabel ? (
                  <>
                    <p className="text-xs text-[#4a5c4b]">
                      Showing <span className="font-semibold">{selectedLabel}</span> on your Finished shelf.
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelect(null)}
                      className={`text-xs font-medium text-slate-500 underline underline-offset-4 decoration-slate-300 hover:text-[#0f172a] rounded ${focusRing}`}
                    >
                      Show all years
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-slate-400">Tap a year to see those books on your Finished shelf.</p>
                    <span className="flex items-center gap-3 text-[11px] text-slate-400" aria-hidden="true">
                      {thisYear > 0 && (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#7a947c]" />
                          {currentYear}
                        </span>
                      )}
                      {best && best.year !== currentYear && (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#c69a3d]/80" />
                          Best year
                        </span>
                      )}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* ================= Right: reviews ================= */}
          <div className="min-w-0 pt-6 border-t border-[#0f172a]/[0.06] lg:pt-0 lg:border-t-0 lg:border-l lg:pl-7">
            <Reviews {...reviews} />
          </div>
        </div>
      )}
    </section>
  );
}