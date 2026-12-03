"""Generates the editorial relief-print illustrations through the OpenAI image API.

Usage: python3 generate.py <name> [<name> ...]   (names from PROMPTS below; no argument lists them)
Reads the API key from OPENAI_API_KEY. Raw sheets are written to raw/<name>.png.
"""
import base64, json, os, sys, urllib.error, urllib.request

MODEL = "gpt-image-2"

STYLE = (
    "A hand-cut, hand-printed relief print (a linocut) in a contemporary fine-press style, printed on warm ivory "
    "paper of colour #FEF7F6. Exactly three flat inks and nothing else: dark wine #391012 for the key drawing "
    "(outlines, cut lines, hatching that follows the form and thickens in shadow, a short ground line under the "
    "subject), dusty rose #C88E90 for the main body tone, deep burgundy #571E32 as the second colour. Flat ink "
    "fields only: no gradients, no photographic shading, no soft shadows, no grey. Highlights are left as bare "
    "unprinted paper. Slightly irregular hand-cut edges, slightly uneven ink coverage, and a small misregistration "
    "between the colour layers and the key drawing. Generous empty paper around the subject, which stays whole "
    "inside the sheet. No text, no letters, no numbers, no signature, no border, no frame, no watermark. "
)

PROMPTS = {
    # Hero, tall sheet: the act the studio is about. Subject low and towards one side, open paper above.
    "pour-tall": ("1024x1536", STYLE + "Subject: two hands tilting a small cup and pouring a ribbon of liquid resin "
        "into a round shallow mould that stands on a table edge; a few drops in mid-air. The hands enter from the "
        "upper right. The mould and its ground line sit in the lower third of the sheet; the upper left of the "
        "sheet is open paper. Five fingers on each hand, drawn simply and correctly."),
    "pour-wide": ("1536x1024", STYLE + "Subject: two hands tilting a small cup and pouring a ribbon of liquid resin "
        "into a round shallow mould that stands on a table; a few drops in mid-air. The whole subject sits in the "
        "right half of the sheet on a long horizontal ground line; the left half is open paper. Five fingers on "
        "each hand, drawn simply and correctly."),
    # Judaica: what is offered.
    "candlesticks": ("1024x1536", STYLE + "Subject: a pair of short, rounded hand-cast candlesticks with lit "
        "candles standing on a small round tray, with one pomegranate beside the tray. Simple, sturdy, handmade "
        "forms. The subject sits in the lower half on a short ground line; the upper part of the sheet is open "
        "paper."),
    # The studio table: who is behind it.
    "worktable": ("1536x1024", STYLE + "Subject: a still life on a studio worktable seen slightly from above: three "
        "small glass jars of pigment powder, a wooden stirring stick resting across a mixing cup, a folded cloth, "
        "and one finished round tray leaning at the back, its inside a plain poured marbled pattern of the two colour inks and bare paper with no drawn motif, leaf or picture on it. Arranged on the left two thirds of the sheet on a long "
        "ground line; the right third is open paper."),
    # A finished piece for the catalogue head.
    "tray": ("1024x1024", STYLE + "Subject: one round hand-cast tray seen from slightly above, with a poured "
        "marbled pattern inside it made of the two colour inks and bare paper, and a thin rim. Centred low on a "
        "short ground line, with open paper around it."),
}

def generate(name):
    size, prompt = PROMPTS[name]
    body = json.dumps({"model": MODEL, "prompt": prompt, "size": size, "quality": "high", "n": 1}).encode()
    req = urllib.request.Request("https://api.openai.com/v1/images/generations", data=body,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}"})
    with urllib.request.urlopen(req, timeout=600) as r:
        data = json.load(r)
    os.makedirs("raw", exist_ok=True)
    open(f"raw/{name}.png", "wb").write(base64.b64decode(data["data"][0]["b64_json"]))
    print(name, "ok", data.get("usage"))

if __name__ == "__main__":
    names = sys.argv[1:]
    if not names:
        print("\n".join(PROMPTS)); sys.exit(0)
    for n in names:
        try:
            generate(n)
        except urllib.error.HTTPError as e:
            print(n, "HTTP", e.code, e.read()[:500].decode("utf-8", "replace"))
