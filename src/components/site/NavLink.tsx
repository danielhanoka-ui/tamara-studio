"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** True when `href` is the current page or a section the current page belongs to. */
export function isCurrent(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/shop") return pathname === "/shop" || pathname.startsWith("/c/") || pathname.startsWith("/p/");
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** A navigation link that marks itself with aria-current="page" (styled through the `aria-[current=page]:` variant). */
export function NavLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const pathname = usePathname() ?? "";
  return (
    <Link href={href} aria-current={isCurrent(pathname, href) ? "page" : undefined} className={className}>
      {children}
    </Link>
  );
}
