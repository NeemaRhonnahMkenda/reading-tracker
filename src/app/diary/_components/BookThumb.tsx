"use client";

// src/app/diary/_components/BookThumb.tsx
// Small cover with the navy placeholder used across the site.

import { useState } from "react";

export default function BookThumb({
  title,
  coverUrl,
  className = "w-12 h-[72px]",
}: {
  title: string;
  coverUrl: string | null;
  className?: string;
}) {
  // Remember which link failed, not just "it failed": when the link changes
  // (a fresh signed URL, an edited entry) the new one gets its own chance
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = !!coverUrl && coverUrl !== failedUrl;

  return (
    <span className={`relative shrink-0 rounded-lg overflow-hidden bg-[#0f172a] text-[#fdfaf3] flex items-end p-1.5 shadow-md ${className}`}>
      <span className="font-classical text-sm leading-none opacity-60" aria-hidden="true">
        {title.charAt(0)}
      </span>
      {showImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={coverUrl} // a new link gets a new <img>, so nothing carries over
          src={coverUrl}
          alt=""
          decoding="async"
          onError={() => setFailedUrl(coverUrl)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
    </span>
  );
}