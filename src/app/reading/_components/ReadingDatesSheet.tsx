"use client";

// src/app/reading/_components/ReadingDatesSheet.tsx
// Add or fix the day you started and finished your books, a few at a time.
// Diary-based guesses are pre-filled so you can just confirm them.

import { useEffect, useMemo, useState } from "react";
import Modal, { ModalHeader } from "../../components/ui/Modal";
import Button, { focusRing } from "../../components/ui/Button";
import { daysBetween, saveReadingDates, type ShelfBook } from "../../../lib/shelf";
import ShelfCover from "./ShelfCover";

function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

const dateClass = `w-full min-w-0 h-11 px-3 bg-white border border-[#0f172a]/10 rounded-xl text-base sm:text-sm text-slate-700 focus:outline-none focus:border-[#7a947c] focus:ring-4 focus:ring-[#7a947c]/10 ${focusRing}`;

function Row({
  book,
  userId,
  onSaved,
}: {
  book: ShelfBook;
  userId: string;
  onSaved: (bookId: string, startedOn: string | null, finishedOn: string | null) => void;
}) {
  // Start from what you saved, or else the diary's guess, so most rows only need "Save"
  const [start, setStart] = useState(book.savedStartedOn ?? book.startedOn ?? "");
  const [finish, setFinish] = useState(book.savedFinishedOn ?? book.finishedOn ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");

  const changed = start !== (book.savedStartedOn ?? "") || finish !== (book.savedFinishedOn ?? "");
  const invalid = !!start && !!finish && finish < start;
  const guessed = (!book.savedStartedOn && !!book.startedOn) || (!book.savedFinishedOn && !!book.finishedOn);

  async function save() {
    setState("saving");
    setError("");
    try {
      await saveReadingDates(userId, book.id, start || null, finish || null);
      onSaved(book.id, start || null, finish || null);
      setState("saved");
    } catch (e) {
      setError((e as Error).message);
      setState("error");
    }
  }

  return (
    <li className="rounded-2xl bg-white/80 border border-[#0f172a]/[0.07] p-3 sm:p-4">
      <div className="flex items-center gap-3">
        <div className="w-10 shrink-0 aspect-[2/3] rounded-md overflow-hidden ring-1 ring-[#0f172a]/10">
          <ShelfCover src={book.cover} title={book.title} compact />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-classical font-semibold text-[#0f172a] leading-snug line-clamp-1">{book.title}</p>
          <p className="text-xs text-slate-500 truncate">
            {book.author ?? "Unknown author"}
            {book.pages ? ` · ${book.pages} pages` : ""}
          </p>
        </div>
        {start && finish && !invalid && (
          <span className="shrink-0 text-xs font-medium text-[#4a5c4b] bg-[#eef3ee] rounded-full px-2.5 py-1">
            {daysBetween(start, finish)} {daysBetween(start, finish) === 1 ? "day" : "days"}
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2.5 items-end">
        <label className="block">
          <span className="block text-xs font-medium text-slate-500 mb-1">Started</span>
          <input type="date" value={start} max={finish || today()} onChange={(e) => (setStart(e.target.value), setState("idle"))} className={dateClass} />
        </label>
        <label className="block">
          <span className="block text-xs font-medium text-slate-500 mb-1">Finished</span>
          <input type="date" value={finish} min={start || undefined} max={today()} onChange={(e) => (setFinish(e.target.value), setState("idle"))} className={dateClass} />
        </label>
        <Button
          variant={state === "saved" && !changed ? "outline" : "dark"}
          size="sm"
          onClick={save}
          loading={state === "saving"}
          disabled={invalid || state === "saving" || (!changed && !guessed) || (!start && !finish)}
          className="col-span-2 sm:col-span-1 h-11"
        >
          {state === "saved" && !changed ? "Saved ✓" : guessed && !changed ? "Confirm" : "Save"}
        </Button>
      </div>

      {guessed && state !== "saved" && (
        <p className="mt-2 text-[11px] text-[#a47a25]">We filled this in from your diary. If it looks right, tap Confirm.</p>
      )}
      {invalid && <p className="mt-2 text-xs text-[#a14e43]">The finish date can&apos;t be before the start.</p>}
      {error && (
        <p role="alert" className="mt-2 text-xs text-[#a14e43]">
          {error}
        </p>
      )}
    </li>
  );
}

export default function ReadingDatesSheet({
  open,
  onClose,
  userId,
  books,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  userId: string;
  books: ShelfBook[]; // finished books; the ones without dates come first
  onSaved: (bookId: string, startedOn: string | null, finishedOn: string | null) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  // Which books need dates is decided when the sheet opens, so a row you've
  // just saved stays in place (showing "Saved") instead of jumping away
  const [missingIds, setMissingIds] = useState<string[]>([]);
  useEffect(() => {
    if (!open) return;
    setShowAll(false);
    setMissingIds(books.filter((b) => !b.savedStartedOn || !b.savedFinishedOn).map((b) => b.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const missing = missingIds.map((id) => byId.get(id)).filter((b): b is ShelfBook => !!b);
  const list = showAll ? books : missing;

  return (
    <Modal open={open} onClose={onClose} labelledBy="reading-dates-title" size="lg">
      <div className="px-5 sm:px-8 pt-3 sm:pt-7 pb-4 border-b border-[#0f172a]/[0.06]">
        <div className="sm:hidden mx-auto mb-4 h-1 w-10 rounded-full bg-[#0f172a]/15" aria-hidden="true" />
        <ModalHeader
          id="reading-dates-title"
          title="Reading dates"
          description="When you started and finished each book. A rough date is fine, it just helps your pace stats."
          onClose={onClose}
        />
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-8 py-5">
        {list.length === 0 ? (
          <div className="py-10 text-center">
            <p className="font-classical text-xl text-[#0f172a]">Every finished book has its dates</p>
            <p className="mt-1 text-sm text-slate-500">Your pace stats are as accurate as they can be.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {list.map((b) => (
              <Row key={b.id} book={b} userId={userId} onSaved={onSaved} />
            ))}
          </ul>
        )}

        {books.length > missing.length && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className={`mt-5 text-sm font-medium text-slate-500 underline underline-offset-4 decoration-slate-300 hover:text-[#0f172a] rounded ${focusRing}`}
          >
            {showAll ? "Only books missing dates" : `Show all ${books.length} finished books`}
          </button>
        )}
      </div>
    </Modal>
  );
}
