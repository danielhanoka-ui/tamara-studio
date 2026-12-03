import type { Material } from "@/core/schemas";
import { cx } from "./cx";
import { CheckIcon } from "./icons";

export type ColorDropProps = {
  /** Colour from the materials board (`Material.color`). Data, not a design token. */
  color: string;
  kind?: Material["kind"];
  /** Diameter in px. 44 in the swatch group; larger for previews. */
  size?: number;
  /** An outline in the ground's text colour and a check mark. */
  selected?: boolean;
  /**
   * Formerly played a "pour" spread when `color` changed. Kept for compatibility: the drop now simply shows the
   * new colour, because only the four print motions are allowed (docs/02 section 2.9).
   */
  pour?: boolean;
  className?: string;
};

/* An epoxy drop seen from above: slightly irregular, like a real pour. */
const DROP = "M24 3.5c7.6 0 14.9 4.2 18 11.1 2.9 6.6 1.6 14.6-3.3 19.9-4.6 5-11.6 7.9-18.4 6.9-6.6-.9-12.5-5.5-14.8-11.8C3 23.3 4.4 15.6 9.1 10.4 12.6 6.3 18.1 3.5 24 3.5Z";

/* The material's own surface (metallic streaks, glitter, leaf flakes), drawn in the paper colour. It tells the
   materials apart; it is not a gloss effect. */
function Sheen({ kind }: { kind: Material["kind"] }) {
  if (kind === "metallic")
    return (
      <g className="stroke-paper" fill="none" strokeLinecap="round">
        <path d="M11 30c6-10 14-17 25-20" strokeOpacity=".5" strokeWidth="3" />
        <path d="M17 35c5-7 11-12 19-15" strokeOpacity=".3" strokeWidth="2" />
      </g>
    );
  if (kind === "glitter")
    return (
      <g className="fill-paper" fillOpacity=".75">
        {[
          [15, 18, 1.1],
          [22, 12, 0.8],
          [30, 17, 1.2],
          [34, 26, 0.9],
          [19, 28, 1],
          [27, 33, 1.1],
          [12, 25, 0.7],
          [25, 23, 0.8],
        ].map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
      </g>
    );
  if (kind === "leaf")
    return (
      <g className="fill-paper" fillOpacity=".55">
        <path d="M14 16l6-2 2 5-5 3z" />
        <path d="M27 24l7-1 1 5-6 2z" />
        <path d="M18 30l4-1 2 3-4 2z" />
      </g>
    );
  return null;
}

/**
 * A tinted epoxy drop. Swatches stay round: they are small marks for a real material (docs/02 section 2.7). No
 * shadow; selection is an outline and a check mark. Purely visual: always paired with the colour's name in text.
 */
export function ColorDrop({ color, kind = "pigment", size = 44, selected, pour, className }: ColorDropProps) {
  return (
    <span
      aria-hidden="true"
      className={cx("relative inline-flex shrink-0 items-center justify-center rounded-full", selected && "outline-2 outline-offset-2 outline-fg outline-solid", className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 48 48" width={size} height={size} focusable="false">
        <path key={pour ? color : undefined} d={DROP} fill={color} />
        <Sheen kind={kind} />
        {/* A thin key line in the ground's text colour, so a pale colour still has an edge on paper. */}
        <path d={DROP} fill="none" className="stroke-fg" strokeOpacity=".35" strokeWidth="1" />
      </svg>
      {selected ? (
        <span className="absolute -bottom-1 -end-1 inline-flex size-5 items-center justify-center rounded-full border-2 border-band bg-fg text-band">
          <CheckIcon size={13} />
        </span>
      ) : null}
    </span>
  );
}
