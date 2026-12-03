# Source: "The block and the print", the design template

The full design template the owner supplied, recording the worked example (the GREBER wood-carving store). It is
the detailed reference behind the site's design contract: component anatomy with measured
values (section 6), the pitfalls actually hit (section 12) and the acceptance checklist (section 13). GREBER's
choices (a cactus, ten stages, ochre and forest green) are examples only: this site's palette, ornament sources
and decisions are in `docs/02-brand-design-system.md`, which wins wherever it differs.

Section 8 (the opening film) is omitted here because this site has no opening film. Everything else is kept as
supplied.

Terms: *inline start / inline end* mean left / right in a left-to-right language and right / left in a
right-to-left one. *Ground* means the background of a band (paper or a field of ink). Every part has three
layers: **Principle** (the rule, which carries over), **As built** (the exact values of the worked example;
where a value is not from the built site it is marked "Recommendation"), **Adapt** (how to change it for another
subject).

## 1. The idea

**Principle.** The website behaves like a hand-pulled relief print (a woodcut) on warm paper. There are exactly
two kinds of material on a page:

- **The block** is the real thing the site is about, shown as pictures. Pictures never fill a background and
  never sit under text. Each one is "tipped in" as a plate: a framed picture pasted onto the page, slightly
  tilted, with two photo corners and a caption, like a photograph pasted into a printed book.
- **The print** is everything else: the page ground, bands of colour, rules, buttons, numerals, ornaments and
  illustrations. All of it is flat ink on paper: flat fields, cut lines, slightly irregular edges, uneven ink
  coverage and a small misregistration between colours. There are no shadows, gradients, glows, blur or rounded
  cards, because ink lies flat and nothing floats.

Where it matters most, the subject is shown twice, side by side: its plate and a print cut from that same
picture. Scrolling "pulls the print": the colour layers of a print arrive one after another, as they would on a
press.

**As built.** A woodcut is a picture made by carving wood, which is what the GREBER course teaches, so the
metaphor is the subject itself. The block is ten pictures of one carving at ten stages of progress, plus a few
real photographs (the teacher, the kit). The print is the interface, ten small woodcuts derived from the ten
stage pictures, and three large woodcut illustrations (hands carving, the kit, a flowering prickly pear).

**Adapt: finding the block and the print for another subject.**

1. The block: ask "what would a visitor want to see with their own eyes before trusting this site?" That is the
   photographed material: the product, the dish, the room, the person, the finished work, the place. Use the
   site's own photographs. If there are fewer than about five usable ones, the site can still work: prints and
   type carry most pages, and plates appear only where a real picture exists.
2. The print: everything else. Decide which printmaking tradition suits the subject (woodcut, linocut,
   letterpress, screen print, etching). They share the same rules: paper, two or three flat inks, a dark key
   layer with the drawing, visible process. Woodcut fits anything handmade, natural or slow; a cleaner linocut
   or letterpress feel fits food, books, studios and services.
3. A sequence, if the subject has one: stages of making, steps of a process, courses of a meal, days of a
   programme. A real sequence earns large numerals and the plate-and-print pairing. If there is none, do not
   invent one; use the pair once or twice for the main subject only.

**Ornament comes from the subject's own world.** List three or four small, concrete things that belong to the
subject and draw every ornament from them. GREBER uses the pads of the prickly pear, its five-petal flower, a
curl of wood shaving and a pair of knife chips. A bakery might use an ear of wheat, a scoring pattern, a crumb;
a bicycle workshop a chain link, a spoke pattern, a valve cap. Never borrow a decorative tradition that has no
link to the subject (for example Persian, Islamic, Celtic or Art Deco patterns) because it looks rich.

## 2. Palette

**Principle.** One paper, one dark ink, and three coloured inks with fixed, unequal roles. Colour is never
decoration: each ink means something, and one of them is nearly absent.

**As built.**

| Role | Token | Value | Where it appears |
|---|---|---|---|
| Paper | `--paper` | `#f1e7d3` | The page. Also the text colour on dark ink bands |
| Dark (key) ink | `--charcoal` | `#24201c` | All text on paper, outlines, rules, the dark band and footer |
| Action ink | `--ochre` | `#c8922e` | Fill of the primary button; large numerals; ONE band per page (the order/closing band). Never text on paper |
| Ground ink | `--forest` | `#1f4a36` | Only as a flat band (the lessons, the learning area) and as the second colour inside prints. Never a wash, tint or gradient |
| Seal ink | `--madder` | `#a8322a` | Only the small round seal (at most one per screen) and error text and borders |

Supporting tones, all derived from the paper and the dark ink:

| Token | Value | Use |
|---|---|---|
| `--ochre-hover` | `#d6a445` | Primary button fill on hover |
| `--paper-raised` | `#f8f1e2` | Form fields, the order slip, popovers |
| `--paper-2` | `#e5d9c0` | Placeholder slots, the backing of a plate while its picture loads |
| `--charcoal-2` | `#36302a` | Secondary dark surface |
| `--ink-2` | `#4a4239` | Secondary text on paper |
| `--graphite` | `#6a6258` | Pencil lines and quiet marks on paper |
| `--paper-ink-2` | `#cfc3ab` | Secondary text on charcoal or green |
| `--hair-paper` | `rgb(36 32 28 / .22)` | Hairline on paper and ochre |
| `--hair-ink` | `rgb(241 231 211 / .22)` | Hairline on charcoal and green |
| strong line | `rgb(36 32 28 / .55)` on light grounds, `rgb(241 231 211 / .55)` on dark | Section rules |
| field border | `#8a7f6e` | Border of form fields |
| `--madder-on-ink` | `#f0a08f` | Error text on dark grounds |
| attention | `#7a5200` on light grounds, `#e0b45c` on dark | "Warning" status |
| ok | forest on light grounds, `#a9c59a` on dark | "OK" status |

Measured contrast pairs (from the built site):

| Pair | Ratio | Allowed for |
|---|---|---|
| charcoal on paper | 13.3:1 | all text |
| `--ink-2` on paper | 8.1:1 | secondary text |
| `--graphite` on paper | 4.9:1 | quiet marks, small text |
| charcoal on ochre | 5.9:1 | text on the button and the ochre band |
| paper on forest | 8.2:1 | text on the green band |
| `--paper-ink-2` on charcoal / on forest | about 9:1 / about 5.7:1 | secondary text on dark bands |
| madder on paper | 5.4:1 | error text |
| ochre on paper | 2.2:1 | not text; large numerals and fills only |
| ochre on forest | 3.6:1 | large numerals only |

**Adapt: choosing another palette with the same roles.**

1. Paper: a warm or cool off-white, never pure white. Keep it light enough that the dark ink reaches at least
   12:1 on it.
2. Dark ink: a near-black tinted towards the paper's hue (warm paper, warm black). Never #000.
3. Action ink: a mid-tone the dark ink can sit on at 4.5:1 or better. It fills the one primary button, so it is
   the most "clickable" colour on the page. It will usually fail as text on paper; accept that and forbid it.
4. Ground ink: a deep colour that paper-coloured text passes on at 4.5:1 or better. It appears only as whole
   bands and inside prints.
5. Seal ink: a colour that reads as "red pencil": it marks the one seal and all errors, and nothing else. It
   must pass 4.5:1 as text on paper.

Take the three inks from the subject. Check every pair in the table above with a contrast tool before building
anything. Derive the supporting tones by mixing paper and dark ink; do not add further hues.

## 3. Typography

**Principle.** Two families. A heavy serif plays the part of wood type: statements, titles, numerals, quotes. A
plain humanist sans carries body text and every control. Statements are short sentences that end with a full
stop. There are no small labels above headings, no all-caps eyebrows, and no letter-spacing tricks apart from
slight negative tracking on large Latin display type.

**As built.**

- **Families.** Serif: Frank Ruhl Libre (variable, 300–900), which covers Latin and Hebrew in one design. Sans:
  IBM Plex Sans (Latin, variable 100–700) with IBM Plex Sans Hebrew (400, 500, 600) for Hebrew. All self-hosted,
  `font-display: swap`, split by unicode-range per script, with metric-adjusted local fallbacks (Georgia for the
  serif at `size-adjust: 94%`, Arial for the sans at 101%, Arial Hebrew for Hebrew) so the swap does not shift
  the layout. Hebrew bold falls back to the 600 file instead of a synthesised bold.
- **Weights.** Statement 800; display 700; headings 600; body 400; labels and secondary buttons 500; buttons
  and strong 600.
- **Scale** (fluid, `clamp(min, preferred, max)`; 1rem = 16px):

| Token | Value | Use |
|---|---|---|
| statement | `clamp(3.1rem, 1.5rem + 8.6vw, 13.5rem)` | one or two lines, max width 11em |
| statement, small | `clamp(2.5rem, 1.2rem + 5.6vw, 8.5rem)` | a longer statement, max width 13em |
| hero title | `min(7.25rem, 7.4vw, 13vh)`; below 44rem `min(13.5vw, 8vh)` | max width 7.6em (7em on phones) |
| numeral | `clamp(6rem, 15vw, 15rem)` token; stage numerals as built `clamp(3.25rem, 2rem + 6vw, 6.5rem)` | sequence numbers |
| display | `clamp(3rem, 1rem + 7vw, 8.25rem)` | |
| page display | `clamp(2.75rem, 1.2rem + 4.8vw, 6rem)` | |
| title | `clamp(2.1rem, 1.2rem + 3.2vw, 4.25rem)` | section titles |
| subtitle | `clamp(1.375rem, 1.2rem + .8vw, 1.875rem)` | |
| lead | `clamp(1.1875rem, 1.1rem + .45vw, 1.5rem)` | max width 34em |
| body / small / micro | 1.0625rem / .9375rem / .8125rem | |
| view title (working screens) | `clamp(2.25rem, 1.4rem + 3.4vw, 4.25rem)` at weight 800 | checkout, account, learning |
| amount to pay | `clamp(2.25rem, 1.8rem + 1.6vw, 3.25rem)` at weight 800 | |

- **Leading and tracking (Latin).** Body 1.6; tight headings 1.04; display .98; statement .92. Tracking:
  statement −0.035em, display −0.028em, title −0.02em, everything else 0.
- **Numerals.** Lining figures (`font-variant-numeric: lining-nums`) in the serif at weight 800 for sequence
  numbers; tabular lining figures for money and timestamps. Large sequence numerals are two digits with a
  leading zero ("01" … "10").
- **Measure.** Body text at most 68ch; lead at most 34em. Headings use `text-wrap: balance`, paragraphs
  `text-wrap: pretty`.
- **Links.** Inherit the text colour, underlined at 1px with a 0.2em offset; 2px on hover. Colour is never the
  only sign of a link.
- **Right-to-left script (Hebrew).** Letter-spacing is forced to 0 everywhere (Hebrew is never tracked). Body
  1.125rem and small 1rem (one step larger than Latin); body leading 1.7, tight 1.1, display 1.04, statement
  1.02 (Hebrew needs more room above and below). The page direction is set on the root element; all CSS uses
  logical properties so one stylesheet serves both directions.
- **Left-to-right values inside right-to-left text.** Prices, email addresses, order references, phone numbers,
  timestamps, product codes and terms such as "3-D Secure" are wrapped in `<bdi dir="ltr">` (with
  `unicode-bidi: isolate`). Email, telephone and postcode inputs are `direction: ltr` and right-aligned on a
  right-to-left page. A list of numbers inside a sentence is written with a word ("lessons 3 and 4") and not
  with a comma, because the bidirectional algorithm reorders digit lists.

**Adapt.** Keep the two roles. For the display face pick a high-contrast or slab serif that has a true heavy
weight and covers every script the site uses. For the text face pick a neutral sans with matching script
coverage. Recommendation: self-host and subset, and never rely on synthesised bold. If the site's language needs
more vertical room (Hebrew, Arabic, Thai, Devanagari), raise line heights as above and remove tracking.

## 4. Surface

**Principle.** The page should feel printed without becoming a texture demo. Each effect is small, has one job
and is tuned down until text stays perfectly readable. All of them are images or masks that tile; none is a
filter that costs performance.

**As built.**

| Effect | How it is made | Strength | Why this strength |
|---|---|---|---|
| Paper grain | A 256×256px tileable image of brown fibres and specks on transparency, laid as a background image over the paper colour | Covered by a veil of the paper colour at 58% opacity (a linear-gradient of the paper colour at .58 stacked above the tile) | At full strength the fibres compete with the type |
| Ink mottle | A 384×384px tileable image of paper-coloured specks and thin patches (where ink "did not take"), laid over every ink band in a pseudo-element behind the content | Opacity .2 on charcoal, .24 on green, .5 on ochre | Tuned by eye; ochre is lighter, so specks need more opacity to show at all. Treat as starting points |
| Rough band edge | Two SVG strips, 1600×16px, tileable sideways, each with one ragged side; used as CSS masks on the top and bottom of an ink band, with a solid mask between them | The ragged line wanders about ±5.5px around the middle of the 16px strip; the band loses about 14–15px at each edge, so it needs generous padding | Large enough to read as a torn or printed edge at a glance, small enough not to eat content |
| Misregistration | Colour layers sit slightly off the dark key layer | `--register: 3px` for buttons and type numerals; inside derived prints the offset is baked into the files (tone layer +1.6px, +1.1px; second colour −1.2px, +1.4px at 1× scale) | Visible on close reading, invisible as an error |
| Ink edge roughness in prints | A smooth random displacement of each layer's edges, plus coverage mottle | Coverage loss up to 22% on colour layers, 8% on the key layer | The key layer carries the drawing and must stay solid |
| Plate treatment | See the Plate component (6.3) | Tilt between 1° and 2° | More than 2° reads as careless and wastes space |
| Radii | 2px on controls and labels, 0 elsewhere | | Blocks are cut, not moulded; the only circle is the seal (and small status marks) |
| Shadows, glows, blur | None | | Ink lies flat |

Bands can have one straight edge (for example where a band meets the bottom of the hero) by replacing that
edge's mask with a solid one. When a page is printed on real paper, masks and mottle are switched off and all
grounds turn white.

**Adapt.** Regenerate the grain and mottle tiles in the new paper colour (section 9). Keep the strengths: they
were arrived at by reducing stronger versions. If the new paper is cooler or whiter, reduce the grain further;
texture reads stronger on a lighter ground.

## 5. Grounds and page rhythm

**Principle.** Paper is the default. A band of ink is an event and has a reason. Selling pages are composed band
by band, each with its own asymmetric layout; working screens (forms, checkout, payment, order, account,
learning, player) are calm: paper, dark ink, hairlines, and nothing else.

**As built: four grounds.**

| Ground | Background | Text | Primary button | Focus ring | Used for |
|---|---|---|---|---|---|
| Paper | paper + grain | charcoal | ochre fill, charcoal outline | charcoal | everything by default |
| Ink (charcoal) | charcoal + mottle | paper | ochre fill, paper-coloured outline | ochre | real photographs of the product kit; the footer |
| Green | forest + mottle | paper | ochre fill, paper outline | paper | the lesson list; the head of the learning area |
| Ochre | ochre + mottle | charcoal only | charcoal fill, paper text | charcoal | the order: one band per page at most |

Each ground is a single class that re-declares a small set of role variables (ground, foreground, secondary
foreground, line, strong line, action fill, action text, action outline, status colours, focus colour).
Components read only the roles, so the same markup works on any ground with no per-ground variants.

**Spacing and grid.** 4px base scale (.25, .5, .75, 1, 1.5, 2, 3, 4, 6, 8rem). Page gutter
`clamp(1rem, 5vw, 5rem)`. Section padding `clamp(5rem, 10vw, 10rem)`; two sections on the same ground share
space (the second gets 60% top padding); a change of ground is a hard cut. Container 84rem; narrow container
44rem. Marketing bands use a 12-column mental grid with unequal splits (5/7, 7/5, 8/4, 5/5/4), not halves. The
main layout breakpoint is 60rem; others in use: 40, 44, 48, 52, 56, 64, 72 and 75rem (navigation), and an
aspect-ratio query (`max-aspect-ratio: 10/11`) that switches the hero to its tall-screen layout.

**As built: the rhythm of the main selling page, top to bottom:**

1. Hero on paper, standing on a short band of green.
2. A statement on paper with the offer and the method.
3. The sequence (ten stages) on paper.
4. The index (eleven lessons) on a full green band.
5. A video band on paper.
6. The product: a statement and illustration on paper, then real photographs on a charcoal band.
7. The maker on paper.
8. The order on the one ochre band, then the purchase block on paper.
9. Questions on paper.
10. Footer on charcoal.

Light and dark alternate, no two neighbouring bands share a layout, and each ink colour appears for one kind of
content only.

**Where asymmetry is allowed.** Marketing bands: columns of unequal width, a second column that starts lower
than the first, a plate hung low on one side while the text starts high on the other, a picture that runs half
a gutter past the container, tilted plates.

**Where screens stay calm.** Any screen where a person types, pays, reads a status or learns. No ornament inside
or around fields, no tilted elements near controls, no prints behind controls, no seal. An ink band may appear
only as the head of such a page. A small plate-and-print pair of the product may sit in the order summary as a
reminder of what is being bought.

**One ornament per screen.** A seal, a divider curl, a row of chips, or a framed figure: at most one of these is
visible at a time, and at most one seal.

**Adapt.** Decide once which content owns which ink and never use that ink for anything else. If the site has no
purchase, the action-colour band is the single most important call to action (book, enquire, subscribe).

## 6. Component catalogue

For each component: purpose, anatomy, states, responsive behaviour, right-to-left (RTL) behaviour,
accessibility.

### 6.1 Header and environment banner

- **Purpose.** Navigation and the one persistent primary action. A banner above it tells the truth about the
  environment when the site is not live.
- **Anatomy.** Banner: a thin charcoal bar, paper-coloured 13px text, the first words in ochre at weight 600.
  Header: 4.75rem high, sticky; logo at the inline start; navigation links in the sans at small size; language
  switch; other tools; the primary button at the inline end.
- **States.** Over the first band the header is transparent. Once the page has scrolled it gets the paper colour
  with grain and one hairline underneath (200ms transition on background and border colour). The current page
  link is underlined.
- **Responsive.** Below 75rem the navigation collapses behind a "Menu" button (text plus a three-line icon that
  becomes a cross). The open menu fills the screen: destinations in the serif at
  `clamp(2rem, 1.2rem + 4vw, 3.25rem)` with hairlines between them. A couple of quick links stay visible beside
  the button. Below 21rem the button shows the icon only.
- **RTL.** Order mirrors through logical properties.
- **Accessibility.** A skip link is the first focusable element. The menu button carries `aria-expanded`.
  Without JavaScript the menu is rendered open. All targets are at least 44px.

### 6.2 Hero: editorial print on an ink band, with seal

- **Purpose.** State what the site offers in one sentence, show its world, offer the one action.
- **Anatomy.** Full viewport height on paper. At the inline start: the headline in the serif at weight 800
  ending with a full stop; a one-line offer in the serif at lead size in the secondary colour; the primary
  button and one secondary button. At the inline end: a large editorial illustration (ink on transparent, 2:3
  sheet) standing flush with the viewport edge and running off it, its drawn ground line resting exactly on the
  top edge of a short green band at the foot of the hero (`clamp(4.5rem, 11svh, 7rem)` high, rough top edge,
  straight bottom). On the green band: a quiet text link and a one-line note that the prints on the page are
  illustrations. One seal sits on the open side of the illustration (12% in, 4.5% up), sized
  `clamp(2.75rem, 3.6vw, 3.75rem)`, rotated −8°.
- **States.** Static.
- **Responsive.** On tall screens (aspect ratio at most 10:11) the wide version of the illustration becomes a
  band in the upper half of the screen, standing on a 1.5px charcoal ground line; the headline starts under it
  and never on it; the seal is hidden; buttons stack full width.
- **RTL.** Text and picture swap sides. The picture is mirrored with `scale: -1 1` on the image element (only if
  it contains no lettering and mirroring tells no lie about the subject).
- **Accessibility.** One `h1`. The illustration has alternative text beginning "Illustration:". The seal is
  decorative and hidden from assistive technology. The illustration is the largest image above the fold, so it
  is loaded eagerly with high priority; everything else is lazy.

### 6.3 Plate

- **Purpose.** The only way a photograph or realistic picture appears.
- **Anatomy.** A figure: the picture with a 1px inner outline of the dark ink at 50% opacity; two solid
  triangular photo corners (side `clamp(.9rem, 9%, 1.6rem)`, overhanging by 3px) at the top inline-start and
  bottom inline-end corners; a rotation of 1° to 2° (neighbouring plates lean opposite ways); a caption below in
  micro size, secondary colour, at most 26rem wide. A paper-2 backing shows while the picture loads. On dark
  grounds the corners turn ochre and the outline turns paper-coloured.
- **States.** None; a plate is not interactive.
- **Responsive.** Width is set by a variable; the picture scales; the tilt stays.
- **RTL.** The tilt direction and the corner positions mirror.
- **Accessibility.** Real alternative text. Width and height attributes are always present, so nothing shifts on
  load.

### 6.4 Print (tone, colour and key layers)

- **Purpose.** The same subject as a plate, as an ink woodcut.
- **Anatomy.** Up to three transparent single-colour images of identical size stacked exactly on top of each
  other and blended with `mix-blend-mode: multiply` onto the paper: a tone layer (the action colour; the main
  body of the subject), an optional second colour layer (the ground colour), and the key layer (dark ink:
  outline, cut lines, hatching, a short ground line under the subject). Highlights are bare paper. A fixed
  aspect ratio is set on the wrapper (as built 320:620).
- **States.** With the "pull" option the layers are revealed by scroll (section 7). Otherwise static.
- **Responsive.** Small to medium only, about three quarters of the width of the plate beside it; never
  full-bleed. Phones get the 1× files whatever their pixel density; from 48rem the 2× files.
- **RTL.** Not mirrored (it must match its plate).
- **Accessibility.** The wrapper has `role="img"` and one label; the layer images have empty alternative text.
- **Rules.** A full print stands on paper only, because multiply needs a light ground. The key layer alone may
  stand on the action-colour band, and only if its outline is open enough to read (see Pitfalls). If a file is
  missing the component renders nothing.

### 6.5 Plate and print pair

- **Purpose.** The signature of the system: the real thing and its print, side by side.
- **Anatomy.** Plate and print bottom-aligned on a shared foot line, the print the smaller of the two (as built:
  plate `min(15rem, 56%)`, print `min(10rem, 38%)`). Both are framed identically in their source files (same
  scale, same foot position), so in a series they line up.
- **Use.** In the sequence section; in the order summary and the confirmation band as a small reminder; on the
  "page not found" page.

### 6.6 Cut numerals

- **Purpose.** Number a real sequence in large wood type.
- **Anatomy.** Two digits with a leading zero, in the action colour. Two implementations: (a) a traced SVG of a
  hand-cut numeral used as a mask over a block of colour, so the figure has irregular edges; (b) a fallback in
  the serif at weight 800, tracking −0.04em, line height .8, with a second copy drawn as a 1.25px dark outline
  offset by the misregistration distance, so it reads as a two-layer print. Numerals of a sub-group can take the
  ground colour.
- **Responsive.** `clamp(3.25rem, 2rem + 6vw, 6.5rem)`.
- **RTL.** The outline offset mirrors; digits stay left-to-right.
- **Accessibility.** The large numeral is hidden from assistive technology; the number is repeated as visually
  hidden text in the item's heading; the list is an ordered list.
- **Rule.** Numerals appear only where the content is a real sequence.

### 6.7 Sequence (stages) section

- **Purpose.** Show the subject changing step by step; the spine of the selling page.
- **Anatomy.** A statement and a lead; then an ordered list of compact units. Each unit is a three-column row
  (plate, print, numeral, in proportions 10 : 7.6 : 5.4) and under it, below a 1.5px rule, a short title (weight
  700) and two lines of text. Even-numbered units reverse the row. A divider and a centred note close the
  section.
- **Responsive.** One column on phones, sized so about two units fit a screen. From 60rem two columns, with the
  even units pushed down by `clamp(4rem, 12svh, 7.5rem)` so the eye zigzags down a ladder rather than reading a
  grid. Between 40rem and 60rem the single column is capped at 36rem.
- **RTL.** Mirrors through the grid; plates tilt the other way.
- **Accessibility.** An ordered list with real headings. Every plate has a caption.

### 6.8 Index list on a colour ground

- **Purpose.** A table of contents (lessons, services, chapters) set like the contents page of a book.
- **Anatomy.** A full ground-ink band with rough edges. A statement and lead at the top (8/4 split), one row of
  chip ornaments in the action colour, then two ordered-list columns. Each row: a large numeral in the action
  colour (`clamp(2.5rem, 2rem + 2.4vw, 4.25rem)`, weight 800, in a column 1.3 times that wide, never wrapping),
  a title in the serif at weight 600, one line of secondary text, a hairline below. An optional small outlined
  tag marks a special row. At 72rem and wider, a light-on-dark editorial print stands at the foot of the band at
  the inline end.
- **Responsive.** One column below 60rem; from 60rem two, the second starting `clamp(2rem, 8svh, 5rem)` lower.
- **Accessibility.** Ordered lists with a correct `start` on the second column; the large numeral is hidden and
  the number is spoken from hidden text.

### 6.9 Editorial illustration

- **Purpose.** The few large pictures that give the big moments their atmosphere.
- **Anatomy.** One image, ink on a transparent background, in a tall (2:3) and a wide (3:2) version, and for
  each a second variant for dark grounds. The dark-ground variant is still a positive picture: the bare paper
  inside the subject is printed in the paper colour, the action colour stays, and the dark and ground-colour
  inks are left out so the band itself supplies them. A caption below when the picture could be mistaken for a
  photograph of the product.
- **Rules.** On paper by default; the dark variant on dark or ground-ink bands; never on the action-colour band.
  Three per site is plenty. One per page head.
- **Responsive.** A truthful `sizes` attribute, because the files are heavy; lazy-loaded except in the hero.
- **RTL.** May be mirrored on the image element when the composition has a direction, unless mirroring would
  show something false (hands, a handed action) or the picture contains lettering.

### 6.10 Closing band

- **Purpose.** The last call to action of a page.
- **Anatomy.** One band in the action colour with rough edges and mottle. 8/4 split: a small statement, one line
  at lead size, the primary button (dark fill with paper-coloured text on this ground) and an optional text
  link; at the inline end a print.
- **Responsive.** Stacks below 60rem; buttons full width below 48rem.
- **Rule.** One per page. If the page continues after it, do not repeat the primary button immediately below.

### 6.11 Divider and ornaments

- **Divider.** Two 1px rules with a small ornament (as built 4.25rem wide) between them. Mirrored in RTL.
- **Chips.** A 16px-high strip of a small repeating mark, used once as a border (above the index, in the
  footer).
- **Seal.** A disc with a motif cut out of it, in the seal colour, 3.25rem by default, rotated −8°. At most one
  per screen.
- **Frame.** A 2px rule with a 1px rule 8px inside it and a small motif at each corner, around ONE diagram or
  notice per page. Never around a form.
- All are SVG masks filled with the current text colour, so one file serves every ground, and all are hidden
  from assistive technology.

### 6.12 Buttons

- **Primary.** A two-layer print: a 1.5px outline in the key colour with transparent fill, and behind it a block
  of the action colour offset by 3px right and 3px down (3px left in RTL). On hover, focus and press the block
  slides into register (offset 0) in 160ms with `cubic-bezier(.2, .7, .2, 1)` and lightens to the hover tone.
  Text in the sans at weight 600. Height 50px; large 60px; small 44px. Radius 2px. One per screen.
- **Secondary.** The outline alone; on hover it fills with the text colour and the text takes the ground colour.
- **Ghost.** An underlined word; the underline thickens on hover.
- **Disabled.** 50% opacity, not-allowed cursor.
- **Responsive.** Button groups stack and go full width below 48rem. A full-width primary button is made
  narrower by the offset distance so its colour block does not cause sideways scroll.
- **Accessibility.** A 3px focus ring offset by 3px in the ground's focus colour. Minimum target 44px.

### 6.13 Form fields and errors

- **Field.** Label above (small size, weight 500). Input 50px high (52px in checkout), raised-paper background,
  1px field border, radius 2px, font size never below 16px (prevents zoom on phones). Hover and focus darken the
  border to the dark ink; the focus ring is the standard 3px outline. Hint text below in the secondary colour.
  Selects use a small drawn chevron, placed on the correct side in RTL.
- **Error on a field.** The border turns to the seal colour and doubles (1px border plus 1px inset, or a 2px
  border); the label turns the seal colour; a message appears below at weight 600 with a small circled "!" mark.
- **Error summary.** At the top of the form: a 3px bar in the seal colour at the inline start, a faint 7% tint,
  a boxed "×" mark, a plain-weight heading and a list of links to the fields. It receives focus after a failed
  submit (the bar thickens to 6px as its focus style).
- **Notices.** Flat, with a 2px bar at the inline start and a mark: "i" in a circle (information), a tick (ok),
  a filled triangle with "!" (warning), a boxed "×" (error). The error notice is the only one in the seal
  colour.
- **Status pill.** Outlined, 2px radius, with a shape as well as a colour: tick (ok), half-filled circle
  (pending), triangle (warning), cross (error), short dash (idle). Status is never signalled by colour alone.
- **Checkbox rows.** The whole row is the target (minimum 44px); in a consent list each row sits between
  hairlines.
- **Rule.** No ornament, texture, tilt or illustration inside or around a field.
- **Accessibility.** Every input has a visible label; errors are linked with `aria-describedby` and
  `aria-invalid`; the summary links jump to the fields.

### 6.14 Summary slip and note

- **Summary slip.** A raised-paper sheet with a 1px strong line and a 3px dark top border. Inside: a small
  plate-and-print pair of what is being bought, with its caption; a title; label/value rows with hairlines
  (values at the inline end); the total between two strong lines, its amount in the serif at weight 800. From
  64rem it is sticky beside the form; below that it sits between the details and the final confirmation step.
- **Note.** A small paragraph in the secondary colour with a 1px strong line at the inline start: for caveats
  and honest small print.
- **Flag.** A small dashed outline with a diamond mark and neutral text, for anything unconfirmed or placeholder
  ("Pending", "To be confirmed"). Never in a brand colour.

### 6.15 Confirmation band and status rows

- **Purpose.** The single warm moment in the transactional flow.
- **Anatomy.** An action-colour band with rough edges: the title in the working-screen size (weight 800), a
  sentence saying what was sent and where, a hairline, the next step with one secondary button, and a small
  plate-and-print pair with its caption. Below it, on paper: one row per independent fact, each with its own
  title, its own status pill and its own details, then a help link.
- **Responsive.** 7/5 split from 56rem; status rows become three columns (title, status, details) from 52rem.
- **RTL.** The email address and order reference are isolated left-to-right values.
- **Accessibility.** Statuses are text with a shape, not colour alone.

### 6.16 Progress as a "print run"

- **Purpose.** Show progress through a fixed number of items without a generic progress bar.
- **Anatomy.** One small numbered block per item (as built 2.25×2.75rem in lists; in the row of all items a grid
  of blocks up to 3rem wide at 3:4, gap .4rem), serif numerals at weight 800. Three states: done is inked
  (filled with the text colour, numeral in the ground colour); next (or current) has a 2.5px action-colour
  border with a 1.5px outline 2px outside it and is not filled; the rest are thin outlines. A text line below
  gives the count.
- **Rule.** Only "done" is ever filled. A filled "next" block reads as finished (see Pitfalls).
- **Accessibility.** A native `progress` element with the real values is kept for assistive technology and
  visually hidden; the blocks are decorative duplicates.

### 6.17 Dashboard and lesson/player page

- **Dashboard.** A ground-ink band as the head (title, one sentence, the print run and its count). On paper: the
  next item as a plate with its title and the one primary button; a row of related facts between hairlines; then
  all items as rows (numbered block, small plate from 48rem up, title and one line, status pills), the next one
  marked with a raised-paper background; preferences at the foot.
- **Player page.** A ground-ink head: breadcrumb link, title in the smaller working size, the player. The player
  is the video at 16:9 with a 1px outline and no radius, then ONE flat row of controls under it (text buttons
  and small labelled selects, no icon-only controls), ending in a hairline. Below on paper: actions, facts as
  rows, downloads as rows, previous/next links.
- **Rule.** No ornament, no seal, no tilted elements except the plates in the list.

### 6.18 FAQ rows

- **Anatomy.** Native `details` elements between hairlines. The question in the serif at step-1 size; a plus
  mark at the inline end made of two 1.5px lines that rotates 45° when open (300ms); the answer in the secondary
  colour, at most 42rem wide. From 60rem a 5/7 split with the section title and a help link in the narrow
  column.
- **Motion.** Height opens over 400ms with `cubic-bezier(.16, 1, .3, 1)`, only when motion is allowed.
- **Accessibility.** Works without JavaScript; whole summary row is the target.

### 6.19 Footer (the colophon)

- **Anatomy.** A dark band. First a statement about the business in the serif at weight 800 (small statement
  size) with the logo beside it; one strip of chips in the action colour; then plain link columns in the small
  size with quiet headings, seller details, language and settings, and the legal line. Links are underlined at
  reduced opacity, full on hover. Focus ring in the action colour.
- **Responsive.** Columns wrap with a 13rem minimum. On phones this gets long; see Pitfalls.

### 6.20 The deliberately different "simulated / sandbox" panel

- **Purpose.** When a screen is a stand-in (a simulated payment provider, a demo mode), it must be impossible to
  mistake for the real thing. So it steps outside the design system on purpose.
- **Anatomy.** The page ground turns to the browser's plain white, with no grain. A box with a 3px dark border
  and square corners. Hazard tape (45° stripes of the action colour and the dark ink, 14px each, 18px high)
  along the top and bottom. A header block in the action colour with a monospace, weight-800 line stating what
  this is. Body text in the system sans; a dashed 2px box listing the facts in monospace; the outcomes as
  full-width buttons.
- **Rule.** It must be excluded from production builds. It keeps the site's buttons, focus ring and spacing so
  it still feels related, but not its type or surface.

### 6.21 Other shared pieces

- **Page head** (every page that is not the home page): bare paper, the title as one statement, a lead, actions,
  and at most ONE picture element chosen for that page (an editorial print, a plate-and-print pair, a real photo
  as a plate, or an ornament). 7/5 split from 60rem; on phones the picture stands under the type. Service pages
  have no picture and end in a 1.5px rule.
- **Purchase block.** On paper: what is included (three lines with tick marks, in the serif), then a
  raised-paper box with a 1.5px dark border holding the choice the buyer must make and the primary button, then
  facts as rows.
- **Video frame.** A video with a 1.5px dark outline offset by 5px; caption below; transcript in a `details`.
- **Pull quote.** Serif at `clamp(1.5rem, 1rem + 1.7vw, 2.75rem)`, the seal beside the attribution.
- **Fact rows / tables.** Label and value with hairlines; tables turn into stacked label/value rows below 40rem.
- **Photo placeholder.** A toned mat with faint crop marks and a small note. Never a fake picture. Use sparingly
  (see Pitfalls).

## 7. Motion

**Principle.** Motion is printing. Something is pressed, pulled, drawn or snapped into register; nothing floats,
fades up, parallaxes or bounces. The finished, fully visible state is the default; animation is an enhancement
wrapped in two conditions: the browser supports scroll-driven animation, and the visitor has not asked for
reduced motion.

**As built.**

- **Scroll pulls the print.** Each layer of a print is revealed by a soft-edged wipe from top to bottom (a mask
  gradient whose edge moves; the soft "wet" edge is 24% of the height). The timing follows the print's own
  position in the viewport: tone layer from `entry 5%` to `entry 80%`; second colour from `entry 45%` to
  `cover 26%`; key layer from `entry 70%` to `cover 36%`. Order: tone, colour, key (the drawing lands last). The
  print is complete by the time it reaches the middle of the screen. Linear timing, because the scrollbar is the
  clock.
- **The pencil line.** One hand-drawn SVG line under a statement draws itself (`stroke-dashoffset` 1 → 0)
  between `entry 40%` and `cover 45%`.
- **The word swap.** Once per page at most, one word in a statement is replaced twice. The slot is as wide as
  its widest word, so the other words never move. Each word rolls up into place in .4s with
  `cubic-bezier(.7, 0, .2, 1)`; first swap after .55s, then every .85s. Without JavaScript or with reduced
  motion only the last word is shown. Assistive technology hears only the final sentence.
- **Button register.** 160ms, `cubic-bezier(.2, .7, .2, 1)` (section 6.12).
- **Small functional transitions.** Header background 200ms; FAQ open 400ms; a diagram's outlines draw once over
  1.6s when it comes into view; colour changes on hover 160ms.
- **Easing tokens.** `--ease: cubic-bezier(.2, .7, .2, 1)`; `--ease-out: cubic-bezier(.16, 1, .3, 1)`;
  `--ease-cut: cubic-bezier(.7, 0, .2, 1)`; `--dur: 160ms`.

**What never moves.** Body text, headings (apart from the one swap), plates, bands, forms, anything on a working
screen. There is no entrance animation on scroll for content.

**Reduced motion.** With `prefers-reduced-motion: reduce` every animation and transition is cut to effectively
zero, smooth scrolling is off, and every print, line and statement is shown finished.

**Fallbacks.** Browsers without scroll-driven animation show finished prints. Any band that scales or offsets
its contents clips horizontally (`overflow-x: clip`) so nothing causes sideways scroll.

**Adapt.** Keep the four motions and re-skin them: the "pencil line" is whatever first mark belongs to the
subject (a chalk line, a brush stroke, a thread).

## 8. The opening film

Omitted: this site has no opening film.

## 9. Imagery pipeline and honesty rules

### 9.1 Plates

Crop every picture in a series to identical framing: same scale, same position of the subject, same "foot
line". As built, the subject is centred and its foot sits at 66% of the height; plates are 2:3 at 640×960 and
1280×1920, WebP quality 80.

### 9.2 Prints derived from photographs

The print must be faithful: same silhouette, same details, nothing added. So it is computed from the picture,
not redrawn. The method as built (image-processing script; any equivalent works):

1. Isolate the subject from its background, drop the stand, fill holes.
2. Split the subject into colour regions if it has distinct colours.
3. Build a line field that wraps around the form: for each row of the subject, lines are spaced as on a turned
   object (denser towards the silhouette), with a slight random wobble, so they read as cut by hand.
4. Let the photograph's lightness drive line width: dark key lines swell into solid ink in shadow; white "gouge"
   lines open in the tone layer where the photo is lit; the brightest few percent are left as unprinted slivers.
   Fine dark detail goes straight into the key layer. Add an outline that is heavier on the shadow side and a
   short ground line with a few shadow strokes under the subject.
5. Roughen each layer's edges with a smooth displacement, thin the ink coverage with a mottle (22% on colour
   layers, 8% on the key), and offset the colour layers from the key by one or two pixels.
6. Export each layer as a single-colour transparent WebP on one shared canvas (as built 320×620 and 640×1240;
   quality 78), plus a flattened composite.

Flat, featureless subjects print as dull slabs; let extra white lines run through them so they read as carved.
Always produce a side-by-side comparison sheet (photo beside print) and check every print against its picture.

A manual route for a small site: trace each photograph into two or three flat layers in an illustration tool,
following the same rules (key layer for the drawing, tone for the body, bare paper for highlights).

### 9.3 Editorial illustrations

Generated with an image model from a written prompt, with a real photograph attached as reference for the
objects only. The prompt fixes: the technique (a hand-cut, hand-printed relief print), the paper colour and the
exact ink colours by hex, "flat ink fields only, no gradients, no photographic shading", highlights as unprinted
paper, slightly irregular edges and uneven coverage, slight misregistration, generous empty paper around the
subject, an asymmetric composition that leaves an open area for a headline, and "no text, letters, numbers,
signature, border or frame". Corrections are made by re-submitting the image with one stated change so facts
stay right.

Afterwards the printed sheet is removed in code: the sheet colour is estimated locally and each pixel is
"un-blended" against it, giving ink on transparency, so the picture sits on the page's own paper with no
rectangle. The dark-ground variant is computed from the same file (section 6.9). Sizes as built: wide 960 and
1536 px, tall 640 and 1024 px, WebP quality 70; 47–430 KB each.

### 9.4 Textures, edges, ornaments, numerals

- **Paper grain and ink mottle:** procedural, tileable noise (filtered in the frequency domain so the tile
  repeats without seams), plus short random fibres for the paper. Fixed random seeds, so rebuilding gives
  identical files. 17 KB and 27 KB.
- **Band edges:** a periodic random line exported as two SVG strips of about 8 KB each.
- **Ornaments and numerals:** generated once as solid black on white ("a printer's ornament in a contemporary
  fine-press book … slightly irregular hand-cut edges … no grey, no gradients, no text"), then cleaned of specks
  and traced to single-path SVGs with `fill="currentColor"`. Each is 2–20 KB (a full border strip 57 KB).
  Two-digit numerals are assembled from the ten traced digits.

### 9.5 Loading

Every image has explicit width and height. Everything is lazy-loaded with asynchronous decoding except the hero
illustration. Responsive `srcset` with truthful `sizes`. Prints use the 1× files on phones.

### 9.6 Honesty rules

1. **Every generated picture is labelled.** Its alternative text begins "Illustration:", and a visible caption
   or note says "Illustration" wherever it could be read as a photograph of the product.
2. **Real photographs keep factual captions** (what it is, and what it is not).
3. **Nothing generated is presented as a photograph**, and an illustration of a product is never a contents list
   or specification.
4. **No invented claims:** no made-up testimonials, prices, promises, durations, awards or steps. Anything
   unconfirmed is either left out or carries the dashed "pending" flag.
5. **Optional or not-included things are framed as such** wherever they appear.
6. **Non-live environments say so** on every page, and simulated steps look simulated (6.20).
7. **Placeholder media is labelled as a placeholder.**

## 10. UX rules

1. **One primary action per screen.** One filled button; everything else is an outline or an underlined word.
   The same action keeps the same wording everywhere.
2. **Structure of a selling page, in buying order:** what it is and the action (hero) → what you get, in one
   paragraph and three facts → how it works or how it is made (the sequence) → the full contents (the index) →
   proof you can watch or try → the physical product in real photographs → who is behind it → the order →
   questions → colophon. Each band answers one question.
3. **Calm transactional flow.** A form flow is one page of numbered groups (the numbers are a real sequence)
   with the summary beside it; the final group holds the consents and the one button. Sign-in, recovery and
   status pages are a single column: a title, a sentence, one form group.
4. **Status as separate facts.** Things that change independently are shown as separate rows with their own
   status and details. One is never derived from, or merged with, another.
5. **The browser never decides the truth.** A return page reads the status; it does not assert success.
6. **Errors.** Say what happened and what to do, next to the field and in a summary at the top that receives
   focus. Clear a field's error when the field is corrected. Error text is the only red text.
7. **Empty and waiting states.** Say plainly what is not there yet and what will happen ("Photo to come" in a
   toned slot; "Waiting for a choice"). Never fill a gap with a fake picture or lorem text.
8. **Copy tone.** Short declarative sentences. Statements end with a full stop. Second person. Concrete nouns
   from the subject. No superlatives, no exclamation marks, no urgency tricks, no countdowns. Sentence case
   everywhere; no all-caps.
9. **Language is a setting, not a market.** Switching language changes text and direction only.
10. **Emailed links that change account state** open a confirmation page with a button; the link alone changes
    nothing.

## 11. Accessibility and performance floor

These are minimums. A restyle that breaks one is not finished.

- **Contrast.** Text at least 4.5:1, large text and meaningful graphics at least 3:1, on every ground. The
  action colour is never text on paper.
- **Focus.** A 3px outline, 3px offset, on every focusable element: dark on paper and on the action colour, the
  action colour on the dark band, paper on the ground-ink band. Never removed without a replacement.
- **Keyboard.** Skip link first. Logical order that mirrors in RTL. Menus and disclosure rows are operable by
  keyboard.
- **Targets.** 44px minimum; controls 50px.
- **Zoom and width.** No sideways scroll at 320px or 390px. Nothing clipped at 200% zoom (test at half the usual
  desktop width).
- **Semantics.** One `h1`; real lists for sequences; native `details`, `progress`, `label`, `fieldset`.
  Decorative ornaments and duplicated numerals are hidden from assistive technology.
- **No JavaScript.** Content pages render completely; forms submit; menus are open; prints are finished.
- **Reduced motion.** Section 7.
- **Image weight.** As measured on the built site: about 610 KB of images on first load of the home page at
  phone width and under 400 KB on every other page. Recommendation: treat 650 KB and 400 KB as budgets.
- **Layout shift.** Explicit image dimensions; metric-matched fallback fonts; space reserved for notices that
  appear after load. Recommendation: stay under 0.05.
- **Fonts.** Preload only the font files the first screen really uses.
- **Paper print.** Receipts and policies print in black on white with no bands, masks or chrome.

## 12. Pitfalls actually hit, and the fix

| # | What went wrong | Fix |
|---|---|---|
| 1 | A print turned into opaque rectangles or lost its blend. A transform, opacity below 1, z-index, filter or isolation on a wrapper around `mix-blend-mode: multiply` layers creates a new stacking context, so the layers multiply against nothing | Never give a print's wrapper a stacking context. Mirror or rotate the `img` itself (`scale: -1 1`). If a wrapper must transform, put the paper background inside the same wrapper so the layers find it |
| 2 | Numerals vanished on a dark band. A rule that set list numerals to the dark ink "on any section that is not black" also matched a dark band with a different class name | Never hard-code a colour by negating a class. Set numeral colour from the ground's role variables, and check every list on every ground |
| 3 | Two-digit numerals wrapped onto two lines at mid widths and at 200% zoom: the numeral column was sized independently of the numeral's font size | Size the column from the same variable as the font (as built: column = 1.3 × numeral size) and add `white-space: nowrap` |
| 4 | Bidirectional punctuation. In RTL text, a full stop after an email address or amount jumped to its other side; "3-D Secure" rendered as "D Secure-3"; a bracketed reference split across lines | Wrap every left-to-right value in `<bdi dir="ltr">`, including values injected into translated sentences by placeholders. Review every RTL screen that shows an email, amount, code or reference |
| 5 | A print alone on the action-colour band read as a dark, shapeless lump. Multiply on a mid-tone ground kills the tone layer, and a dense key layer of a rounded subject has no readable outline | On that band use only a key layer with an open, recognisable outline, keep it small, or leave the band without a picture |
| 6 | Large, mostly empty colour bands on phones where a band held only a single small print | On phones drop the print or let the band shrink to its text |
| 7 | The same real photograph repeated (twice on one page, again on two others) because there were too few photographs; next to it an empty "photo to come" slot. Together they made the page look unfinished | Inventory the real photographs first and assign each to one place. If a page has no picture of its own, give it an editorial print or type only. At most one placeholder slot per site, none on a selling page. Keep plates static: a plate made sticky beside scrolling content reads as repetition |
| 8 | Page length. Ten sequence items each taking a full screen made the page endless | Compact units (about two per phone screen), two staggered columns on wide screens, tighter padding for bands on the long page, and no repeated sections |
| 9 | Footer three screens tall on phones, on every screen of the working flow | Recommendation: use a reduced footer (legal line, help, language) on working screens |
| 10 | Two primary buttons in a row: one in the closing band, another in the block directly below; gaps before the next section | One primary per screenful. Let the band's button scroll to the block, or merge the two |
| 11 | A "next" progress block filled with the action colour looked completed while the text said nothing was done | Only "done" is filled. "Next" is an outline |
| 12 | Stale errors. After a failed submit, corrected fields kept their red borders and messages, and the summary stayed | Clear a field's error state when its value becomes valid; update or remove the summary |
| 13 | Generated media that broke the rules of the system: a picture with no "Illustration" note where it looked like a photograph; a video poster in all-caps and in the wrong language | Audit every image and poster, including third-party and legacy media, against section 9.6 and the type rules. Posters are part of the page |
| 14 | Sticky header see-through at mid widths, so text showed through it while scrolling | The "scrolled" state must apply the opaque paper background at every breakpoint; test scrolling at tablet width |
| 15 | A sliver of paper between two dark bands looked like a rendering glitch (each band's rough edge reveals paper) | Where two ink bands meet, give the shared edge a straight mask, or merge them into one band |
| 17 | Layout shift from a notice inserted after load and from a picture without reserved space | Reserve the space; set dimensions |
| 18 | Fonts preloaded but unused on some pages (console warnings) | Preload per page, or not at all |
| 19 | Captions drifting away from their picture when the ink sits to one side of a transparent sheet | Align the caption under the ink (pad it), not under the sheet's edge |
| 20 | Mirroring told a lie: flipping an illustration of hands for RTL would show a left-handed action | Keep a list of images that must never be mirrored: hands, lettering, anything with a real-world handedness, and anything paired with a photograph |

(Pitfall 16 concerned the opening film and is omitted with it.)

## 13. Acceptance checklist

**Look and system**

- [ ] Every colour in the stylesheets is a token; the five palette roles are used only for their roles.
- [ ] The action colour is never text on paper; the seal colour appears only in the seal and in errors.
- [ ] No shadows, gradients (other than masks and the grain veil), glows, blur, glass effects or radii above 2px
  (except the seal and small status marks).
- [ ] Statements are in the heavy serif and end with a full stop; no all-caps labels, no eyebrow labels.
- [ ] Every photograph is a plate; no picture is a background or sits under text.
- [ ] Full prints stand on paper only; every print matches its plate.
- [ ] At most one ornament and one seal per screen; ornaments come only from the listed sources.
- [ ] Numerals appear only on real sequences.
- [ ] Each ink band has a stated reason; at most one action-colour band per page.
- [ ] Forms and other working screens carry no ornament, tilt or texture near controls.
- [ ] One primary button per screen.

**Honesty**

- [ ] Every generated image has "Illustration" in its alternative text and a visible note where needed.
- [ ] Real photographs have factual captions. No invented claims. Unconfirmed items are flagged or removed.
- [ ] Any simulated or test screen is unmistakable and excluded from production.

**Behaviour**

- [ ] Screens checked at 390px and 1440px in every language; no sideways scroll at 320px; usable at 200% zoom.
- [ ] RTL: mirrored layout, isolated left-to-right values, no misplaced punctuation, no mirrored hands or
  lettering.
- [ ] Contrast measured on every ground; a visible focus ring on every ground.
- [ ] Complete keyboard pass on the selling page and the working flow.
- [ ] Reduced motion: nothing animates, nothing is hidden.
- [ ] JavaScript off: pages render, forms submit, prints are finished.
- [ ] Image weight within budget; no layout shift from images, fonts or late notices.
- [ ] Existing URLs, form field names, analytics events, structured data and tests are unchanged and passing.
