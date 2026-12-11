# Design — Polyglot Benchmark Lab results page (`site/`)

**Identity (2026-12-11): race lanes.** A dark slate track where every language keeps one fixed colour, bars run
in striped lanes and each workload's winner crosses a chequered finish line.

Structure and behaviour come from the shared Dashboard shell (`site/dashboard-shell.css`, byte-identical copy,
see `site/DASHBOARD.md`); the look is the block at the end of `site/site.css`, which overrides the `--ds-*`
tokens. One dark theme in light and dark alike (`color-scheme: dark`).

## Fonts

- **JetBrains Mono** for the brand, headings, lane names, numbers and pills
  (`site/fonts/jetbrains-mono-latin.woff2`, OFL, license in `site/fonts/LICENSE-jetbrains-mono.txt`).
- **Geist** for running text (unchanged, `site/fonts/geist-latin.woff2`). Both self-hosted and preloaded.

## Palette and contrast

| Token | Value | Checked against |
|---|---|---|
| `--ds-bg` / `--ds-surface` | `#12171d` / `#1b222b` | — |
| `--ds-fg` | `#e8edf3` | 15.3:1 on bg, 13.6:1 on surface |
| `--ds-muted` | `#a9b4c2` | 8.6:1 on bg, 7.6:1 on surface |
| `--ds-accent` | `#7cc4ff` links | 8.6:1 on surface |
| `--pb-track` | `#2b3440` bar track, dashed lane lines `rgb(232 237 243 / 45%)` | — |
| Language bars | Python `#2997ff`, TypeScript `#c08be0`, Go `#4fd1c5`, Rust `#ffb36b`, other `#c7c7cc` | 4.2 / 4.8 / 6.8 / 7.1 / 7.5:1 on the track (3:1 needed); the legend names each |
| `--ds-field-line` | `#8592a3` | 5.1:1 on surface |
| `--ds-focus` | `#ffd166` | 12.5:1 on bg |

## Signature

- **Lane stripes:** every bar's track is a lane with dashed lines along both edges (`.ds-meter`).
- **Finish line:** each row of *Winners by workload* starts with a two-square chequered flag strip
  (`.pb-winners .ds-row::before`); the top bar ends in a start line in the four language colours.
- Jump links are 44 px tall (were 36 px).
