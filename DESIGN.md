# Design — Polyglot Benchmark Lab results page (`site/`)

**Identity (2026-12-11, round 2): stadium.** A bright athletics stadium in daylight: the top bar is the clay running
track, the page is the white infield, every language runs in its own lane and each workload's winner crosses a
chequered finish line. The footer is the mown grass infield.

Round 1 put the page on a dark slate track with a four-colour strip under the header; the reviewer found it read
like the other dark dashboards (chat playground, sentiment). Round 2 moves it off the dark page entirely, so it now
shares nothing at a glance with those two: light page, clay and grass, condensed italic board type.

Structure and behaviour come from the shared Dashboard shell (`site/dashboard-shell.css`, byte-identical copy,
see `site/DASHBOARD.md`); the look is the block at the end of `site/site.css`, which overrides the `--ds-*`
tokens. Daylight is the main theme; visitors who prefer dark get the same stadium at night (`prefers-color-scheme: dark`:
dark infield `#0e1512` / `#18211c`, text `#eef3ee` 16.5:1, links `#ff9b82` 8.1:1, lighter bar colours 6.2:1 or more on the
dark lane `#2b1c17`). The clay track and the grass keep their colours in both.

## Fonts

- **Barlow Condensed** 800 italic and 700 for the brand, page and panel titles, metric names, jump links and footer
  links, in caps, like stadium boards (`site/fonts/barlow-condensed-latin-*.woff2`, OFL, licence in
  `site/fonts/LICENSE-barlow-condensed.txt`).
- **JetBrains Mono** for lane names, numbers, pills and the tagline (`site/fonts/jetbrains-mono-latin.woff2`, OFL).
- **Geist** for running text (`site/fonts/geist-latin.woff2`). All self-hosted; Barlow and JetBrains preloaded.

## Palette and contrast

| Token | Value | Checked against |
|---|---|---|
| `--ds-bg` / `--ds-surface` | `#f2f5f0` infield white / `#ffffff` | — |
| `--ds-fg` | `#13201a` | 15.3:1 on bg, 16.8:1 on surface |
| `--ds-muted` | `#46564c` | 7.1:1 on bg, 7.8:1 on surface |
| `--ds-accent` (links, focus) | `#9a2f1a` | 7.5:1 on surface, 6.8:1 on bg |
| `--pb-clay` track (top bar, panel strips) | `#b0412b` | white 5.8:1, tagline `#ffe4da` 4.8:1 |
| `--pb-grass` / `--pb-grass-2` footer stripes | `#2c6a3a` / `#34773f` | white links 6.5:1 / 5.5:1 |
| `--pb-clay-pale` bar lane | `#f7e6de` with white lane lines | — |
| Language bars | Python `#1a5fb4`, TypeScript `#8340a8`, Go `#00695f`, Rust `#b8460c`, other `#5f6670` | 5.2 / 5.3 / 5.4 / 4.4 / 4.8:1 on the lane (3:1 needed); the legend names each |
| `--ds-field-line` | `#6f7d73` | 4.3:1 on surface |
| pills | shell light tones (green `#136c2e` on `#e3f5e8` 5.8:1, grey `#4b5250` on `#e9ede7` 6.8:1) | — |

## Signature

- **Header = running track:** clay bar with three white lane lines, a stadium-oval mark (SVG: track, grass infield,
  start line) before the name, and the hub link as a white-outlined plate.
- **Panels start on the track:** every results panel opens with a 14px clay strip with white lane lines and a start
  line.
- **Lanes:** every bar runs in a pale clay lane with white lines along both edges (`.ds-meter`).
- **Finish line:** each row of *Winners by workload* starts with a chequered flag strip.
- **Jump links** are lane plates with a clay edge; **footer** is mown grass (alternating stripes) under a white
  touch line, links in white board type.
- Jump links and footer links are 44 px tall.
