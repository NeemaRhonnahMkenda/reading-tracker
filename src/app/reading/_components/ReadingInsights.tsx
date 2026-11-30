// src/app/reading/_components/ReadingInsights.tsx
// "How you read": reading speed from your diary, how long books take you
// (quickest and slowest), and your reading habits.
//
// Layout: the speed card runs full width on top; pace and habits sit side by
// side underneath and always share the same height, so nothing leaves a gap.

import Link from "next/link";
import { focusRing } from "../../components/ui/Button";
import { formatDay, formatDuration, type BookPace, type ReadingInsights as Insights } from "../../../lib/shelf";
import ShelfCover from "./ShelfCover";

const card = "h-full flex flex-col rounded-[1.6rem] bg-white/75 backdrop-blur border border-[#0f172a]/[0.06] shadow-[0_15px_45px_rgba(15,23,42,0.05)] p-5 sm:p-6";
const eyebrow = "text-xs font-medium tracking-[0.18em] uppercase text-[#7a947c]";
const cardTitle = "mt-1 font-classical text-2xl font-semibold text-[#0f172a]";
const textLink = `text-sm font-medium text-[#4a5c4b] underline underline-offset-4 decoration-[#7a947c]/40 hover:text-[#0f172a] rounded ${focusRing}`;

// ============================================================
// Friendly wording
// ============================================================

function plural(n: number, word: string, words = `${word}s`) {
  return `${n.toLocaleString()} ${n === 1 ? word : words}`;
}

/** 3 -> "3 days", 16 -> "2 weeks", 105 -> "3½ months", 800 -> "2 years" */
function daysLabel(days: number) {
  const d = Math.max(1, Math.round(days));
  if (d < 14) return plural(d, "day");
  if (d < 60) return plural(Math.round(d / 7), "week");
  const months = d / 30.4;
  if (months < 18) return `${half(months)} ${months < 1.25 ? "month" : "months"}`;
  return `${half(d / 365)} years`;
}

/** Rounds to the nearest half and writes it like a person would: 3.5 -> "3½" */
function half(n: number) {
  const r = Math.round(n * 2) / 2;
  const whole = Math.floor(r);
  return r % 1 ? `${whole || ""}½` : `${whole}`;
}

/** 15.8 hours -> "about 16 hours", 0.75 -> "about 45 minutes" */
function hoursLabel(hours: number) {
  if (hours < 1) return `about ${Math.max(5, Math.round((hours * 60) / 5) * 5)} minutes`;
  if (hours < 10) return `about ${half(hours)} ${hours < 1.25 ? "hour" : "hours"}`;
  return `about ${Math.round(hours)} hours`;
}

/** 21 pages an hour -> "a page every 3 minutes or so" */
function pageEvery(pagesPerHour: number) {
  const minutes = 60 / pagesPerHour;
  if (minutes < 1) return `a page every ${Math.max(10, Math.round((minutes * 60) / 5) * 5)} seconds or so`;
  if (minutes < 1.25) return "about a page a minute";
  return `a page every ${half(minutes)} minutes or so`;
}

/** How much of a book a free day (8 hours) gets you */
function fullDayLabel(books: number) {
  if (books >= 1.75) return `${half(books)} books`;
  if (books >= 0.95) return "A whole book";
  if (books >= 0.7) return "Most of a book";
  if (books >= 0.4) return "About half a book";
  if (books >= 0.2) return "About a quarter of a book";
  return "A few chapters";
}

function rhythmLabel(days: number) {
  if (days >= 25) return "Almost every day";
  if (days >= 15) return "Most days";
  if (days >= 8) return "A couple of times a week";
  if (days >= 1) return "Now and then";
  return "Nothing logged this month";
}

function Estimated() {
  return (
    <span
      title="Worked out from your diary, not dates you entered. Add the real dates on the book's page."
      className="ml-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#a47a25] bg-[#fbf3df] rounded px-1.5 py-0.5 align-middle font-sans"
    >
      Estimate
    </span>
  );
}

// ============================================================
// Reading speed (full-width band)
// ============================================================

function SpeedTile({ label, value, sub, muted }: { label: string; value: string; sub: string; muted?: boolean }) {
  return (
    <div className="h-full min-h-[7.5rem] rounded-2xl bg-white/[0.07] px-4 py-3.5 flex flex-col">
      <dt className="text-xs text-[#fdfaf3]/60">{label}</dt>
      <dd className={`mt-auto pt-3 font-classical text-[1.35rem] leading-snug ${muted ? "text-[#fdfaf3]/45" : ""}`}>{value}</dd>
      <dd className="mt-1 text-[11px] leading-4 text-[#fdfaf3]/50">{sub}</dd>
    </div>
  );
}

function SpeedCard({ insights }: { insights: Insights }) {
  const { speed } = insights;
  const shell =
    "relative overflow-hidden rounded-[1.6rem] bg-[#0f172a] text-[#fdfaf3] shadow-[0_20px_50px_rgba(15,23,42,0.18)] p-5 sm:p-7";
  const glow = <div aria-hidden="true" className="pointer-events-none absolute -left-16 -top-20 w-64 h-64 rounded-full bg-[#7a947c]/25 blur-3xl" />;

  // ---------- Not enough diary data yet ----------
  if (!speed) {
    return (
      <div className={shell}>
        {glow}
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#a9bfaa]">Reading speed</p>
            <h3 className="mt-1 font-classical text-3xl font-semibold">How fast do you read?</h3>
            <p className="mt-3 text-sm text-[#fdfaf3]/70 font-light leading-6">
              Next time you log reading in your diary, add the page you started and stopped on. After a few sessions you&apos;ll see your
              speed here, and what it means for your reading.
            </p>
            <Link
              href="/diary"
              className={`mt-5 inline-flex items-center h-10 px-5 rounded-full bg-[#fdfaf3] text-[#0f172a] text-sm font-medium hover:bg-white transition-colors ${focusRing}`}
            >
              Log a reading session
            </Link>
          </div>
          <dl className="grid gap-2.5 sm:grid-cols-3 sm:auto-rows-fr">
            <SpeedTile muted label="One of your books" value="After a few sessions" sub="How many hours a typical book takes you" />
            <SpeedTile muted label="A free day to read" value="After a few sessions" sub="How far you'd get in 8 hours of reading" />
            <SpeedTile muted label="At your current pace" value="After a few sessions" sub="How often you'd finish a book" />
          </dl>
        </div>
      </div>
    );
  }

  const pph = Math.round(speed.pagesPerHour);
  const confidence = { low: "Early guess", medium: "Getting there", high: "Solid estimate" }[speed.confidence];
  const basis = `Based on ${plural(speed.sessions, "diary session")}${speed.recent ? " from the last 90 days" : ""}`;
  const daily = Math.round(insights.dailyMinutes);

  return (
    <div className={shell}>
      {glow}
      <div className="relative grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-stretch">
        {/* The headline number */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#a9bfaa]">Reading speed</p>
            <span
              className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-[#fdfaf3]/75"
              title={`${plural(speed.pages, "page")} in ${formatDuration(speed.minutes)} of logged reading`}
            >
              {confidence}
            </span>
          </div>
          <p className="mt-3 flex items-baseline gap-2.5">
            <span className="font-classical text-7xl leading-none tabular-nums">{pph}</span>
            <span className="text-base text-[#fdfaf3]/75">pages an hour</span>
          </p>
          <p className="mt-2 text-sm text-[#fdfaf3]/65">That&apos;s {pageEvery(speed.pagesPerHour)}.</p>
          <p className="mt-auto pt-5 text-[11px] leading-5 text-[#fdfaf3]/45">
            {basis}. The more sessions you log with page numbers, the closer this gets.
          </p>
        </div>

        {/* What it means */}
        <dl className="grid gap-2.5 sm:grid-cols-3 sm:auto-rows-fr">
          <SpeedTile
            label="One of your books"
            value={insights.hoursPerTypicalBook != null ? hoursLabel(insights.hoursPerTypicalBook).replace(/^about/, "About") : "Not sure yet"}
            sub={`of reading for a typical ${insights.typicalPages}-page book`}
          />
          <SpeedTile
            label="A free day to read"
            value={insights.booksPerFullDay != null ? fullDayLabel(insights.booksPerFullDay) : "Not sure yet"}
            sub="if you read for 8 hours straight"
          />
          {insights.daysPerTypicalBook != null && insights.booksPerYearAtPace != null ? (
            <SpeedTile
              label="At your current pace"
              value={`A book every ${daysLabel(insights.daysPerTypicalBook)}`}
              sub={`About ${plural(Math.max(1, Math.round(insights.booksPerYearAtPace)), "book")} a year, reading ${daily} min a day lately`}
            />
          ) : (
            <SpeedTile muted label="At your current pace" value="Not enough yet" sub="Log some reading this month to see how often you'd finish a book" />
          )}
        </dl>
      </div>
    </div>
  );
}

// ============================================================
// How long books take
// ============================================================

function PaceBook({ pace, label, tone }: { pace: BookPace; label: string; tone: "sage" | "clay" }) {
  return (
    <Link
      href={`/library/${pace.book.id}`}
      className={`group h-full flex gap-3 rounded-2xl p-3 transition-colors ${tone === "sage" ? "bg-[#eef3ee] hover:bg-[#e4ece4]" : "bg-[#f6ebe7] hover:bg-[#f1e1db]"} ${focusRing}`}
    >
      <div className="w-12 shrink-0 aspect-[2/3] self-start rounded-md overflow-hidden ring-1 ring-[#0f172a]/10 shadow-sm">
        <ShelfCover src={pace.book.cover} title={pace.book.title} compact />
      </div>
      <div className="min-w-0">
        <p className={`text-[11px] font-semibold uppercase tracking-wide ${tone === "sage" ? "text-[#4a5c4b]" : "text-[#8a4c3e]"}`}>{label}</p>
        <p className="mt-0.5 font-classical text-2xl leading-none text-[#0f172a]">
          {daysLabel(pace.days)}
          {pace.estimated && <Estimated />}
        </p>
        <p className="mt-1 text-sm text-slate-600 truncate group-hover:text-[#0f172a]">{pace.book.title}</p>
        {pace.pagesPerDay != null && <p className="text-[11px] text-slate-400">About {Math.max(1, Math.round(pace.pagesPerDay))} pages a day</p>}
      </div>
    </Link>
  );
}

function PaceCard({ insights, onAddDates }: { insights: Insights; onAddDates: () => void }) {
  const { paces, fastest, slowest, medianDays, missingDates } = insights;
  const recent = paces.slice(0, 5);
  const longest = Math.max(1, ...recent.map((p) => p.days));
  const showSlowest = !!slowest && slowest.book.id !== fastest?.book.id;

  return (
    <div className={card}>
      <p className={eyebrow}>Pace</p>
      <h3 className={cardTitle}>How long books take you</h3>

      {paces.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500 font-light leading-6">
          Add the days you started and finished your books and you&apos;ll see how long each one took you, plus your quickest and
          slowest reads.
        </p>
      ) : (
        <>
          {medianDays != null && (
            <p className="mt-2 text-sm text-slate-600">
              {paces.length === 1 ? "Your one dated book took " : "Most books take you about "}
              <span className="font-semibold text-[#0f172a]">{daysLabel(medianDays)}</span>
              {paces.length > 1 ? `, going by the ${paces.length} you've finished.` : "."}
            </p>
          )}

          <div className={`mt-5 grid gap-2.5 ${showSlowest ? "sm:grid-cols-2" : ""}`}>
            {fastest && <PaceBook pace={fastest} label={showSlowest ? "Quickest read" : "Time to finish"} tone="sage" />}
            {showSlowest && <PaceBook pace={slowest!} label="Slow burn" tone="clay" />}
          </div>

          {recent.length > 1 && (
            <div className="mt-6">
              <p className="text-xs font-medium text-slate-500 mb-2.5">Your last few books</p>
              <ul className="space-y-2.5">
                {recent.map((p) => (
                  <li key={p.book.id}>
                    <Link href={`/library/${p.book.id}`} className={`group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg ${focusRing}`}>
                      <span className="text-sm text-slate-700 truncate group-hover:text-[#0f172a]">{p.book.title}</span>
                      <span className="text-xs text-slate-500 tabular-nums" title={p.estimated ? "Estimated from your diary" : undefined}>
                        {p.estimated && <span className="text-[#a47a25]">~</span>}
                        {daysLabel(p.days)}
                      </span>
                      <span className="col-span-2 h-1.5 rounded-full bg-[#0f172a]/[0.06] overflow-hidden" aria-hidden="true">
                        <span
                          className={`block h-full rounded-full ${p.estimated ? "bg-[#c69a3d]/60" : "bg-[#7a947c]"}`}
                          style={{ width: `${Math.max(4, (p.days / longest) * 100)}%` }}
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {recent.some((p) => p.estimated) && (
                <p className="mt-2.5 text-[11px] text-slate-400">
                  <span className="inline-block w-2 h-2 rounded-full bg-[#c69a3d]/60 mr-1.5 align-middle" aria-hidden="true" />
                  Gold means we guessed the dates from your diary.
                </p>
              )}
            </div>
          )}
        </>
      )}

      {/* Pinned to the bottom so it lines up with the habits card beside it */}
      {missingDates.length > 0 && (
        <div className="mt-auto pt-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-[#f7f5fa] border border-[#9a86b9]/20 px-4 py-3">
            <p className="text-sm text-[#6c5c85]">
              {missingDates.length === 1
                ? "1 finished book has no dates yet, so it isn't counted here."
                : `${missingDates.length} finished books have no dates yet, so they aren't counted here.`}
            </p>
            <button type="button" onClick={onAddDates} className={textLink}>
              Add dates
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Habits
// ============================================================

function HabitsCard({ insights }: { insights: Insights }) {
  const items: { label: string; value: string; sub?: string }[] = [];
  const hasDiary = insights.totalSessions > 0;

  if (hasDiary) {
    items.push({ label: "Total time reading", value: formatDuration(insights.totalMinutes), sub: `across ${plural(insights.totalSessions, "session")}` });
    items.push({
      label: "Last 30 days",
      value: insights.readingDays30 ? `${plural(insights.readingDays30, "day")} of reading` : "No reading yet",
      sub: rhythmLabel(insights.readingDays30),
    });
    if (insights.longestSession)
      items.push({
        label: "Longest sitting",
        value: formatDuration(insights.longestSession.minutes),
        sub: `${insights.longestSession.book ? `${insights.longestSession.book.title}, ` : ""}${formatDay(insights.longestSession.date)}`,
      });
    if (insights.favouriteWeekday)
      items.push({ label: "Favourite day to read", value: `${insights.favouriteWeekday.day}s`, sub: "when most of your reading happens" });
  }
  if (insights.fastestPerPage?.pagesPerDay)
    items.push({
      label: "Couldn't put it down",
      value: insights.fastestPerPage.book.title,
      sub: `about ${Math.round(insights.fastestPerPage.pagesPerDay)} pages a day`,
    });

  return (
    <div className={card}>
      <p className={eyebrow}>Habits</p>
      <h3 className={cardTitle}>Your reading rhythm</h3>

      {items.length > 0 && (
        // Rows share the card's height evenly, so the card never ends in a blank patch
        <dl className={`mt-4 flex flex-col divide-y divide-[#0f172a]/[0.06] ${hasDiary ? "flex-1" : ""}`}>
          {items.map((i) => (
            <div key={i.label} className={`min-h-[3.75rem] flex items-center justify-between gap-4 py-2.5 ${hasDiary ? "flex-1" : ""}`}>
              <dt className="min-w-0">
                <span className="block text-xs text-slate-500">{i.label}</span>
                {i.sub && <span className="block text-[11px] text-slate-400 truncate">{i.sub}</span>}
              </dt>
              <dd className="shrink-0 max-w-[55%] text-right font-classical text-lg leading-tight text-[#0f172a] line-clamp-2">{i.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {!hasDiary && (
        <div className="mt-4 flex-1 min-h-[11rem] flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-[#0f172a]/12 bg-[#fdfaf3]/60 px-5 py-6">
          <p className="font-classical text-lg text-[#0f172a]">Your rhythm shows up here</p>
          <p className="mt-1.5 max-w-xs text-sm text-slate-500 font-light leading-6">
            Log your reading in the diary to see how much you read, your longest sittings and your favourite day to read.
          </p>
          <Link href="/diary" className={`mt-3 ${textLink}`}>
            Open your diary
          </Link>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Section
// ============================================================

export default function ReadingInsights({ insights, onAddDates }: { insights: Insights; onAddDates: () => void }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-5">
      <div className="min-w-0 lg:col-span-5">
        <SpeedCard insights={insights} />
      </div>
      <div className="min-w-0 lg:col-span-3">
        <PaceCard insights={insights} onAddDates={onAddDates} />
      </div>
      <div className="min-w-0 lg:col-span-2">
        <HabitsCard insights={insights} />
      </div>
    </div>
  );
}
