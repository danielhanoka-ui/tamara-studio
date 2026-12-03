"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { HeartIcon, WhatsAppGlyph } from "@/components/ui/icons";
import { useWishlist } from "@/features/inquiry/list/useWishlist";
import { Logo } from "./Logo";
import { mainNav, menuNav, studioChatHref } from "./links";
import { isCurrent } from "./NavLink";
import "./site.css";

const MENU_ID = "site-menu";

/** Three lines that become a cross. Drawn, not a font glyph; hidden from assistive technology. */
function MenuMark({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="square" aria-hidden="true" focusable="false">
      {open ? (
        <path d="M5 5l14 14M19 5L5 19" />
      ) : (
        <path d="M3 6.5h18M3 12h18M3 17.5h18" />
      )}
    </svg>
  );
}

/** The saved-items count: a small dark block with paper figures. Its meaning is spoken from hidden text. */
function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <bdi aria-hidden="true" className="figures inline-block min-w-5 rounded-control bg-ink px-1 text-center text-micro leading-5 font-semibold text-paper">
      {n}
    </bdi>
  );
}

/**
 * Header (docs/design/00 section 6.1, docs/02 section 2.7). 4.75rem, sticky, transparent over the first band and
 * opaque paper with grain and one hairline once the page scrolls. From 75rem: the four sections as plain links
 * (the current one underlined), my list with its count, and the WhatsApp link at the inline end. Below 75rem the
 * sections collapse behind "תפריט", which opens a full-screen list; my list and WhatsApp stay beside it.
 *
 * The WhatsApp link in the bar is an outline, not the primary button: pages carry their own primary action
 * (the hero, the closing band, a product's sticky bar), and only one may be in view at a time.
 */
export function SiteHeader() {
  const pathname = usePathname() ?? "";
  const list = useWishlist();
  const count = list.hydrated ? list.items.length : 0;
  const countText = count ? ` (${count} פריטים)` : "";

  const [open, setOpen] = useState(false);
  // Solid until JavaScript has read the scroll position: never see-through over content (pitfall 14).
  // null until JavaScript has run; `data-hydrated` (which tests wait for before opening the menu) follows it.
  const [atTop, setAtTop] = useState<boolean | null>(null);
  const hydrated = atTop !== null;
  const [menuTop, setMenuTop] = useState(0);
  const headerRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const read = () => setAtTop(window.scrollY < 2);
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, []);

  const close = useCallback((focusButton = false) => {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  }, []);

  // While the menu is open: the page behind is inert and does not scroll; the menu closes at 75rem and wider.
  useEffect(() => {
    if (!open) return;
    const header = headerRef.current;
    const siblings = header?.parentElement ? Array.from(header.parentElement.children).filter((el) => el !== header && !el.hasAttribute("inert")) : [];
    siblings.forEach((el) => el.setAttribute("inert", ""));
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const wide = window.matchMedia("(min-width: 75rem)");
    const onWide = () => wide.matches && close();
    wide.addEventListener("change", onWide);
    panelRef.current?.querySelector<HTMLElement>("a[href]")?.focus();
    return () => {
      siblings.forEach((el) => el.removeAttribute("inert"));
      root.style.overflow = overflow;
      wide.removeEventListener("change", onWide);
    };
  }, [open, close]);

  const toggle = () => {
    if (!open) setMenuTop(Math.max(0, headerRef.current?.getBoundingClientRect().bottom ?? 0));
    setOpen((o) => !o);
  };

  // Keyboard: Escape closes; Tab cycles through the header and the open menu.
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
      return;
    }
    if (e.key !== "Tab" || !headerRef.current) return;
    const items = Array.from(headerRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")).filter((el) => el.offsetParent !== null);
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };

  const linkClass = "inline-flex min-h-12 items-center px-3 text-small font-medium text-fg no-underline decoration-1 underline-offset-[0.35em] hover:underline aria-[current=page]:underline aria-[current=page]:decoration-2";

  return (
    <header ref={headerRef} data-top={(atTop && !open) || undefined} data-hydrated={hydrated || undefined} onKeyDown={onKeyDown} className="site-header sticky top-0 z-30 isolate">
      {/* The opaque state's ground: paper with grain under its veil (the band surface), fading in on scroll. */}
      <div aria-hidden="true" data-ground="paper" data-texture="" data-edge-top="straight" data-edge-bottom="straight" className="site-header-ground ui-band band-paper" />

      <div className="relative z-10 mx-auto flex h-[var(--header-h)] max-w-[var(--container)] items-center gap-2 px-[var(--gutter)]">
        <Logo onClick={() => close()} />

        <nav aria-label="ראשי" className="ms-auto hidden items-center nav:flex">
          <ul className="flex items-center gap-1">
            {mainNav.map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={isCurrent(pathname, l.href) ? "page" : undefined} className={linkClass}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ms-auto flex items-center gap-1 nav:ms-4 nav:gap-3">
          <Link href="/list" aria-current={isCurrent(pathname, "/list") ? "page" : undefined} onClick={() => close()} className={cx(linkClass, "gap-2 max-nav:min-w-12 max-nav:justify-center max-nav:px-2")}>
            <HeartIcon size={22} filled={count > 0} className="nav:hidden" />
            <span className="max-nav:sr-only">הרשימה שלי</span>
            <Count n={count} />
            {countText ? <span className="sr-only">{countText}</span> : null}
          </Link>

          {/* Phones and tablets: the glyph alone, named. Computers: the outlined link with its words. */}
          <a href={studioChatHref} aria-label="וואטסאפ לתמרה" className="inline-flex size-12 items-center justify-center text-fg nav:hidden">
            <WhatsAppGlyph size={22} />
          </a>
          {/* Wrapped: the button's own inline-flex would otherwise override `hidden`. */}
          <span className="hidden nav:inline-flex">
            <a href={studioChatHref} className={buttonClasses({ variant: "secondary", size: "sm" })}>
              <WhatsAppGlyph size={20} className="shrink-0" />
              <span>וואטסאפ לתמרה</span>
            </a>
          </span>

          <button
            ref={buttonRef}
            type="button"
            aria-expanded={open}
            aria-controls={MENU_ID}
            onClick={toggle}
            className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-control px-2 text-small font-semibold text-fg nav:hidden"
          >
            <span className="max-[21rem]:sr-only">תפריט</span>
            <MenuMark open={open} />
          </button>
        </div>
      </div>

      {open ? (
        <div ref={panelRef} id={MENU_ID} className="band-paper fixed inset-x-0 bottom-0 overflow-y-auto overscroll-contain border-t border-line nav:hidden" style={{ top: menuTop }}>
          <nav aria-label="תפריט" className="mx-auto flex max-w-[var(--container)] flex-col gap-10 px-[var(--gutter)] pt-4 pb-12">
            <ul className="border-t border-line">
              {menuNav.map((l) => (
                <li key={l.href} className="border-b border-line">
                  <Link
                    href={l.href}
                    onClick={() => close()}
                    aria-current={isCurrent(pathname, l.href) ? "page" : undefined}
                    className="site-menu-link flex min-h-12 items-center py-3 font-display leading-[1.1] font-semibold text-fg no-underline decoration-2 underline-offset-[0.2em] hover:underline aria-[current=page]:underline"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
              <li className="border-b border-line">
                <Link
                  href="/list"
                  onClick={() => close()}
                  aria-current={isCurrent(pathname, "/list") ? "page" : undefined}
                  className="site-menu-link flex min-h-12 items-center gap-4 py-3 font-display leading-[1.1] font-semibold text-fg no-underline decoration-2 underline-offset-[0.2em] hover:underline aria-[current=page]:underline"
                >
                  <span>הרשימה שלי</span>
                  {count ? (
                    <bdi aria-hidden="true" className="figures font-body text-lead font-medium text-fg-2">
                      {count}
                    </bdi>
                  ) : null}
                  {countText ? <span className="sr-only">{countText}</span> : null}
                </Link>
              </li>
            </ul>
            <Button href={studioChatHref} variant="whatsapp" fullWidth className="stack:w-auto stack:self-start">
              וואטסאפ לתמרה
            </Button>
          </nav>
        </div>
      ) : null}

      {/* Without JavaScript the menu button does nothing, so the same destinations are plain links here. */}
      <noscript>
        <nav aria-label="תפריט" className="relative z-10 mx-auto max-w-[var(--container)] px-[var(--gutter)] pb-3 nav:hidden">
          <ul className="flex flex-wrap gap-x-4 border-t border-line pt-2">
            {menuNav.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-flex min-h-11 items-center text-small font-medium text-fg">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </noscript>
    </header>
  );
}
