import Link from "next/link";
import { Band } from "@/components/ui/Band";
import { WhatsAppGlyph } from "@/components/ui/icons";
import { MarksStrip } from "@/components/ui/Ornaments";
import { Statement } from "@/components/ui/Typography";
import type { Settings } from "@/core/schemas";
import { site } from "@/core/site";
import { PrivacySettingsButton } from "@/features/consent/PrivacySettingsButton";
import { footerLinks, legalLinks, studioChatHref } from "./links";
import { Logo } from "./Logo";

const heading = "font-body text-small font-medium text-fg-2";
// Plain links, underlined at reduced strength, full on hover. The focus ring is the dark band's (rose).
const link = "inline-flex min-h-11 items-center text-small text-fg underline decoration-line-strong decoration-1 underline-offset-[0.25em] hover:decoration-fg";

/**
 * The colophon (docs/design/00 section 6.19): a dark band. One statement about the studio in the display serif,
 * the logo beside it, one strip of marks, plain link columns, the business details from settings, the privacy
 * settings and the legal line. Columns wrap at 13rem, so phones get two short columns rather than a tall stack.
 */
export function SiteFooter({ settings }: { settings: Settings }) {
  const { business, social } = settings;
  const socials = [
    social.instagram ? { href: social.instagram, label: "אינסטגרם" } : null,
    social.tiktok ? { href: social.tiktok, label: "טיקטוק" } : null,
  ].filter((x): x is { href: string; label: string } => x !== null);
  const hasBusiness = Boolean(business.legalName || business.taxId || business.postalAddress);

  return (
    <Band as="footer" ground="dark" edgeBottom="straight" className="pt-[clamp(4rem,8vw,7rem)] pb-8">
      <div className="mx-auto max-w-[var(--container)]">
        <div className="grid gap-x-[var(--gutter)] gap-y-6 main:grid-cols-12 main:items-end">
          <div className="main:col-span-8">
            <Statement as="p" small className="max-w-[14em]">
              כל פריט נוצק ביד בסטודיו שלי ב{site.city}.
            </Statement>
            <p className="mt-4 max-w-[34em] text-lead text-fg-2">איסוף בתיאום, או משלוח לכל הארץ.</p>
          </div>
          <div className="flex flex-col items-start gap-2 main:col-span-4 main:items-end main:text-end">
            <Logo />
            <p className="font-display text-lead text-fg-2">{site.tagline}</p>
          </div>
        </div>

        <MarksStrip className="mt-10 mb-8 main:mt-14" />

        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-x-[var(--gutter)] gap-y-8">
          <nav aria-label="באתר">
            <h2 className={heading}>באתר</h2>
            <ul className="mt-2 grid grid-cols-2 gap-x-6">
              {footerLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={link}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className={heading}>יצירת קשר</h2>
            <ul className="mt-2">
              <li>
                <a href={studioChatHref} className={`${link} gap-2`}>
                  <WhatsAppGlyph size={18} className="shrink-0" />
                  <span>
                    לכתוב לי בוואטסאפ · <bdi dir="ltr">{site.phoneDisplay}</bdi>
                  </span>
                </a>
              </li>
              {social.whatsappChannel ? (
                <li>
                  <a href={social.whatsappChannel} className={link}>
                    הערוץ שלי בוואטסאפ: חדשים וגוונים עונתיים
                  </a>
                </li>
              ) : null}
              <li>
                <a href={`mailto:${site.email}`} className={link}>
                  <bdi dir="ltr">{site.email}</bdi>
                </a>
              </li>
              {socials.map((s) => (
                <li key={s.href}>
                  <a href={s.href} className={link} rel="me noopener">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {hasBusiness ? (
            <div>
              <h2 className={heading}>פרטי העסק</h2>
              <p className="mt-3 text-small leading-relaxed text-fg-2">
                {business.legalName ? <span className="block">{business.legalName}</span> : null}
                {business.taxId ? (
                  <span className="block">
                    עוסק מורשה <bdi dir="ltr">{business.taxId}</bdi>
                  </span>
                ) : null}
                {business.postalAddress ? <span className="block">{business.postalAddress}</span> : null}
              </p>
            </div>
          ) : null}
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-4 text-small text-fg-2 main:flex-row main:items-center main:justify-between">
          <nav aria-label="מידע משפטי">
            <ul className="flex flex-wrap gap-x-5">
              {legalLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={link}>
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <PrivacySettingsButton className={`${link} cursor-pointer`} />
              </li>
            </ul>
          </nav>
          <p>
            <bdi dir="ltr">
              © {new Date().getFullYear()} {site.nameLatin}
            </bdi>
          </p>
        </div>
      </div>
    </Band>
  );
}
