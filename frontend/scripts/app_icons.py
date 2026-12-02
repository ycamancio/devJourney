"""The icons for the home screen and notifications, rendered once from the devJourney mark.

Same shapes as components/Logo.tsx and public/logo.svg: five loaves and two fishes, dark ink on cream.
Rendered headless with Playwright, as the end-to-end checks in e2e/ are:  python frontend/scripts/app_icons.py

The maskable icon is cropped by Android, so the mark sits smaller on a full cream square. The Apple touch icon is
full bleed: iOS rounds it itself. The badge is one colour: Android tints everything that is not transparent.
"""

from __future__ import annotations

from pathlib import Path

from playwright.sync_api import sync_playwright

PUBLIC = Path(__file__).resolve().parents[1] / "public"

INK = "#3B2A1A"
CREAM = "#F5EAD9"
# The loaves, their scores and the fishes, in a 512 square.
MARK = """  <rect x="73" y="64" width="134" height="52" rx="26" fill="#3B2A1A"/>
  <line x1="102" y1="80" x2="118" y2="100" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <line x1="132" y1="80" x2="148" y2="100" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <line x1="162" y1="80" x2="178" y2="100" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <rect x="69" y="141" width="142" height="58" rx="29" fill="#3B2A1A"/>
  <line x1="102" y1="160" x2="118" y2="180" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <line x1="132" y1="160" x2="148" y2="180" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <line x1="162" y1="160" x2="178" y2="180" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <rect x="66" y="220" width="148" height="60" rx="30" fill="#3B2A1A"/>
  <line x1="102" y1="240" x2="118" y2="260" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <line x1="132" y1="240" x2="148" y2="260" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <line x1="162" y1="240" x2="178" y2="260" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <rect x="69" y="301" width="142" height="58" rx="29" fill="#3B2A1A"/>
  <line x1="102" y1="320" x2="118" y2="340" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <line x1="132" y1="320" x2="148" y2="340" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <line x1="162" y1="320" x2="178" y2="340" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <rect x="73" y="384" width="134" height="52" rx="26" fill="#3B2A1A"/>
  <line x1="102" y1="400" x2="118" y2="420" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <line x1="132" y1="400" x2="148" y2="420" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <line x1="162" y1="400" x2="178" y2="420" stroke="#F5EAD9" stroke-width="5" stroke-linecap="round"/>
  <polygon points="307,156 274,146 294,170 274,194 307,184" fill="#3B2A1A"/>
  <path d="M307,170 Q342,142 397,154 Q417,164 417,170 Q417,176 397,186 Q342,198 307,170 Z" fill="#3B2A1A"/>
  <polygon points="357,152 372,132 387,156" fill="#3B2A1A"/>
  <path d="M390,156 Q396,170 390,184" stroke="#F5EAD9" stroke-width="4" fill="none"/>
  <circle cx="400" cy="166" r="5" fill="#F5EAD9"/>
  <path d="M415,172 Q420,174 415,178" stroke="#F5EAD9" stroke-width="3" fill="none"/>
  <polygon points="307,336 274,326 294,350 274,374 307,364" fill="#3B2A1A"/>
  <path d="M307,350 Q342,322 397,334 Q417,344 417,350 Q417,356 397,366 Q342,378 307,350 Z" fill="#3B2A1A"/>
  <polygon points="357,332 372,312 387,336" fill="#3B2A1A"/>
  <path d="M390,336 Q396,350 390,364" stroke="#F5EAD9" stroke-width="4" fill="none"/>
  <circle cx="400" cy="346" r="5" fill="#F5EAD9"/>
  <path d="M415,352 Q420,354 415,358" stroke="#F5EAD9" stroke-width="3" fill="none"/>"""


def tile(s: int) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="{s}" height="{s}">
  <rect width="512" height="512" rx="128" fill="{CREAM}"/>{MARK}</svg>"""


def full(s: int, m: float) -> str:
    # The mark spans about 66 to 420 across and 64 to 436 down; its middle goes to the middle of the square.
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="{s}" height="{s}">
  <rect width="512" height="512" fill="{CREAM}"/>
  <g transform="translate(256 256) scale({m}) translate(-243 -250)">{MARK}</g></svg>"""


def bleed(s: int) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="{s}" height="{s}">
  <rect width="512" height="512" fill="{CREAM}"/>{MARK}</svg>"""


def badge(s: int) -> str:
    # White on clear: the silhouettes alone, the scores and the eyes cut out, so the status bar shows the shapes.
    cut = MARK.replace(INK, "#fff").replace(CREAM, "#000")
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 40 432 432" width="{s}" height="{s}">
  <mask id="m"><rect width="512" height="512" fill="#000"/>{cut}</mask>
  <rect width="512" height="512" fill="#fff" mask="url(#m)"/></svg>"""


PICTURES = [
    ("icon-192.png", tile(192), 192),
    ("icon-512.png", tile(512), 512),
    ("icon-maskable-512.png", full(512, 0.8), 512),
    ("apple-touch-icon.png", bleed(180), 180),
    ("badge-96.png", badge(96), 96),
]

if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name, svg, size in PICTURES:
            page = browser.new_page(viewport={"width": size, "height": size})
            page.set_content(f'<body style="margin:0;background:transparent">{svg}</body>')
            page.locator("svg").screenshot(path=str(PUBLIC / name), omit_background=True)
            page.close()
            print("written:", name)
        browser.close()
