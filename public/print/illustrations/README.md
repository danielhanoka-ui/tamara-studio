# Editorial illustrations

Relief-print illustrations generated with an image model (`graphics/print-illustrations/generate.py`), then
turned into ink on transparency (`process.py`). They are illustrations, not photographs of products: every use
has alternative text beginning "איור:" and, where it could be read as a product photograph, a visible caption
"איור". At most one per page head. On paper or blush grounds only; never on the action band. Never mirrored: two
of them show hands.

| File base | Sizes (width) | Shows | Suggested alt |
|---|---|---|---|
| `pour-tall` | 480, 800 | Two hands pouring resin from a cup into a round mould; the hands run off the sheet's right edge | איור: שתי ידיים יוצקות שרף מכוס אל תבנית עגולה |
| `pour-wide` | 720, 1200 | The same act, wide, on a long ground line | איור: שתי ידיים יוצקות שרף מכוס אל תבנית עגולה |
| `candlesticks` | 560, 900 | A pair of cast candlesticks with lit candles on a round tray, and a pomegranate | איור: זוג פמוטים עם נרות דולקים על מגש עגול, ולצדם רימון |
| `worktable` | 720, 1200 | Pigment jars, a mixing cup with a stirring stick, a folded cloth and a marbled round tray | איור: שולחן העבודה בסטודיו: צנצנות פיגמנט, כוס ערבוב, מטלית ומגש עגול |
| `tray` | 720, 1200 | One round cast tray with a poured marbled pattern | איור: מגש עגול ביציקת שרף בדוגמת שיש |

File names are `<base>-<width>.webp`; give `srcset` both widths with a truthful `sizes`.
