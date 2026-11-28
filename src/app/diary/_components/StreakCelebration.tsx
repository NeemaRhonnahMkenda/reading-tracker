"use client";

// src/app/diary/_components/StreakCelebration.tsx
// Shown after your first reading session of the day: the streak ticks up,
// milestone days get their own message, and a progress bar shows the next one.

import { useEffect, useMemo, useState } from "react";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { DayStat } from "../../../lib/reading";
import StreakFlame from "./StreakFlame";
import WeekStrip from "./WeekStrip";

const MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365, 500, 730, 1000];

const MILESTONE_COPY: Record<number, { title: string; line: string }> = {
  3: { title: "Three days in a row", line: "The hardest part of a habit is starting it. You're past that now." },
  7: { title: "A full week of reading", line: "Seven days, seven sessions. That's a real habit taking shape." },
  14: { title: "Two weeks strong", line: "Reading has found its place in your days." },
  21: { title: "Three weeks running", line: "They say it takes 21 days to build a habit. You've done it." },
  30: { title: "A whole month of reading", line: "Thirty days without missing one. That deserves a moment." },
  50: { title: "Fifty days", line: "Fifty days of turning pages. Keep that shelf growing." },
  75: { title: "Seventy-five days", line: "Most people never get this far. You have." },
  100: { title: "One hundred days", line: "A hundred days of reading. Truly remarkable." },
  365: { title: "A full year of reading", line: "Every single day for a year. What a story." },
};

// Everyday messages, picked by the streak so the same day always reads the same
const EVERYDAY = [
  "Another chapter in your reading habit.",
  "Steady pages, every day. That's how books get finished.",
  "Your future self will thank you for this.",
  "A little reading every day adds up to a lot of books.",
  "The shelf is filling up, one day at a time.",
];

function copyFor(streak: number) {
  if (streak <= 1) return { title: "Day one", line: "Every long streak starts with a single session. Come back tomorrow to make it two." };
  if (streak === 2) return { title: "Two days running", line: "You came back, and that's how habits are built." };
  if (MILESTONE_COPY[streak]) return MILESTONE_COPY[streak];
  if (MILESTONES.includes(streak)) return { title: `${streak} days in a row`, line: "Another milestone on your reading journey." };
  if (streak % 7 === 0) return { title: `${streak / 7} weeks without a gap`, line: EVERYDAY[streak % EVERYDAY.length] };
  return { title: `${streak} days and counting`, line: EVERYDAY[streak % EVERYDAY.length] };
}

export default function StreakCelebration({
  open,
  streak,
  goalMet,
  days,
  today,
  onClose,
}: {
  open: boolean;
  streak: number;
  goalMet: boolean;
  days: DayStat[];
  today: string;
  onClose: () => void;
}) {
  const [shown, setShown] = useState(Math.max(streak - 1, 0));
  const [filled, setFilled] = useState(false);

  // Count up from yesterday's streak, then fill the progress bar
  useEffect(() => {
    if (!open) return;
    setShown(Math.max(streak - 1, 0));
    setFilled(false);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = window.setTimeout(() => setShown(streak), reduce ? 0 : 650);
    const bar = window.setTimeout(() => setFilled(true), reduce ? 0 : 900);
    return () => {
      window.clearTimeout(tick);
      window.clearTimeout(bar);
    };
  }, [open, streak]);

  const { title, line } = copyFor(streak);
  const isMilestone = streak > 2 && (MILESTONES.includes(streak) || streak % 7 === 0);

  // Progress from the last milestone to the next one
  const progress = useMemo(() => {
    const next = MILESTONES.find((m) => m > streak) ?? Math.ceil((streak + 1) / 100) * 100;
    const prev = [...MILESTONES].reverse().find((m) => m <= streak) ?? 0;
    const pct = Math.round(((streak - prev) / Math.max(1, next - prev)) * 100);
    return { next, left: next - streak, pct };
  }, [streak]);

  return (
    <Modal open={open} onClose={onClose} labelledBy="celebration-title" size="sm">
      <div className="relative overflow-hidden overflow-y-auto">
        {/* Warm glow behind the flame */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_at_50%_35%,rgba(232,200,115,0.35),rgba(232,200,115,0)_65%)]" />

        <div className="relative px-6 pt-10 pb-7 sm:px-10 text-center">
          {/* Flame, with sparks on milestone days */}
          <div className="relative mx-auto w-fit">
            <StreakFlame lit size={92} className="celebrate-rise" />
            {isMilestone &&
              [
                ["-left-6 top-3", "0ms"],
                ["-right-5 top-1", "120ms"],
                ["-left-3 bottom-4", "240ms"],
                ["-right-7 bottom-6", "60ms"],
                ["left-1/2 -top-4", "180ms"],
              ].map(([pos, delay]) => (
                <span
                  key={pos}
                  aria-hidden="true"
                  className={`celebrate-spark absolute ${pos} w-2 h-2 rounded-full bg-[#e8c873]`}
                  style={{ animationDelay: delay }}
                />
              ))}
          </div>

          {/* The number */}
          <div className="mt-3" aria-hidden="true">
            <span key={shown} className="celebrate-tick inline-block font-classical font-semibold text-[5.5rem] leading-none text-[#0f172a] tabular-nums">
              {shown}
            </span>
            <p className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fbf3df] text-[#8a6a22] text-xs font-semibold tracking-wide uppercase">
              {streak === 1 ? "Day streak" : "Days in a row"}
            </p>
          </div>

          {/* Message */}
          <h2 id="celebration-title" className="mt-6 font-classical text-[1.9rem] leading-tight font-semibold text-[#0f172a]">
            {title}
            <span className="sr-only">. Your reading streak is {streak} {streak === 1 ? "day" : "days"}.</span>
          </h2>
          <p className="mt-2 text-[15px] text-slate-600 font-light leading-7 max-w-[19rem] mx-auto">{line}</p>

          {/* This week + next milestone */}
          <div className="mt-6 rounded-2xl bg-white/70 border border-[#0f172a]/[0.07] p-4 text-left">
            <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-slate-400 mb-3">This week</p>
            <WeekStrip days={days} today={today} />

            <div className="mt-4 pt-4 border-t border-[#0f172a]/[0.06]">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-slate-600">
                  {progress.left === 1 ? (
                    <>
                      <span className="font-semibold text-[#0f172a]">Tomorrow</span> you reach {progress.next} days
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-[#0f172a]">{progress.left} more days</span> to {progress.next}
                    </>
                  )}
                </span>
                <span className="text-xs text-slate-400 tabular-nums">
                  {streak}/{progress.next}
                </span>
              </div>
              <div
                className="mt-2 h-2 rounded-full bg-[#0f172a]/[0.06] overflow-hidden"
                role="progressbar"
                aria-label={`Progress to a ${progress.next}-day streak`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress.pct}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#c69a3d] to-[#e8c873] transition-[width] duration-700 ease-out"
                  style={{ width: `${filled ? Math.max(progress.pct, 6) : 0}%` }}
                />
              </div>
            </div>
          </div>

          <Button variant="primary" size="lg" fullWidth className="mt-7" onClick={onClose} autoFocus>
            {streak === 1 ? "See you tomorrow" : "Back to my diary"}
          </Button>
        </div>
      </div>

      <style>{`
        @keyframes celebrate-rise { from { transform: translateY(14px) scale(.8); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes celebrate-tick { from { transform: translateY(40%); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes celebrate-spark { 0% { transform: scale(0); opacity: 0 } 40% { transform: scale(1.3); opacity: 1 } 100% { transform: scale(.4) translateY(-14px); opacity: 0 } }
        .celebrate-rise { animation: celebrate-rise 650ms cubic-bezier(.2,.8,.2,1) both; }
        .celebrate-tick { animation: celebrate-tick 420ms cubic-bezier(.2,.8,.2,1) both; }
        .celebrate-spark { animation: celebrate-spark 1.4s ease-out 2 both; }
        @media (prefers-reduced-motion: reduce) {
          .celebrate-rise, .celebrate-tick, .celebrate-spark { animation: none; }
          .celebrate-spark { display: none; }
        }
      `}</style>
    </Modal>
  );
}