// src/lib/shelf.ts
// Data for the Reading page: every book with its status, review, progress and
// reading dates, plus the stats worked out from them. Reading speed and pace
// come from your diary sessions (pages and minutes).

import { supabase } from "./supabase";
import { displayCover, signCoverPaths } from "./covers";

export type ShelfStatus = "reading" | "want_to_read" | "finished" | "did_not_finish";

export interface ShelfReview {
  rating: number | null;
  finishedYear: number | null;
  finishedMonth: number | null;
  hasText: boolean;
}

export interface ShelfBook {
  id: string;
  title: string;
  author: string | null;
  status: ShelfStatus;
  cover: string | null;
  pages: number | null;
  addedAt: string;
  review: ShelfReview | null;
  furthestPage: number | null;
  progress: number | null; // 0 to 100, when both pages and a position are known
  // Reading dates (YYYY-MM-DD). Your own dates when set; otherwise estimated
  // from the first and last diary session for the book.
  startedOn: string | null;
  finishedOn: string | null;
  startEstimated: boolean;
  finishEstimated: boolean;
  savedStartedOn: string | null; // exactly what's stored, for editing
  savedFinishedOn: string | null;
  minutesLogged: number;
  sessionCount: number;
}

// One diary session, as used for speed and pace
export interface SessionLite {
  book_id: string;
  session_date: string;
  minutes_read: number;
  start_page: number | null;
  end_page: number | null;
}

export interface YearCount {
  year: number | null; // null = finished, but no date recorded
  count: number;
}

export interface ShelfStats {
  counts: Record<ShelfStatus, number>;
  finishedThisYear: number;
  pagesRead: number;
  avgRating: number | null;
  reviewed: number;
  writtenReviews: number;
  unreviewed: ShelfBook[];
  byYear: YearCount[];
  ratingDist: number[]; // index 0 = 1 to 1.75 stars … 4 = 5 stars
  topAuthors: { author: string; count: number }[];
}

export const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatFinished(year: number | null | undefined, month: number | null | undefined) {
  if (!year) return "";
  return month ? `${MONTHS_SHORT[month - 1]} ${year}` : String(year);
}

const VALID_STATUS: ShelfStatus[] = ["reading", "want_to_read", "finished", "did_not_finish"];

function normaliseStatus(status: string | null): ShelfStatus {
  return VALID_STATUS.includes(status as ShelfStatus) ? (status as ShelfStatus) : "want_to_read";
}

type BookRow = {
  id: string;
  started_on?: string | null;
  finished_on?: string | null;
  title: string;
  author: string | null;
  status: string | null;
  cover_url: string | null;
  custom_cover_path: string | null;
  pages: number | null;
  created_at: string;
  added_at: string | null;
};

type ReviewRow = {
  book_id: string;
  rating: number | null;
  finished_year: number | null;
  finished_month: number | null;
  review_text: string | null;
};

// Furthest page per book from journal notes (diary sessions are added in loadShelf)
async function fetchJournalPages(bookIds: string[]) {
  const furthest = new Map<string, number>();
  if (bookIds.length === 0) return furthest;
  const journal = await supabase
    .from("book_journal_entries")
    .select("book_id, page_number")
    .in("book_id", bookIds)
    .not("page_number", "is", null);
  if (journal.error) console.error("Journal progress failed:", journal.error.message);
  else
    (journal.data as { book_id: string; page_number: number | null }[]).forEach((r) => {
      if (r.page_number != null) furthest.set(r.book_id, Math.max(furthest.get(r.book_id) ?? 0, r.page_number));
    });
  return furthest;
}

// Every diary session, for speed, pace and dates. The diary is optional:
// if its table isn't set up, the page just shows fewer stats.
async function fetchSessions(userId: string): Promise<SessionLite[]> {
  const { data, error } = await supabase
    .from("reading_sessions")
    .select("book_id, session_date, minutes_read, start_page, end_page")
    .eq("user_id", userId)
    .order("session_date", { ascending: true })
    .limit(10000);
  if (error) {
    if (error.code !== "42P01") console.error("Diary sessions failed:", error.message);
    return [];
  }
  return (data ?? []) as SessionLite[];
}

const BOOK_COLUMNS = "id, title, author, status, cover_url, custom_cover_path, pages, created_at, added_at";

export interface ShelfData {
  books: ShelfBook[];
  sessions: SessionLite[];
}

export async function loadShelf(userId: string): Promise<ShelfBook[]> {
  return (await loadShelfData(userId)).books;
}

export async function loadShelfData(userId: string): Promise<ShelfData> {
  // Reading dates need reading-dates.sql; without it, load the books as before
  const withDates = await supabase
    .from("books")
    .select(`${BOOK_COLUMNS}, started_on, finished_on`)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  const booksQuery =
    withDates.error && /started_on|finished_on/.test(withDates.error.message)
      ? supabase.from("books").select(BOOK_COLUMNS).eq("user_id", userId).order("created_at", { ascending: false })
      : Promise.resolve(withDates);

  const [booksResult, reviewsResult, sessions] = await Promise.all([
    booksQuery,
    supabase
      .from("book_reviews")
      .select("book_id, rating, finished_year, finished_month, review_text")
      .eq("user_id", userId),
    fetchSessions(userId),
  ]);

  if (booksResult.error) throw booksResult.error;
  if (reviewsResult.error) console.error("Reviews failed:", reviewsResult.error.message);

  const rows = (booksResult.data ?? []) as BookRow[];
  const reviews = new Map(((reviewsResult.data ?? []) as ReviewRow[]).map((r) => [r.book_id, r]));

  const readingIds = rows.filter((b) => normaliseStatus(b.status) === "reading" || b.status === "did_not_finish").map((b) => b.id);

  const [signed, furthest] = await Promise.all([
    signCoverPaths(rows.map((b) => b.custom_cover_path)),
    fetchJournalPages(readingIds),
  ]);

  // Per book: furthest page, first and last session, time logged
  const perBook = new Map<string, { first: string; last: string; minutes: number; count: number }>();
  for (const s of sessions) {
    if (s.end_page != null) furthest.set(s.book_id, Math.max(furthest.get(s.book_id) ?? 0, s.end_page));
    const e = perBook.get(s.book_id);
    if (!e) perBook.set(s.book_id, { first: s.session_date, last: s.session_date, minutes: s.minutes_read, count: 1 });
    else {
      if (s.session_date < e.first) e.first = s.session_date;
      if (s.session_date > e.last) e.last = s.session_date;
      e.minutes += s.minutes_read;
      e.count++;
    }
  }

  const books = rows.map((b): ShelfBook => {
    const status = normaliseStatus(b.status);
    const logged = perBook.get(b.id);
    const done = status === "finished" || status === "did_not_finish";
    const startedOn = b.started_on ?? logged?.first ?? null;
    const finishedOn = done ? (b.finished_on ?? logged?.last ?? null) : null;
    const review = reviews.get(b.id);
    const furthestPage = furthest.get(b.id) ?? null;
    const progress =
      furthestPage != null && b.pages && b.pages > 0 ? Math.min(100, Math.round((furthestPage / b.pages) * 100)) : null;

    return {
      id: b.id,
      title: b.title,
      author: b.author,
      status,
      cover: displayCover(b.custom_cover_path, b.cover_url, signed),
      pages: b.pages,
      addedAt: b.added_at ?? b.created_at,
      review: review
        ? {
            rating: review.rating != null ? Number(review.rating) : null,
            finishedYear: review.finished_year,
            finishedMonth: review.finished_month,
            hasText: !!review.review_text?.trim(),
          }
        : null,
      furthestPage,
      progress,
      startedOn,
      finishedOn,
      startEstimated: !b.started_on && !!startedOn,
      finishEstimated: !b.finished_on && !!finishedOn,
      savedStartedOn: b.started_on ?? null,
      savedFinishedOn: b.finished_on ?? null,
      minutesLogged: logged?.minutes ?? 0,
      sessionCount: logged?.count ?? 0,
    };
  });

  return { books, sessions };
}

/** Saves the start and finish dates you entered for a book. */
export async function saveReadingDates(userId: string, bookId: string, startedOn: string | null, finishedOn: string | null) {
  const { error } = await supabase
    .from("books")
    .update({ started_on: startedOn || null, finished_on: finishedOn || null })
    .eq("id", bookId)
    .eq("user_id", userId);
  if (error) {
    if (/started_on|finished_on/.test(error.message)) throw new Error("Reading dates need a database update. Run reading-dates.sql in Supabase.");
    if (error.code === "23514") throw new Error("Those dates don't work: the finish can't be before the start, or in the future.");
    throw new Error("The dates couldn't be saved. Try again.");
  }
}

export function computeStats(books: ShelfBook[], currentYear: number): ShelfStats {
  const counts: Record<ShelfStatus, number> = { reading: 0, want_to_read: 0, finished: 0, did_not_finish: 0 };
  books.forEach((b) => counts[b.status]++);

  const finished = books.filter((b) => b.status === "finished");
  const reviewedBooks = finished.filter((b) => b.review);
  const rated = reviewedBooks.map((b) => b.review!.rating).filter((r): r is number => !!r);

  const yearMap = new Map<number | null, number>();
  finished.forEach((b) => {
    const year = b.review?.finishedYear ?? null;
    yearMap.set(year, (yearMap.get(year) ?? 0) + 1);
  });
  const byYear = Array.from(yearMap, ([year, count]) => ({ year, count })).sort((a, b) => {
    if (a.year === null) return 1;
    if (b.year === null) return -1;
    return b.year - a.year;
  });

  // Bucket by whole star: 4, 4.25, 4.5 and 4.75 all count as "4"
  const ratingDist = [0, 0, 0, 0, 0];
  rated.forEach((r) => ratingDist[Math.min(5, Math.max(1, Math.floor(r))) - 1]++);

  const authorMap = new Map<string, number>();
  finished.forEach((b) => {
    if (b.author) authorMap.set(b.author, (authorMap.get(b.author) ?? 0) + 1);
  });
  const topAuthors = Array.from(authorMap, ([author, count]) => ({ author, count }))
    .filter((a) => a.count > 1)
    .sort((a, b) => b.count - a.count || a.author.localeCompare(b.author))
    .slice(0, 4);

  return {
    counts,
    finishedThisYear: finished.filter((b) => b.review?.finishedYear === currentYear).length,
    pagesRead: finished.reduce((sum, b) => sum + (b.pages ?? 0), 0),
    avgRating: rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null,
    reviewed: reviewedBooks.length,
    writtenReviews: reviewedBooks.filter((b) => b.review!.hasText).length,
    unreviewed: finished.filter((b) => !b.review),
    byYear,
    ratingDist,
    topAuthors,
  };
}

// ============================================================
// Insights: how long books take, and how fast you read
// ============================================================

const DAY_MS = 86_400_000;

export function daysBetween(start: string, end: string) {
  const a = Date.UTC(+start.slice(0, 4), +start.slice(5, 7) - 1, +start.slice(8, 10));
  const b = Date.UTC(+end.slice(0, 4), +end.slice(5, 7) - 1, +end.slice(8, 10));
  return Math.round((b - a) / DAY_MS) + 1; // started and finished the same day = 1 day
}

function median(values: number[]) {
  if (!values.length) return null;
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

function localToday() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export interface BookPace {
  book: ShelfBook;
  days: number;
  estimated: boolean; // a date came from the diary rather than from you
  pagesPerDay: number | null;
}

export interface ReadingSpeed {
  pagesPerHour: number;
  pages: number;
  minutes: number;
  sessions: number;
  confidence: "low" | "medium" | "high";
  recent: boolean; // based on the last 90 days
}

export interface ReadingInsights {
  // How long books take
  paces: BookPace[]; // finished books with both dates, most recent first
  fastest: BookPace | null;
  slowest: BookPace | null;
  medianDays: number | null;
  fastestPerPage: BookPace | null; // most pages a day
  missingDates: ShelfBook[]; // finished books we can't time yet
  // How fast you read
  speed: ReadingSpeed | null;
  typicalPages: number; // the middle page count of your books
  hoursPerTypicalBook: number | null;
  dailyMinutes: number; // average a day over the last 30 days
  daysPerTypicalBook: number | null; // at your daily average
  booksPerYearAtPace: number | null;
  booksPerFullDay: number | null; // 8 hours of reading
  pagesPerHourLabel: string | null; // "about a chapter every 20 minutes"
  // Habits
  totalMinutes: number;
  totalSessions: number;
  readingDays30: number;
  longestSession: { minutes: number; date: string; book: ShelfBook | null } | null;
  favouriteWeekday: { day: string; minutes: number } | null;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * Pages per hour from diary sessions that say which pages you read.
 * A session without a start page continues from where the last session on
 * that book ended. Implausible sessions (typos, skimming) are left out.
 */
export function readingSpeed(sessions: SessionLite[]): ReadingSpeed | null {
  const lastEnd = new Map<string, number>();
  const usable: { pages: number; minutes: number; date: string }[] = [];
  for (const s of [...sessions].sort((a, b) => a.session_date.localeCompare(b.session_date))) {
    const start = s.start_page ?? lastEnd.get(s.book_id) ?? null;
    if (s.end_page != null) lastEnd.set(s.book_id, Math.max(lastEnd.get(s.book_id) ?? 0, s.end_page));
    if (start == null || s.end_page == null || s.minutes_read < 3) continue;
    const pages = s.end_page - start;
    const perMinute = pages / s.minutes_read;
    // Between 3 and 180 pages an hour: anything else is likely a typo
    if (pages <= 0 || perMinute < 0.05 || perMinute > 3) continue;
    usable.push({ pages, minutes: s.minutes_read, date: s.session_date });
  }
  if (!usable.length) return null;

  // Prefer the last 90 days when there's enough of it: speed changes over time
  const cutoff = new Date(Date.now() - 90 * DAY_MS).toISOString().slice(0, 10);
  const recent = usable.filter((u) => u.date >= cutoff);
  const basis = recent.length >= 5 ? recent : usable;
  const pages = basis.reduce((n, u) => n + u.pages, 0);
  const minutes = basis.reduce((n, u) => n + u.minutes, 0);
  return {
    pagesPerHour: (pages / minutes) * 60,
    pages,
    minutes,
    sessions: basis.length,
    confidence: basis.length >= 10 ? "high" : basis.length >= 3 ? "medium" : "low",
    recent: basis === recent,
  };
}

export function computeInsights(books: ShelfBook[], sessions: SessionLite[]): ReadingInsights {
  const byId = new Map(books.map((b) => [b.id, b]));

  // ---------- How long books take ----------
  const finished = books.filter((b) => b.status === "finished");
  const paces: BookPace[] = finished
    .filter((b) => b.startedOn && b.finishedOn && b.finishedOn >= b.startedOn)
    .map((b) => {
      const days = daysBetween(b.startedOn!, b.finishedOn!);
      return { book: b, days, estimated: b.startEstimated || b.finishEstimated, pagesPerDay: b.pages ? b.pages / days : null };
    })
    .sort((a, b) => b.book.finishedOn!.localeCompare(a.book.finishedOn!));

  const byDays = [...paces].sort((a, b) => a.days - b.days || (b.book.pages ?? 0) - (a.book.pages ?? 0));
  const withPages = paces.filter((p) => p.pagesPerDay != null).sort((a, b) => b.pagesPerDay! - a.pagesPerDay!);

  // ---------- How fast you read ----------
  const speed = readingSpeed(sessions);
  const typicalPages = Math.round(median(books.map((b) => b.pages ?? 0).filter((p) => p >= 30 && p <= 2000)) ?? 320);
  const hoursPerTypicalBook = speed ? typicalPages / speed.pagesPerHour : null;

  const today = localToday();
  const from30 = new Date(Date.now() - 29 * DAY_MS).toISOString().slice(0, 10);
  const last30 = sessions.filter((s) => s.session_date >= from30 && s.session_date <= today);
  const minutes30 = last30.reduce((n, s) => n + s.minutes_read, 0);
  const dailyMinutes = minutes30 / 30;
  const daysPerTypicalBook = hoursPerTypicalBook && dailyMinutes >= 1 ? (hoursPerTypicalBook * 60) / dailyMinutes : null;

  // ---------- Habits ----------
  const totalMinutes = sessions.reduce((n, s) => n + s.minutes_read, 0);
  const longest = sessions.reduce<SessionLite | null>((best, s) => (!best || s.minutes_read > best.minutes_read ? s : best), null);
  const weekdayMinutes = [0, 0, 0, 0, 0, 0, 0];
  sessions.forEach((s) => (weekdayMinutes[new Date(`${s.session_date}T12:00:00`).getDay()] += s.minutes_read));
  const topDay = weekdayMinutes.indexOf(Math.max(...weekdayMinutes));

  return {
    paces,
    fastest: byDays[0] ?? null,
    slowest: byDays.length > 1 ? byDays[byDays.length - 1] : null,
    medianDays: median(paces.map((p) => p.days)),
    fastestPerPage: withPages[0] ?? null,
    missingDates: finished.filter((b) => !b.startedOn || !b.finishedOn),
    speed,
    typicalPages,
    hoursPerTypicalBook,
    dailyMinutes,
    daysPerTypicalBook,
    booksPerYearAtPace: daysPerTypicalBook ? 365 / daysPerTypicalBook : null,
    booksPerFullDay: hoursPerTypicalBook ? 8 / hoursPerTypicalBook : null,
    pagesPerHourLabel: speed ? `about a page every ${formatDuration(60 / speed.pagesPerHour, true)}` : null,
    totalMinutes,
    totalSessions: sessions.length,
    readingDays30: new Set(last30.map((s) => s.session_date)).size,
    longestSession: longest ? { minutes: longest.minutes_read, date: longest.session_date, book: byId.get(longest.book_id) ?? null } : null,
    favouriteWeekday: totalMinutes > 0 ? { day: WEEKDAYS[topDay], minutes: weekdayMinutes[topDay] } : null,
  };
}

/** 95 -> "1h 35m"; 0.8 (minutes) -> "48 seconds" when seconds are asked for */
export function formatDuration(minutes: number, allowSeconds = false) {
  if (allowSeconds && minutes < 1) return `${Math.max(1, Math.round(minutes * 60))} seconds`;
  if (allowSeconds && minutes < 10) {
    const whole = Math.floor(minutes);
    const secs = Math.round((minutes - whole) * 60);
    return secs ? `${whole} min ${secs} s` : `${whole} min`;
  }
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h}h ${rest}m` : `${h}h`;
}

/** "Mar 4, 2026" */
export function formatDay(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
