"use client";

import { useState } from "react";
import clsx from "clsx";
import { initials } from "@/lib/format";

/** Driver headshot from OpenF1 with an initials fallback in the team colour. */
export function DriverAvatar({
  name,
  src,
  colour = "#3a3a43",
  size = 40,
  className,
}: {
  name: string;
  src: string | null;
  colour?: string;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const showImg = src && !failed;
  return (
    <span
      className={clsx("relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full ring-1 ring-white/10", className)}
      style={{ width: size, height: size, background: `linear-gradient(160deg, ${colour}cc, ${colour}33)` }}
    >
      {showImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          onError={() => setFailed(true)}
          className="size-full object-cover object-top"
        />
      ) : (
        <span className="font-display font-bold text-white/90" style={{ fontSize: size * 0.34 }} aria-hidden>
          {initials(name)}
        </span>
      )}
    </span>
  );
}

/** Team logo (formula1.com asset when available) with a coloured monogram fallback. */
export function TeamBadge({
  name,
  logoUrl,
  colour,
  size = 32,
  className,
}: {
  name: string;
  logoUrl: string | null;
  colour: string;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const showImg = logoUrl && !failed;
  return (
    <span
      className={clsx("inline-grid shrink-0 place-items-center overflow-hidden rounded-lg", className)}
      style={{ width: size, height: size, background: showImg ? "#ffffff0d" : colour, boxShadow: `inset 0 0 0 1px ${colour}66` }}
      title={name}
    >
      {showImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt={`${name} logo`} width={size} height={size} loading="lazy" onError={() => setFailed(true)} className="size-[78%] object-contain" />
      ) : (
        <span className="font-display font-black text-white drop-shadow" style={{ fontSize: size * 0.36 }} aria-hidden>
          {initials(name.replace(/F1 Team|Racing|Team/gi, ""))}
        </span>
      )}
    </span>
  );
}
