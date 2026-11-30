// src/app/reading/_components/TopAuthors.tsx
// Authors you've finished more than one book by: your most-read author up
// top, the rest ranked below, and a short summary pinned to the bottom so the
// card fills its space evenly however many authors there are.

function initials(name: string) {
  const parts = name.replace(/[^\p{L}\s'-]/gu, "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

// Segment colours for the share bar, in rank order
const SHARE_COLOURS = ["bg-[#c69a3d]", "bg-[#7a947c]", "bg-[#9a86b9]", "bg-[#a9bfaa]/70", "bg-[#e8c873]/60"];

const books = (n: number) => `${n} ${n === 1 ? "book" : "books"}`;

export default function TopAuthors({ authors }: { authors: { author: string; count: number }[] }) {
  const max = Math.max(1, ...authors.map((a) => a.count));
  const [top, ...rest] = authors;
  const tiedTop = authors.filter((a) => a.count === top?.count).length > 1;
  const totalBooks = authors.reduce((n, a) => n + a.count, 0);

  return (
    <section
      aria-labelledby="top-authors-title"
      className="relative h-full min-w-0 w-full overflow-hidden rounded-[1.6rem] bg-[#0f172a] text-[#fdfaf3] shadow-[0_20px_50px_rgba(15,23,42,0.18)] p-5 sm:p-6 lg:p-7 flex flex-col"
    >
      {/* Glows stay inside the card (overflow-hidden) so they can't widen the page */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-[#7a947c]/25 blur-2xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-12 -bottom-12 w-36 h-36 rounded-full bg-[#9a86b9]/15 blur-2xl" />

      <p className="relative text-xs font-medium tracking-[0.18em] uppercase text-[#a9bfaa]">Favourites</p>
      <h3 id="top-authors-title" className="relative mt-1 font-classical text-xl sm:text-2xl font-semibold leading-snug break-words">
        Authors you return to
      </h3>

      {!top ? (
        <div className="relative mt-5 flex-1 min-h-[10rem] flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-5 py-6">
          <div className="flex -space-x-2" aria-hidden="true">
            {["bg-[#c69a3d]/70", "bg-[#7a947c]/70", "bg-[#9a86b9]/70"].map((c) => (
              <span key={c} className={`w-8 h-8 rounded-full ring-2 ring-[#0f172a] ${c}`} />
            ))}
          </div>
          <p className="mt-3 font-classical text-lg">No repeat authors yet</p>
          <p className="mt-1 max-w-[16rem] text-sm text-[#fdfaf3]/60 font-light leading-6">
            Finish two books by the same author and they&apos;ll show up here.
          </p>
        </div>
      ) : (
        <>
          {/* ---------- Most-read author ---------- */}
          <div className="relative mt-5 rounded-2xl bg-gradient-to-br from-[#c69a3d]/20 to-[#c69a3d]/[0.06] border border-[#c69a3d]/25 p-4 flex items-center gap-4">
            <span
              aria-hidden="true"
              className="shrink-0 w-14 h-14 rounded-full bg-[#c69a3d] text-[#0f172a] flex items-center justify-center font-classical text-xl font-semibold shadow-[0_8px_20px_rgba(198,154,61,0.35)]"
            >
              {initials(top.author)}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#e8c873]">
                {tiedTop ? "Tied for most read" : "Most read"}
              </p>
              <p className="mt-0.5 font-classical text-xl leading-snug break-words line-clamp-2" title={top.author}>
                {top.author}
              </p>
              <p className="mt-0.5 text-xs text-[#fdfaf3]/60">{books(top.count)} finished</p>
            </div>
          </div>

          {/* ---------- The rest ---------- */}
          {rest.length > 0 ? (
            <ol start={2} className="relative mt-4 divide-y divide-white/[0.07]">
              {rest.map((a, i) => (
                <li key={a.author} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-3 py-3 first:pt-1 last:pb-0">
                  <span aria-hidden="true" className="w-7 h-7 rounded-full bg-white/[0.08] flex items-center justify-center font-classical text-xs text-[#fdfaf3]/70">
                    {i + 2}
                  </span>

                  {/* Long names wrap onto a second line instead of pushing the count off-screen */}
                  <div className="min-w-0">
                    <p className="text-[15px] leading-snug break-words line-clamp-2" title={a.author}>
                      {a.author}
                    </p>
                    <div className="mt-1.5 h-1 rounded-full bg-white/10 overflow-hidden" aria-hidden="true">
                      <div className="h-full rounded-full bg-[#7a947c]" style={{ width: `${(a.count / max) * 100}%` }} />
                    </div>
                  </div>

                  <span className="text-xs text-[#fdfaf3]/70 whitespace-nowrap tabular-nums">{books(a.count)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="relative mt-4 text-sm text-[#fdfaf3]/55 font-light leading-6">
              Finish two books by another author and they&apos;ll join the list.
            </p>
          )}

          {/* ---------- Summary, pinned to the bottom ---------- */}
          <div className="relative mt-auto pt-5">
            <div className="rounded-2xl bg-white/[0.06] px-4 py-3.5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs text-[#fdfaf3]/65 leading-5">
                  {authors.length === 1 ? "Books by your repeat author" : `Books by your ${authors.length} repeat authors`}
                </p>
                <span className="shrink-0 font-classical text-2xl leading-none tabular-nums">{totalBooks}</span>
              </div>

              {/* How those books split between authors */}
              {authors.length > 1 && (
                <>
                  <div className="mt-3 flex h-2 gap-0.5 rounded-full overflow-hidden" aria-hidden="true">
                    {authors.slice(0, SHARE_COLOURS.length).map((a, i) => (
                      <span key={a.author} className={SHARE_COLOURS[i]} style={{ flexGrow: a.count }} />
                    ))}
                    {authors.length > SHARE_COLOURS.length && (
                      <span className="bg-white/20" style={{ flexGrow: authors.slice(SHARE_COLOURS.length).reduce((n, a) => n + a.count, 0) }} />
                    )}
                  </div>
                  <p className="mt-2 text-[11px] text-[#fdfaf3]/50">
                    {top.author} makes up {Math.round((top.count / totalBooks) * 100)}% of them.
                  </p>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}