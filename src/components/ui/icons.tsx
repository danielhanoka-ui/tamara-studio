import type { SVGProps } from "react";

/**
 * Inline icons. Decorative by default (aria-hidden); the control that holds an icon carries the text.
 * Directional icons (arrows, chevrons pointing "forward") carry `rtl:-scale-x-100` so they mirror in RTL.
 * Glyphs, checks and clocks never flip (docs/02 section 2.9).
 */
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 24, ...rest }: IconProps) {
  return { width: size, height: size, "aria-hidden": true, focusable: false, ...rest } as const;
}

/** The official WhatsApp glyph, drawn in currentColor. Never shown without its text label. */
export function WhatsAppGlyph(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...base(props)}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
    </svg>
  );
}

export function HeartIcon({ filled, ...props }: IconProps & { filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.75} strokeLinejoin="round" {...base(props)}>
      <path d="M12 20.3c-.3 0-.6-.1-.8-.3C6.4 15.9 3.2 13 3.2 9.3 3.2 6.6 5.3 4.6 7.8 4.6c1.6 0 3.1.8 4.2 2.2 1.1-1.4 2.6-2.2 4.2-2.2 2.5 0 4.6 2 4.6 4.7 0 3.7-3.2 6.6-8 10.7-.2.2-.5.3-.8.3Z" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" {...base(props)}>
      <path d="M5 12.5l4.2 4.2L19 7" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" {...base(props)}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/** Plus that becomes a minus: the vertical stroke is a separate path so CSS can fade it. */
export function PlusMinusIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" {...base(props)}>
      <path d="M5 12h14" />
      <path data-vertical d="M12 5v14" />
    </svg>
  );
}

/** Chevron pointing "forward" in reading order. Mirrors in RTL. */
export function ChevronForwardIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={`rtl:-scale-x-100 ${className ?? ""}`} {...base(props)}>
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" {...base(props)}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/* Six station icons for the status timeline, drawn in code. */

export function ReceivedIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" {...base(props)}>
      <path d="M4.5 6.5h15v11h-15z" />
      <path d="M4.8 7l7.2 6 7.2-6" />
    </svg>
  );
}

export function SketchIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" {...base(props)}>
      <path d="M15.5 4.5l4 4L9 19H5v-4z" />
      <path d="M13.5 6.5l4 4" />
    </svg>
  );
}

export function PourIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" {...base(props)}>
      <path d="M5 4.5h7l-1 3.5H6z" />
      <path d="M9 8c0 2.5 1.6 3.4 1.6 5.6" />
      <path d="M4 19.5c1.5-2.2 4.3-3.3 8-3.3s6.5 1.1 8 3.3z" />
    </svg>
  );
}

export function DryIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" {...base(props)}>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M6 18l1.4-1.4M16.6 7.4L18 6" />
    </svg>
  );
}

export function PackedIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" {...base(props)}>
      <path d="M4 8.5l8-4 8 4v8l-8 4-8-4z" />
      <path d="M4 8.5l8 4 8-4M12 12.5v8" />
    </svg>
  );
}

export function HomeIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" {...base(props)}>
      <path d="M4 11l8-6.5 8 6.5" />
      <path d="M6 9.5V19.5h12V9.5" />
      <path d="M10 19.5v-5h4v5" />
    </svg>
  );
}

/** A plus of two 1.5px strokes. In the accordion the whole mark turns 45 degrees into a cross when open. */
export function PlusIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="square" {...base(props)}>
      <path d="M12 4v16M4 12h16" />
    </svg>
  );
}

/* Notice and field marks (docs/design/00 section 6.13). Each is a shape, so the meaning never rests on colour. */

/** "i" in a circle: information. */
export function InfoMark(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} {...base({ size: 20, ...props })}>
      <circle cx="10" cy="10" r="8.25" />
      <path d="M10 8.5v6" strokeLinecap="square" />
      <circle cx="10" cy="5.75" r=".9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** A tick: done, all right. */
export function TickMark(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="square" {...base({ size: 20, ...props })}>
      <path d="M3.5 10.5l4 4 9-9.5" />
    </svg>
  );
}

/** A triangle carrying "!": a warning. Drawn as an outline so it reads on every ground. */
export function WarningMark(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" {...base({ size: 20, ...props })}>
      <path d="M10 2l8.5 15.5h-17z" />
      <path d="M10 7.5v4.75" strokeLinecap="square" />
      <circle cx="10" cy="14.6" r=".9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** A boxed cross: an error. */
export function ErrorMark(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} {...base({ size: 20, ...props })}>
      <rect x="1.75" y="1.75" width="16.5" height="16.5" />
      <path d="M6.5 6.5l7 7M13.5 6.5l-7 7" strokeLinecap="square" />
    </svg>
  );
}

/** A small circled "!", in front of a field's error message. */
export function CircledBangMark(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} {...base({ size: 18, ...props })}>
      <circle cx="10" cy="10" r="8.25" />
      <path d="M10 5.5v5.5" strokeLinecap="square" />
      <circle cx="10" cy="14.25" r=".9" fill="currentColor" stroke="none" />
    </svg>
  );
}
