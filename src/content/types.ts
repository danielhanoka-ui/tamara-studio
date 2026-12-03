/** Typed content blocks rendered by Prose.tsx. `x` is the Hebrew text; `**bold**`, `*italic*` and `[placeholder]` are marked up at render time. */
export type Block =
  | { k: "h2"; x: string }
  | { k: "p"; x: string }
  | { k: "em"; x: string }
  | { k: "c"; n: string; x: string }
  | { k: "ul"; items: string[] }
  | { k: "table"; head: string[]; rows: string[][] };

export type LegalDocument = {
  title: string;
  blocks: Block[];
};
