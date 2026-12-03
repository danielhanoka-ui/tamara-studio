import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import { WhatsAppGlyph } from "./icons";
import "./ui.css";

/**
 * primary: the two-layer print (an outline in the ground's key colour, the action-colour block 3px off register).
 * secondary: the outline alone; fills with the text colour on hover.
 * ghost: an underlined word.
 * whatsapp: the primary button with the WhatsApp glyph and the full wording. There is no green.
 */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "whatsapp";
/** md 50px (default), lg 60px, sm 44px. */
export type ButtonSize = "md" | "sm" | "lg";

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Full width. A primary button is made narrower by the register offset so its block never overflows. */
  fullWidth?: boolean;
  /** Optional icon before the text. Ignored for the WhatsApp variant, which always shows its glyph. */
  icon?: ReactNode;
  className?: string;
  /** For the WhatsApp variant the text is mandatory in spirit: it defaults to the standard wording. */
  children?: ReactNode;
};

export type ButtonAsButtonProps = CommonProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };

export type ButtonAsLinkProps = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children" | "href"> & {
    href: string;
    /** Render a plain <a> instead of next/link. Automatic for absolute URLs (wa.me, whatsapp://). */
    external?: boolean;
  };

export type ButtonProps = ButtonAsButtonProps | ButtonAsLinkProps;

export const WHATSAPP_DEFAULT_LABEL = "לשאול את תמרה בוואטסאפ";

const variants: Record<ButtonVariant, string> = {
  // Colours, the outline and the register live in ui.css (.ui-btn-primary): they follow the band.
  primary: "ui-btn-primary px-6",
  whatsapp: "ui-btn-primary px-6",
  secondary: "ui-btn-secondary border-[1.5px] border-outline bg-transparent px-6 text-fg hover:bg-fg hover:text-band active:bg-fg active:text-band",
  ghost: "min-w-11 bg-transparent px-1 text-fg underline decoration-1 underline-offset-[0.3em] hover:decoration-2",
};

const sizes: Record<ButtonSize, string> = {
  md: "min-h-[var(--control-h)]",
  lg: "min-h-15 px-8",
  sm: "min-h-11 px-4",
};

export function buttonClasses({ variant = "primary", size = "md", fullWidth, className }: Pick<CommonProps, "variant" | "size" | "fullWidth" | "className">) {
  const primary = variant === "primary" || variant === "whatsapp";
  return cx(
    "inline-flex cursor-pointer select-none items-center justify-center gap-2.5 rounded-control font-body text-body font-semibold leading-tight",
    variant !== "ghost" && "no-underline",
    "aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50 disabled:cursor-not-allowed disabled:opacity-50",
    variants[variant],
    sizes[size],
    fullWidth && (primary ? "w-[calc(100%-var(--register))]" : "w-full"),
    className,
  );
}

function isAbsolute(href: string) {
  return /^[a-z][a-z0-9+.-]*:/i.test(href);
}

/** The one button of the site. Renders a <button>, or a link when `href` is given. Works on every band unchanged. */
export function Button(props: ButtonProps) {
  const { variant = "primary", size = "md", fullWidth, icon, className, children, ...rest } = props;
  const classes = buttonClasses({ variant, size, fullWidth, className });
  const content =
    variant === "whatsapp" ? (
      <>
        <WhatsAppGlyph size={22} className="shrink-0" />
        <span>{children ?? WHATSAPP_DEFAULT_LABEL}</span>
      </>
    ) : (
      <>
        {icon ? <span className="inline-flex shrink-0">{icon}</span> : null}
        <span>{children}</span>
      </>
    );

  if (rest.href !== undefined) {
    const { href, external, ...anchor } = rest as Omit<ButtonAsLinkProps, keyof CommonProps>;
    if (external || isAbsolute(href)) {
      return (
        <a href={href} className={classes} {...anchor}>
          {content}
        </a>
      );
    }
    return (
      <Link href={href} className={classes} {...anchor}>
        {content}
      </Link>
    );
  }

  const { type = "button", ...button } = rest as Omit<ButtonAsButtonProps, keyof CommonProps>;
  return (
    <button type={type} className={classes} {...button}>
      {content}
    </button>
  );
}
