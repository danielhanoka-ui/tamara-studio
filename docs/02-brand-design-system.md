# 2. Design contract: the block and the print, in boutique burgundy

**בקצרה:** השפה החזותית של האתר היא ״הבלוק וההדפס״: נייר ודיו, לוחות ממוסגרים לצילומים אמיתיים, רצועות דיו,
טיפוגרפיה גדולה, בפלטת בורדו, שנהב וורוד פודרה. המסמך הזה מחייב בכל מסך.

This document is the binding contract for every screen. `docs/design/00-design-template.md` is the full template
behind it (component anatomy with measured values in section 6, surface in 4, motion in 7, the pitfalls actually
hit in 12, the acceptance checklist in 13) and is the detailed reference for building any component. This
contract states what is specific to this site; where the template and this contract disagree, this contract wins.

## 2.1 What is preserved

Restyling changes appearance only. Do not change: any text, price, fact or legal wording; any URL, route, anchor
or id; any server code, API, schema or data; form field names, types and validation; analytics event names,
`data-*` hooks and consent logic; titles, descriptions, canonical tags, structured data, heading order and alt
texts; `data-testid` attributes, accessible names and roles that the tests use. Existing tests must pass, and no
test may be deleted or weakened; a test that breaks because the markup changed is repaired so that it proves the
same thing. If a design rule conflicts with a preserved item, the preserved item wins and the conflict is
reported.

## 2.2 Settings for this site

| Setting | Value |
|---|---|
| Subject | A home studio for home décor: epoxy, plaster and Judaica, cast by hand |
| The block | Tamara's photographs of her pieces. **None exist yet.** Until they do, plates show the sample placeholders, captioned "תמונה לדוגמה" |
| Ornament sources | A resin drop · a winding pour line · a gold-leaf flake · a pomegranate (Judaica sections only) |
| Real sequence | "איך זה עובד", the three steps already in the content. The only place that gets numerals |
| The one primary action | "לשאול את תמרה בוואטסאפ", same wording |
| Languages | Hebrew only, real right-to-left |
| Opening film | No |
| Image generation | Not in this pass: code-made assets and the site's own pictures only |

Plate-and-print pairs are deferred: a print is derived only from a real photograph, and there are none yet. The
`Print` component exists and is used with code-made ornament prints where a print is wanted.

## 2.3 Palette

Colours come from source 2; roles and contrast requirements from source 1. All ratios were computed.

| Role | Token | Value | Use | Contrast |
|---|---|---|---|---|
| Paper | `--paper` | `#FEF7F6` warm ivory | Default ground | |
| Paper, second | `--paper-blush` | `#EBD2D1` powder pink | A second light ground, for personal sections | ink on it 11.7 |
| Dark ink | `--ink` | `#391012` dark wine | All text, outlines, the dark band, the footer | 15.8 on paper (12 required) |
| Ground ink | `--ink-ground` | `#571E32` deep burgundy | Whole bands; second colour in prints | paper on it 12.1 |
| Action ink | `--ink-action` | `#C88E90` dusty rose | Primary button fill, numerals, one band per page. **Never text on paper** | ink on it 6.2 |
| Seal ink | `--ink-seal` | `#9A4F48` deepened terracotta | One seal per screen; error text and borders | 5.5 on paper |
| Accent | `--ink-accent` | `#B1716B` muted terracotta | Decorative marks only | 3.7 on paper: never text |

Source 2's terracotta fails as text on paper, so the seal and error colour is a deepened version of it. Tones
mixed from paper and ink: secondary text `#603E40` (8.8 on paper, 6.5 on blush), quiet marks `#846869` (4.8 on
paper; on blush use secondary), field border `#9F8889` (3.1), secondary on dark `#D7C9C8` (10.4), secondary on
burgundy `#E0D0D3` (8.6), error on dark grounds `#DBBCB9`, error on blush `#7C3A34`.

**Who owns which ink.** Burgundy: what is offered (the catalogue, Judaica). Dark wine: the footer, the demo
banner, and the band where real photographs will be shown. Dusty rose: the closing band with the primary action,
at most one per page. Blush paper: Tamara's own voice (her story, her note). Nothing else may use these grounds.

There is no green on the site. The WhatsApp action is the primary button in the print style, with the WhatsApp
glyph and its full text; recognition rests on the glyph and the word.

## 2.4 How colour is used in code

Band classes set role variables; components read roles and therefore work on any ground with no variants.

| Band class | Ground | Text | Primary button | Focus ring |
|---|---|---|---|---|
| `.band-paper` (default) | paper | ink | rose block, ink outline | ink |
| `.band-blush` | powder pink | ink | rose block, ink outline | ink |
| `.band-dark` | dark wine | paper | rose block, paper outline | rose |
| `.band-burgundy` | burgundy | paper | rose block, paper outline | paper |
| `.band-action` | dusty rose | ink only | ink fill, paper text | ink |

Tailwind utilities:

- **Role colours**, for anything that sits on a ground: `text-fg`, `text-fg-2`, `text-quiet`, `border-line`,
  `border-line-strong`, `bg-band`, `border-field`, `bg-raised`, `bg-action`, `bg-action-hover`,
  `text-action-text`, `border-outline`, `text-error`, `border-error`, `outline-focus`.
- **Ink colours**, fixed, for the few things that need a specific ink: `bg-paper`, `bg-blush`, `bg-ink`,
  `bg-burgundy`, `bg-rose`, `text-seal`, `text-accent`.
- Never a hex value, an arbitrary colour, or one of the temporary alias utilities (`bg-plaster`, `bg-linen`,
  `text-ink-soft`, `bg-clay`, `bg-wa`, `bg-honey`, `bg-sage`, `bg-sky`, `border-sand`, `rounded-card`,
  `rounded-pill`, `shadow-float`, `font-hand`, `ease-studio`) in restyled code.

## 2.5 Type

Display: Frank Ruhl Libre (800 statements, 700 display, 600 headings). Text: IBM Plex Sans Hebrew (400 body,
500 labels, 600 buttons). The handwriting font is gone; a personal line from Tamara is set in the display serif
at regular weight, never slanted (Hebrew has no true italic).

Sizes are tokens (`text-statement`, `text-statement-small`, `text-title`, `text-working-title`, `text-subtitle`,
`text-lead`, `text-body`, `text-small`, `text-micro`). Hebrew rules: no letter-spacing anywhere; body 1.125rem
at line-height 1.7; display line-heights about 0.1 looser than the source (statement about 1.02, title about
1.14). Statements are short sentences ending with a full stop. Sentence case. No small labels above headings and
no eyebrows: where the current pages have a small line above a heading, keep the words but set them as the
heading's own lead line below it, or fold them into the heading. Every left-to-right value (prices, phone,
e-mail, inquiry codes, Latin terms) is wrapped in `<bdi dir="ltr">`; figures use the `.figures` class.

## 2.6 Shape, depth, surface

Radius 2px on controls and labels, 0 elsewhere; the only circles are the seal and small status marks. No
box-shadow, text-shadow, blur, gradient or glow. Controls 50px high, touch targets at least 44px.

Surface comes from three code-made assets in `public/print/`: paper grain (256px tile, under a 58% veil of the
paper colour), ink mottle (384px tile over ink bands, opacity about .2 on dark, .24 on burgundy, .5 on rose), and
a ragged edge strip (1600×16 SVG mask) on the top and bottom of ink bands. Where two ink bands touch, the shared
edge is straight. Working screens carry no texture around fields.

## 2.7 Components

As specified in source 1, section 4.5, with these site-specific points:

- **Primary button**: outline 1.5px in the ground's outline colour, a rose block offset 3px to the inline end
  and 3px down, sliding into register on hover, focus and press. One per screen. The WhatsApp variant is this
  button with the glyph; there is no green variant.
- **Plate**: every photograph and every sample placeholder. Inner 1px outline, two triangular corners, a lean of
  1 to 2 degrees with neighbours leaning opposite ways, a caption underneath. Sample placeholders are captioned
  "תמונה לדוגמה".
- **Product listing**: not a grid of identical cards. Products are rows of type with hairlines and a plate, or
  an index list on burgundy; neighbouring bands never share a layout.
- **Colour swatches** (the resin drop) stay round: they are small status-like marks and represent a real
  material. Selection is shown by an outline and a check mark, with the colour's name always visible.
- **Status**: outlined, with a shape as well as a colour. Availability and source tags follow this rule.
- **Environment banner**: the demo deployment shows a thin dark bar above the header with the existing demo
  sentence.
- **Sticky action bar** on product pages: opaque paper with one hairline above, no shadow.
- **Cookie banner, dialogs, QR dialog**: working-screen rules. Paper, hairlines, one primary button.

## 2.8 Screens

Marketing (may be asymmetric, may carry one ornament and one seal per screen): home, catalogue, category,
product, about, events (page head), care, delivery, FAQ, 404.

Working (calm: one or two columns on paper, hairlines, one primary button, a burgundy band only as the page
head, no ornament, texture or tilt near fields): custom order, the events form, my list, the shared inquiry
page, the legal pages, the cookie banner, the WhatsApp dialogs, and the whole admin area.

## 2.9 Motion

Only the four motions of source 1, section 4.7 (the print pulled by scroll, one drawn line, at most one word
swap per page, the button snapping into register), plus small functional transitions. No parallax and no
fade-on-scroll: source 2 asks for both, and source 1 wins here because the calm, purposeful feel source 2 wants
is met without them. All animation sits inside both `prefers-reduced-motion: no-preference` and
`@supports (animation-timeline: view())`; the finished state is the default.

## 2.10 Honesty

Sample products are labelled as samples. Anything drawn or generated is labelled "איור" where it could be
mistaken for a photograph. No stock imagery, no invented testimonials, numbers or promises. The demo deployment
says it is a demo on every page.

## 2.11 Floor

Text contrast 4.5:1 (3:1 for large text) on every ground; a 3px focus ring with 3px offset in the ground's focus
colour on every focusable element; full keyboard operation; no horizontal scroll at 320px and 390px; nothing
clipped at 200% zoom; one `h1` per page; explicit width and height on every image; no layout shift. Image budget
about 650 KB on first load of the home page at phone width, 400 KB elsewhere.

## 2.12 The previous language

The "terrazzo" language (plaster ground, colour chips, pill buttons, rounded cards, a handwriting font, the 33
collage illustrations) is retired. The originals are archived in the `v1.0.0` release assets (`tamara-artwork-originals`) and are not referenced by pages.
The old token names remain as temporary aliases in `src/styles/tokens.css` until every screen is restyled.
