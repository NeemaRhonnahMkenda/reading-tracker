// src/app/reading/_components/StatStrip.tsx
// Four headline numbers at the top of the page, in one card: what you're
// reading, this year's finishes (against last year), pages read and your
// average rating.

import type { ReactNode } from "react";
import type { ShelfStats } from "../../../lib/shelf";
import Stars from "./Stars";

const plural = (n: number, word: string, words = `${word}s`) => `${n.toLocaleString()} ${n === 1 ? word : words}`;

// ------------------------------------------------------------
// Icons
// ------------------------------------------------------------

const iconProps = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

const ICONS = {
  open: (
    <svg {...iconProps}>
      <path d="M12 6.5C10.3 5.2 7.8 4.5 4 4.5v13c3.8 0 6.3.7 8 2 1.7-1.3 4.2-2 8-2v-13c-3.8 0-6.3.7-8 2Z" />
      <path d="M12 6.5v13" />
    </svg>
  ),
  done: (
    <svg {...iconProps}>
      <path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3Z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </svg>
  ),
  pages: (
    <svg {...iconProps}>
      <path d="M8 3.5h8.5L20 7v12.5H8Z" />
      <path d="M4 7.5v13h12" />
      <path d="M11 11h6M11 14.5h6" />
    </svg>
  ),
  star: (
    <svg {...iconProps}>
      <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z" />
    </svg>
  ),
};

// ------------------------------------------------------------
// One segment
// ------------------------------------------------------------

function Tile({
  icon,
  tone,
  label,
  value,
  unit,
  footer,
}: {
  icon: ReactNode;
  tone: string; // icon chip colours
  label: string;
  value: ReactNode;
  unit?: string;
  footer: ReactNode;
}) {
  return (
    <div className="min-w-0 flex flex-col px-4 py-4 sm:px-6 sm:py-5">
      <dt className="flex items-center gap-2.5 text-xs text-slate-500">
        <span className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${tone}`}>{icon}</span>
        <span className="truncate">{label}</span>
      </dt>
      <dd className="mt-3 flex items-baseline gap-1.5">
        <span className="font-classical text-[2.1rem] sm:text-[2.6rem] leading-none text-[#0f172a] tabular-nums">{value}</span>
        {unit && <span className="text-xs text-slate-400">{unit}</span>}
      </dd>
      <dd className="mt-auto pt-2.5 text-[11px] sm:text-xs text-slate-500 leading-snug">{footer}</dd>
    </div>
  );
}

// Small pill for "up/down vs last year"
function Trend({ diff, lastYear }: { diff: number; lastYear: number }) {
  if (diff > 0)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#eef3ee] px-2 py-0.5 text-[#4a5c4b]">
        <span aria-hidden="true">↑</span> {diff} more than {lastYear}
      </span>
    );
  if (diff < 0)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#f7f5fa] px-2 py-0.5 text-[#6c5c85]">
        {plural(-diff, "book")} to match {lastYear}
      </span>
    );
  return <span className="inline-flex rounded-full bg-[#0f172a]/[0.04] px-2 py-0.5 text-slate-600">Level with {lastYear}</span>;
}

// ------------------------------------------------------------
// Strip
// ------------------------------------------------------------

export default function StatStrip({ stats, year }: { stats: ShelfStats; year: number }) {
  const { counts } = stats;
  const lastYearCount = stats.byYear.find((y) => y.year === year - 1)?.count ?? 0;
  const ratedBooks = stats.ratingDist.reduce((a, b) => a + b, 0);
  const avgPages = counts.finished ? Math.round(stats.pagesRead / counts.finished) : 0;
  const pages = stats.pagesRead >= 10000 ? `${(stats.pagesRead / 1000).toFixed(1).replace(/\.0$/, "")}k` : stats.pagesRead.toLocaleString();

  return (
    <dl className="grid grid-cols-2 lg:grid-cols-4 rounded-[1.6rem] bg-white/75 backdrop-blur border border-[#0f172a]/[0.06] shadow-[0_15px_45px_rgba(15,23,42,0.05)] [&>*:nth-child(odd)]:border-r [&>*:nth-child(-n+2)]:border-b lg:[&>*]:border-b-0 lg:[&>*:not(:last-child)]:border-r [&>*]:border-[#0f172a]/[0.06] overflow-hidden">
      <Tile
        icon={ICONS.open}
        tone="bg-[#eef3ee] text-[#4a5c4b]"
        label="Reading now"
        value={counts.reading}
        unit={counts.reading === 1 ? "book" : "books"}
        footer={counts.want_to_read ? `${plural(counts.want_to_read, "book")} on your to-read pile` : "Your to-read pile is empty"}
      />
      <Tile
        icon={ICONS.done}
        tone="bg-[#0f172a] text-[#fdfaf3]"
        label={`Finished in ${year}`}
        value={stats.finishedThisYear}
        unit={stats.finishedThisYear === 1 ? "book" : "books"}
        footer={
          lastYearCount > 0 ? (
            <Trend diff={stats.finishedThisYear - lastYearCount} lastYear={year - 1} />
          ) : (
            `${plural(counts.finished, "book")} finished all time`
          )
        }
      />
      <Tile
        icon={ICONS.pages}
        tone="bg-[#f7f5fa] text-[#6c5c85]"
        label="Pages read"
        value={pages}
        unit="pages"
        footer={avgPages ? `About ${avgPages.toLocaleString()} a book on average` : "Counted from the books you finish"}
      />
      <Tile
        icon={ICONS.star}
        tone="bg-[#fbf3df] text-[#a47a25]"
        label="Average rating"
        value={stats.avgRating != null ? String(Number(stats.avgRating.toFixed(2))) : "—"}
        unit={stats.avgRating != null ? "out of 5" : undefined}
        footer={
          stats.avgRating != null ? (
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Stars value={Math.round(stats.avgRating * 4) / 4} className="w-3.5 h-3.5" />
              <span>from {plural(ratedBooks, "rating")}</span>
            </span>
          ) : (
            "Rate a book to see your average"
          )
        }
      />
    </dl>
  );
}