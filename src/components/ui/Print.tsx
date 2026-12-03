import type { CSSProperties } from "react";
import { cx } from "./cx";
import { ornamentSrc, type OrnamentName } from "./Ornaments";
import "./ui.css";

export type PrintLayers = {
  /** The body of the subject, in the action ink (a single-colour transparent image). */
  tone?: string;
  /** Optional second colour, in the ground ink. */
  color?: string;
  /** The drawing: outline, cut lines, hatching, a short ground line, in the dark ink. */
  key?: string;
};

export type PrintProps = {
  /** One label for the whole picture, e.g. "איור: טיפת שרף". Begin with "איור:" for anything drawn. */
  label: string;
  /** Intrinsic size shared by every layer; also sets the aspect ratio. */
  width: number;
  height: number;
  /**
   * Derived print: up to three single-colour layers of identical size. Prints are derived only from real
   * photographs, so this stays unused until there are some (docs/02 section 2.2).
   */
  layers?: PrintLayers;
  /**
   * Ornament print, made in code from SVG masks: the tone layer is the ornament filled with the action ink; the key
   * layer is the same mask cut against itself off register, leaving a thin edge of dark ink. `keyOrnament` uses a
   * different mask for the key layer instead.
   */
  ornament?: OrnamentName;
  keyOrnament?: OrnamentName;
  /** Only the key layer: the one form allowed on the action band, and only for an open outline. */
  keyOnly?: boolean;
  /** Reveal the layers as the print scrolls in (only with motion allowed and scroll timelines supported). */
  pull?: boolean;
  /** Width utility for the wrapper. Prints are small to medium; never full-bleed. */
  className?: string;
};

/**
 * A print: single-colour layers stacked exactly and multiplied onto the ground (light grounds only). The wrapper is
 * `role="img"` with one label and carries NO transform, opacity, z-index, filter, isolation or mask, which would
 * break the blend. Rotate or mirror the layers' images themselves if you must, never the wrapper.
 */
export function Print({ label, width, height, layers, ornament, keyOrnament, keyOnly, pull, className }: PrintProps) {
  const box: CSSProperties = { aspectRatio: `${width} / ${height}` };
  const mask = (name: OrnamentName): CSSProperties => ({ ["--ui-mask" as string]: `url("${ornamentSrc(name)}")` });
  const ornamentLayers = ornament
    ? [
        !keyOnly && (
          <div key="tone" className="ui-print-layer" data-layer="tone">
            <div className="ui-print-ink bg-rose" style={mask(ornament)} />
          </div>
        ),
        <div key="key" className="ui-print-layer" data-layer="key">
          <div className="ui-print-ink bg-ink" data-cut={keyOrnament ? undefined : true} style={mask(keyOrnament ?? ornament)} />
        </div>,
      ]
    : null;
  const imageLayers = layers
    ? (["tone", "color", "key"] as const)
        .filter((k) => layers[k] && !(keyOnly && k !== "key"))
        .map((k) => (
          <div key={k} className="ui-print-layer" data-layer={k}>
            {/* eslint-disable-next-line @next/next/no-img-element -- single-colour layers must not be re-encoded */}
            <img src={layers[k]} alt="" width={width} height={height} loading="lazy" decoding="async" />
          </div>
        ))
    : null;
  if (!ornamentLayers && (!imageLayers || imageLayers.length === 0)) return null;
  return (
    <div role="img" aria-label={label} data-pull={pull || undefined} className={cx("ui-print", className)} style={box}>
      {imageLayers}
      {ornamentLayers}
    </div>
  );
}
