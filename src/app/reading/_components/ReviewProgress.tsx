// src/app/reading/_components/ReviewProgress.tsx
// Finished books vs finished books with a review, plus the ones still waiting.
// The card fills its grid cell, so it ends level with the card beside it.

import Link from "next/link";
import { focusRing } from "../../components/ui/Button";
import type { ShelfBook } from "../../../lib/shelf";
import ShelfCover from "./ShelfCover";

const QUEUE_SIZE = 3; // books listed under "waiting for your review"

function Ring({ value, size = 120 }: { value: number; size?: number }) {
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

function Stat({ label, value, dot, hint }: { label: string; value: number; dot: string; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
      <dt className="min-w-0 flex items-center gap-2.5">
        <span aria-hidden="true" className={`shrink-0 w-2.5 h-2.5 rounded-full ${dot}`} />
        <span className="min-w-0">
          <span className="block text-sm text-slate-600 truncate">{label}</span>
          {hint && <span className="block text-[11px] text-slate-400 truncate">{hint}</span>}
        </span>
      </dt>
      <dd className="font-classical text-xl leading-none text-[#0f172a] tabular-nums">{value}</dd>
    </div>
  );
}

export default function ReviewProgress({
  finished,
  reviewed,
  written,
  unreviewed,
}: {
  finished: number;
  reviewed: number;
  written: number;
  unreviewed: ShelfBook[];
}) {
  const pct = finished ? Math.round((reviewed / finished) * 100) : 0;
  const waiting = Math.max(0, finished - reviewed);
  const queue = unreviewed.slice(0, QUEUE_SIZE);
  const more = Math.max(0, waiting - queue.length);

  const headline =
    pct === 100 ? "All caught up" : pct >= 75 ? "Nearly there" : pct >= 40 ? "Making good progress" : pct > 0 ? "A good start" : "Ready when you are";

  return (
    <section
      aria-labelledby="review-progress-title"
      className="h-full flex flex-col rounded-[1.6rem] bg-white/75 backdrop-blur border border-[#0f172a]/[0.06] shadow-[0_15px_45px_rgba(15,23,42,0.05)] p-5 sm:p-6"
    >
      <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#7a947c]">Reviews</p>
      <h3 id="review-progress-title" className="mt-1 font-classical text-2xl font-semibold text-[#0f172a]">
        Finished vs reviewed
      </h3>

      {finished === 0 ? (
        <div className="mt-5 flex-1 min-h-[12rem] flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-[#0f172a]/12 bg-[#fdfaf3]/60 px-5 py-6">
          <div className="relative" aria-hidden="true">
            <Ring value={0} size={72} />
          </div>
          <p className="mt-3 font-classical text-lg text-[#0f172a]">Nothing to review yet</p>
          <p className="mt-1 max-w-xs text-sm text-slate-500 font-light leading-6">
            Finish a book and it&apos;ll show up here, ready for your thoughts.
          </p>
        </div>
      ) : (
        <>
          {/* ---------- Progress ---------- */}
          <div className="mt-5 flex items-center gap-5">
            <div className="relative shrink-0">
              <Ring value={pct} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-classical text-3xl text-[#0f172a] leading-none tabular-nums">{pct}%</span>
                <span className="text-[11px] text-slate-400 mt-1">reviewed</span>
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4a5c4b]">{headline}</p>
              <dl className="mt-2 divide-y divide-[#0f172a]/[0.06]">
                <Stat label="Finished" value={finished} dot="bg-[#0f172a]/15" />
                <Stat label="Reviewed" value={reviewed} dot="bg-[#7a947c]" />
                <Stat label="Written reviews" value={written} dot="bg-[#c69a3d]" hint="with your thoughts, not just stars" />
              </dl>
            </div>
          </div>

          {/* ---------- What's waiting (fills the rest of the card) ---------- */}
          {waiting > 0 && queue.length > 0 ? (
            <div className="mt-5 flex-1 flex flex-col rounded-2xl bg-[#f7f5fa] border border-[#9a86b9]/15 p-3.5 sm:p-4">
              <p className="text-sm text-slate-600">
                <span className="font-semibold text-[#6c5c85]">{waiting}</span> {waiting === 1 ? "book is" : "books are"} waiting for your
                review
              </p>

              {/* The next few, as rows with a clear way in */}
              <ul className="mt-3 space-y-2">
                {queue.map((book, i) => (
                  <li key={book.id}>
                    <Link
                      href={`/library/${book.id}`}
                      prefetch={false}
                      className={`group flex items-center gap-3 rounded-xl bg-white/80 border border-[#0f172a]/[0.06] p-2 pr-3 hover:border-[#9a86b9]/40 transition-colors ${focusRing}`}
                    >
                      <span className="w-9 shrink-0 aspect-[2/3] rounded overflow-hidden ring-1 ring-[#0f172a]/10 shadow-sm">
                        <ShelfCover src={book.cover} title={book.title} compact />
                      </span>
                      <span className="min-w-0 flex-1">
                        {i === 0 && <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#6c5c85]">Next up</span>}
                        <span className="block font-classical text-[15px] text-[#0f172a] leading-snug truncate">{book.title}</span>
                        {book.author && <span className="block text-[11px] text-slate-500 truncate">{book.author}</span>}
                      </span>
                      <span className="shrink-0 text-xs font-medium text-[#4a5c4b] group-hover:text-[#0f172a] whitespace-nowrap">
                        Review <span aria-hidden="true">→</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>

              <p className="mt-auto pt-3 text-[11px] text-[#6c5c85]/80">
                {more > 0 ? `Plus ${more} more. You'll find them all on your Finished shelf.` : "Tap a book to rate it and add your thoughts."}
              </p>
            </div>
          ) : (
            <div className="mt-5 flex-1 min-h-[7rem] flex flex-col items-center justify-center text-center rounded-2xl bg-[#eef3ee] px-5 py-5">
              <span aria-hidden="true" className="w-9 h-9 rounded-full bg-[#7a947c] text-white flex items-center justify-center">
                ✓
              </span>
              <p className="mt-2 font-classical text-lg text-[#0f172a]">Every book has a review</p>
              <p className="mt-0.5 text-sm text-[#4a5c4b]">Lovely. Your shelf is all caught up.</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}