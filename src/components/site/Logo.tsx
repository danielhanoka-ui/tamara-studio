import Link from "next/link";
import { cx } from "@/components/ui/cx";

/**
 * Text logo until the approved logo file arrives: "תמרה" in the display serif, the Latin line small beneath it.
 * Colours follow the ground, so the same logo sits on the paper header and the dark footer.
 */
export function Logo({ className, onClick }: { className?: string; onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} className={cx("inline-flex min-h-12 shrink-0 flex-col justify-center leading-none text-fg no-underline", className)}>
      <span className="font-display text-[1.75rem] leading-none font-extrabold">תמרה</span>
      <bdi dir="ltr" className="mt-1 text-micro leading-none font-medium text-fg-2">
        epoxy · design studio
      </bdi>
    </Link>
  );
}
