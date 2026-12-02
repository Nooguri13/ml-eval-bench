import type { ReactNode } from "react";
import type { Segment } from "../types";

export function PageHeader({
  kicker,
  title,
  lede,
}: {
  kicker: string;
  title: string;
  lede: string;
}) {
  return (
    <header className="mb-8 max-w-3xl">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">{kicker}</p>
      <h1 className="mt-2 font-serif text-[2.5rem] leading-[1.05] text-ink md:text-5xl">{title}</h1>
      <p className="mt-3 text-[15px] leading-6 text-muted">{lede}</p>
    </header>
  );
}

const pillClass = {
  pass: "bg-pass/10 text-pass",
  fail: "bg-fail/10 text-fail",
  warn: "bg-warn/15 text-warn",
  ink: "bg-ink/5 text-ink",
} as const;

export function Pill({
  tone,
  children,
}: {
  tone: keyof typeof pillClass;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-sm px-2 py-1 font-mono text-[11px] uppercase tracking-wider ${pillClass[tone]}`}
    >
      {children}
    </span>
  );
}

export function Meter({ value, tone }: { value: number; tone: "pass" | "fail" | "ink" }) {
  const width = `${Math.max(0, Math.min(100, Math.round(value * 100)))}%`;
  const bar = tone === "pass" ? "bg-pass" : tone === "fail" ? "bg-fail" : "bg-ink";
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
      <div className={`h-full ${bar}`} style={{ width }} />
    </div>
  );
}

export function Segments({ segments }: { segments: Segment[] }) {
  return (
    <p className="text-[15.5px] leading-7 text-ink">
      {segments.map((segment, index) => {
        const className = segment.mark === "bad" ? "mark-bad" : segment.mark === "cite" ? "mark-cite" : undefined;
        return (
          <span key={index} className={className}>
            {segment.text}
          </span>
        );
      })}
    </p>
  );
}

export function Vernier({ className = "" }: { className?: string }) {
  const ticks = Array.from({ length: 21 }, (_, index) => index);
  return (
    <svg viewBox="0 0 128 18" className={className} aria-hidden>
      {ticks.map((tick) => (
        <line
          key={tick}
          x1={4 + tick * 6}
          y1={tick % 5 === 0 ? 2 : 7}
          x2={4 + tick * 6}
          y2={16}
          stroke="currentColor"
          strokeWidth={tick % 5 === 0 ? 1.4 : 0.8}
        />
      ))}
      <rect x="58" y="1" width="3" height="16" fill="#c24e24" />
    </svg>
  );
}

export function Empty({ title, href, label }: { title: string; href: string; label: string }) {
  return (
    <div className="border border-line bg-paper px-5 py-8">
      <p className="font-serif text-2xl">{title}</p>
      <a className="mt-4 inline-block text-sm underline decoration-line underline-offset-4" href={href}>
        {label}
      </a>
    </div>
  );
}

export function formatScore(value: number): string {
  return value.toFixed(2);
}
