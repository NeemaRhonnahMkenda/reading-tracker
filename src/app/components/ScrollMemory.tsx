"use client";

// src/app/components/ScrollMemory.tsx
// Remembers where you were on a list page (library, reading, shelves, diary)
// so a book page's back button can return you to the same spot.
//
// Put <ScrollMemory ready={!loading} /> anywhere in a list page. `ready` should
// turn true once the page's content has loaded, so there's something to scroll to.

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const SCROLL_KEY = (path: string) => `archive:scroll:${path}`;
const FROM_KEY = "archive:from"; // the last list page you were on
const RESTORE_KEY = "archive:restore"; // set when going back, read once on arrival
const LEFT_AT_KEY = "archive:left-at"; // when you last left a list page

// Friendly names for the back button
const PAGE_LABELS: [RegExp, string][] = [
  [/^\/library\/?$/, "My Library"],
  [/^\/reading/, "Reading"],
  [/^\/shelves/, "Shelves"],
  [/^\/diary/, "Diary"],
  [/^\/family/, "Family"],
  [/^\/games/, "Games"],
  [/^\/$/, "Home"],
];

export interface BackTarget {
  path: string; // pathname + search, e.g. "/library?view=grid"
  label: string; // "My Library"
  direct: boolean; // you came straight from that page, so browser history can take you back
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback; // storage blocked (private mode, embedded views)
  }
}

/** Where the back button on a detail page should go, or null if we don't know. */
export function readBackTarget(): BackTarget | null {
  return safe(() => {
    const raw = sessionStorage.getItem(FROM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { path?: string; label?: string };
    if (!parsed?.path?.startsWith("/")) return null;
    const leftAt = Number(sessionStorage.getItem(LEFT_AT_KEY)) || 0;
    return { path: parsed.path, label: parsed.label || "previous page", direct: Date.now() - leftAt < 10_000 };
  }, null);
}

/** Call right before navigating back, so the list page restores its scroll position. */
export function markRestore(path: string) {
  safe(() => sessionStorage.setItem(RESTORE_KEY, path), undefined);
}

function labelFor(pathname: string) {
  return PAGE_LABELS.find(([re]) => re.test(pathname))?.[1] ?? "previous page";
}

export default function ScrollMemory({ ready = true }: { ready?: boolean }) {
  const pathname = usePathname();

  // Record this page as "where you came from" and keep its scroll position up to date
  useEffect(() => {
    const path = window.location.pathname + window.location.search;
    safe(() => sessionStorage.setItem(FROM_KEY, JSON.stringify({ path, label: labelFor(window.location.pathname) })), undefined);

    let frame = 0;
    const save = () => safe(() => sessionStorage.setItem(SCROLL_KEY(path), String(Math.round(window.scrollY))), undefined);
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(save);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      safe(() => sessionStorage.setItem(LEFT_AT_KEY, String(Date.now())), undefined);
    };
  }, [pathname]);

  // Coming back from a book: once the content is in, jump to where you were
  useEffect(() => {
    if (!ready) return;
    const path = window.location.pathname + window.location.search;
    const pending = safe(() => sessionStorage.getItem(RESTORE_KEY), null);
    if (pending !== path) return;
    safe(() => sessionStorage.removeItem(RESTORE_KEY), undefined);

    const target = Number(safe(() => sessionStorage.getItem(SCROLL_KEY(path)), "0")) || 0;
    if (!target) return;

    // Images and lazy sections can still be growing the page; wait until it's tall enough (max ~1.5s)
    let tries = 0;
    let timer = 0;
    const attempt = () => {
      const tallEnough = document.documentElement.scrollHeight >= target + window.innerHeight - 4;
      if (tallEnough || tries >= 30) {
        window.scrollTo({ top: target, behavior: "instant" as ScrollBehavior });
        return;
      }
      tries += 1;
      timer = window.setTimeout(attempt, 50);
    };
    const frame = requestAnimationFrame(attempt);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [ready, pathname]);

  return null;
}
