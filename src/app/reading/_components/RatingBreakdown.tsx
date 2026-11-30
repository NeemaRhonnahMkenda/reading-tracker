// src/app/reading/_components/RatingBreakdown.tsx
// Your average rating as a headline score, how your ratings spread across
// 1 to 5 stars, and what that says about you as a reader.
// Quarter ratings count under their whole star (4.25, 4.5 and 4.75 all sit
// in the 4★ row).

"use client";

import { useEffect, useState } from "react";
import Stars from "./Stars";

const LABELS = ["It wasn't for me", "It was okay", "I liked it", "I really liked it", "A new favourite"];

function formatAvg(avg: number) {
  return String(Number(avg.toFixed(2)));
}

/** A friendly read on the average, so the number means something */
function raterType(avg: number) {
  if (avg >= 4.25) return { title: "Generous reader", line: "You love most of what you pick up." };
  if (avg >= 3.6) return { title: "Warm but fair", line: "Most books win you over, a few don't." };
  if (avg >= 2.75) return { title: "Tough crowd", line: "A book has to earn its stars with you." };
  return { title: "Hard to impress", line: "Only the best get through." };
}

export default function RatingBreakdown({ dist, avg }: { dist: number[]; avg: number | null }) {
  const total = dist.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...dist);
  const topStar = dist.indexOf(Math.max(...dist)) + 1; // most common whole star
  const fourPlus = total ? Math.round(((dist[3] + dist[4]) / total) * 100) : 0;
  const favourites = dist[4];

  // Grow the bars in after the first paint
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const hasRatings = total > 0 && avg != null;
  const type = hasRatings ? raterType(avg) : null;

  return (
    <section
      aria-labelledby="rating-breakdown-title"
      className="h-full flex flex-col rounded-[1.6rem] bg-white/75 backdrop-blur border border-[#0f172a]/[0.06] shadow-[0_15px_45px_rgba(15,23,42,0.05)] p-5 sm:p-6 lg:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#7a947c]">Ratings</p>
          <h3 id="rating-breakdown-title" className="mt-1 font-classical text-2xl font-semibold text-[#0f172a]">
            How you rate
          </h3>
        </div>
        {hasRatings && (
          <p className="text-xs text-slate-400">
            From {total} rated {total === 1 ? "book" : "books"}
          </p>
        )}
      </div>

      {!hasRatings ? (
        <div className="mt-5 flex-1 min-h-[11rem] flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-[#0f172a]/12 bg-[#fdfaf3]/60 px-5 py-6">
          <Stars value={0} className="w-6 h-6" />
          <p className="mt-3 font-classical text-lg text-[#0f172a]">No ratings yet</p>
          <p className="mt-1 max-w-xs text-sm text-slate-500 font-light leading-6">
            Rate a book when you finish it and you&apos;ll see how your ratings stack up here.
          </p>
        </div>
      ) : (
        <div className="mt-5 flex-1 grid gap-4 sm:gap-6 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] items-stretch">
          {/* ---------- Headline score ---------- */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#fbf3df] to-[#f6ecd4] border border-[#c69a3d]/20 p-4 sm:p-5 flex sm:flex-col gap-4 sm:gap-0">
            <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 w-28 h-28 rounded-full bg-[#e8c873]/30 blur-2xl" />

            <div className="relative shrink-0">
              <p className="flex items-baseline gap-1 font-classical text-[#0f172a] tabular-nums">
                <span className="text-5xl sm:text-6xl leading-none">{formatAvg(avg)}</span>
                <span className="text-base text-slate-400">/5</span>
                <span className="sr-only"> on average</span>
              </p>
              <div className="mt-2.5">
                <Stars value={Math.round(avg * 4) / 4} className="w-4 h-4 sm:w-[1.1rem] sm:h-[1.1rem]" />
              </div>
            </div>

            <div className="relative min-w-0 sm:mt-auto sm:pt-5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#a47a25]">{type!.title}</p>
              <p className="mt-0.5 text-sm text-slate-600 leading-5">{type!.line}</p>
            </div>
          </div>

          {/* ---------- Distribution ---------- */}
          <div className="min-w-0 flex flex-col">
            <ul className="flex-1 flex flex-col justify-between gap-2.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = dist[star - 1];
                const pct = Math.round((count / total) * 100);
                const width = count ? Math.max(4, (count / max) * 100) : 0;
                const isTop = star === topStar && count > 0;

                return (
                  <li key={star} className="grid grid-cols-[2.25rem_minmax(0,1fr)_3.25rem] items-center gap-3" title={LABELS[star - 1]}>
                    <span className="text-sm font-semibold text-[#0f172a] tabular-nums">
                      {star}
                      <span aria-hidden="true" className="text-[#c5a24a] ml-0.5">★</span>
                      <span className="sr-only"> stars, {LABELS[star - 1]}:</span>
                    </span>

                    <div className="min-w-0">
                      <span className="hidden min-[420px]:block text-[11px] text-slate-400 truncate mb-1">{LABELS[star - 1]}</span>
                      <div className="h-2.5 rounded-full bg-[#0f172a]/[0.06] overflow-hidden" aria-hidden="true">
                        <div
                          className={`h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${
                            isTop ? "bg-[#c69a3d]" : "bg-[#c69a3d]/40"
                          }`}
                          style={{ width: ready ? `${width}%` : "0%" }}
                        />
                      </div>
                    </div>

                    <span className="text-right text-xs tabular-nums leading-tight">
                      <span className={count ? "font-semibold text-[#0f172a]" : "text-slate-300"}>{count}</span>
                      <span className="sr-only">{count === 1 ? " book" : " books"}</span>
                      <span className="block text-[10px] text-slate-400">{pct}%</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* ---------- Takeaways ---------- */}
      {hasRatings && (
        <div className="mt-5 pt-4 border-t border-[#0f172a]/[0.06] grid gap-3 min-[480px]:grid-cols-3">
          <div className="rounded-xl bg-[#0f172a]/[0.03] px-3.5 py-2.5">
            <p className="text-[11px] text-slate-500">You most often give</p>
            <p className="mt-0.5 text-sm font-semibold text-[#0f172a]">
              {topStar}★ <span className="font-normal text-slate-500">· {LABELS[topStar - 1]}</span>
            </p>
          </div>
          <div className="rounded-xl bg-[#eef3ee] px-3.5 py-2.5">
            <p className="text-[11px] text-[#4a5c4b]/80">Books you enjoyed</p>
            <p className="mt-0.5 text-sm font-semibold text-[#4a5c4b]">
              {fourPlus}% <span className="font-normal">rated 4★ or more</span>
            </p>
          </div>
          <div className="rounded-xl bg-[#f7f5fa] px-3.5 py-2.5">
            <p className="text-[11px] text-[#6c5c85]/80">New favourites</p>
            <p className="mt-0.5 text-sm font-semibold text-[#6c5c85]">
              {favourites ? `${favourites} ${favourites === 1 ? "book" : "books"} got 5★` : "None at 5★ yet"}
            </p>
          </div>
        </div>
      )}

      {hasRatings && (
        <p className="mt-3 text-[11px] text-slate-400 leading-5">
          Half and quarter stars count under their whole star, so a 4.5 sits in the 4★ row.
        </p>
      )}
    </section>
  );
}