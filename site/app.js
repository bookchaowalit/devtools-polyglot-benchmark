// Polyglot Benchmark Lab page: loads data/index.json (the run list), then data/runs/<id>.json for the run you open.
// Pure helpers are exported on window.PB for the Python smoke test's sake and for reading in the console.
// Same as DashTop in the Dashboard shell: keep --ds-top-height equal to the sticky bar (taller when it wraps with large
// text), so dashboard-shell.css's scroll-padding-top keeps focused controls clear of it.
(function () {
  var bar = document.querySelector(".ds-top");
  if (!bar || !window.ResizeObserver || !document.adoptedStyleSheets || typeof CSSStyleSheet !== "function") return;
  var sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = document.adoptedStyleSheets.concat(sheet);
  new ResizeObserver(function () { sheet.replaceSync(":root{--ds-top-height:" + Math.ceil(bar.getBoundingClientRect().height) + "px}"); }).observe(bar);
})();
(function () {
  const WORKLOADS = [
    { id: "W1-json", short: "W1 JSON", title: "W1 · JSON transform", what: "Parse 10,000 records, aggregate, sort, serialize. Each run is a fresh process.",
      metrics: [{ key: "wall_ms", label: "Wall time (ms) — lower is better", unit: "ms", higher: false, fmt: (v) => v.toFixed(1) },
                { key: "peak_rss_mib", label: "Peak RSS (MiB) — lower is better", unit: "MiB", higher: false, fmt: (v) => v.toFixed(1), single: true }] },
    { id: "W2-hash", short: "W2 Hash", title: "W2 · SHA-256 of 100 MiB", what: "Stream a file in 1 MiB chunks and hash it.",
      metrics: [{ key: "throughput_mib_s", label: "Throughput (MiB/s) — higher is better", unit: "MiB/s", higher: true, fmt: (v) => v.toFixed(0) },
                { key: "peak_rss_mib", label: "Peak RSS (MiB) — lower is better", unit: "MiB", higher: false, fmt: (v) => v.toFixed(1), single: true }] },
    { id: "W3-http-read", short: "W3 HTTP read", title: "W3 · HTTP read", what: "GET /items/{id} from an in-memory store, 50 concurrent connections.",
      metrics: [{ key: "rps", label: "Requests per second — higher is better", unit: "req/s", higher: true, fmt: (v) => Math.round(v).toLocaleString("en-US") },
                { key: "p95_ms", label: "p95 latency (ms) — lower is better", unit: "ms", higher: false, fmt: (v) => v.toFixed(2) },
                { key: "peak_rss_mib", label: "Server peak RSS (MiB) — lower is better", unit: "MiB", higher: false, fmt: (v) => v.toFixed(1), single: true }] },
    { id: "W4-http-db", short: "W4 HTTP + DB", title: "W4 · HTTP + PostgreSQL", what: "GET /db/items?after={id}&limit=50 — one indexed query per request, pool of 10 connections, 50 concurrent connections.",
      metrics: [{ key: "rps", label: "Requests per second — higher is better", unit: "req/s", higher: true, fmt: (v) => Math.round(v).toLocaleString("en-US") },
                { key: "p95_ms", label: "p95 latency (ms) — lower is better", unit: "ms", higher: false, fmt: (v) => v.toFixed(2) },
                { key: "peak_rss_mib", label: "Server peak RSS (MiB) — lower is better", unit: "MiB", higher: false, fmt: (v) => v.toFixed(1), single: true }] },
    { id: "W5-cold-start", short: "W5 Cold start", title: "W5 · Cold start", what: "Process start to first 200 on /health. This matters for services that sleep when idle.",
      metrics: [{ key: "ready_ms", label: "Time to ready (ms) — lower is better", unit: "ms", higher: false, fmt: (v) => v.toFixed(0) }] },
  ];
  // The first metric of each workload is its headline: the one the winners summary ranks.
  const DELTAS = [
    { wl: "W1-json", key: "wall_ms", label: "W1 wall time", unit: "ms", higher: false },
    { wl: "W3-http-read", key: "rps", label: "W3 requests/s", unit: "req/s", higher: true },
    { wl: "W3-http-read", key: "p95_ms", label: "W3 p95 latency", unit: "ms", higher: false },
    { wl: "W4-http-db", key: "rps", label: "W4 requests/s", unit: "req/s", higher: true },
    { wl: "W4-http-db", key: "p95_ms", label: "W4 p95 latency", unit: "ms", higher: false },
    { wl: "W4-http-db", key: "peak_rss_mib", label: "W4 peak RSS", unit: "MiB", higher: false, single: true },
    { wl: "W5-cold-start", key: "ready_ms", label: "Cold start", unit: "ms", higher: false },
  ];
  // Language colours (CSS: --pb-*). The legend names each language, so the colour is never the only cue.
  const LANGUAGES = [
    { id: "python", label: "Python" },
    { id: "typescript", label: "TypeScript" },
    { id: "go", label: "Go" },
    { id: "rust", label: "Rust" },
  ];

  const el = (tag, attrs = {}, text) => { const n = document.createElement(tag); Object.assign(n, attrs); if (text !== undefined) n.textContent = text; return n; };
  const pill = (tone, text) => { const p = el("span", { className: "ds-pill" }, text); p.dataset.tone = tone; return p; };

  /** Compare a variant with its parent: the change in percent and a word, so better/worse never rests on colour. */
  function verdict(parent, variant, higherIsBetter) {
    const pct = (variant / parent - 1) * 100;
    if (Math.abs(pct) < 3) return { pct, word: "same", tone: "grey" };
    const better = higherIsBetter ? pct > 0 : pct < 0;
    return { pct, word: better ? "better" : "worse", tone: better ? "green" : "red" };
  }

  function metricOf(run, lane, d) {
    const r = run.results.find((x) => x.lane === lane && x.workload === d.wl && x.metrics);
    if (!r) return undefined;
    const v = r.metrics[d.key];
    return d.single ? v : v.median;
  }

  /** The median of a metric, or the one value per run for single metrics. */
  function medianOf(metrics, m) {
    const v = metrics[m.key];
    return m.single ? v : v.median;
  }

  /** A language id the page has a colour for; anything else is "other". */
  function langKey(id) {
    return LANGUAGES.some((l) => l.id === id) ? id : "other";
  }

  /** Best first: lowest for a lower-is-better metric, highest for higher-is-better. Ties keep lane-name order. */
  function rankRows(rows, m) {
    const sign = m.higher ? -1 : 1;
    return rows.slice().sort((a, b) => sign * (a.v - b.v) || (a.lane < b.lane ? -1 : a.lane > b.lane ? 1 : 0));
  }

  /**
   * One entry per workload: the lanes that passed the contract, ranked on the headline metric, the winner, the
   * runner-up, and the margin: how far the winner beats the runner-up, in percent of the runner-up's value.
   * Variant lanes count as entries, since each one is a language or framework setup measured on this run.
   */
  function winnersOf(run) {
    return WORKLOADS.map((w) => {
      const m = w.metrics[0];
      const rows = rankRows(run.results.filter((x) => x.workload === w.id && x.metrics)
        .map((x) => ({ lane: x.lane, lang: langKey(x.runtime?.language), v: medianOf(x.metrics, m) })), m);
      const [winner, runnerUp] = rows;
      const margin = winner && runnerUp && runnerUp.v > 0
        ? ((m.higher ? winner.v - runnerUp.v : runnerUp.v - winner.v) / runnerUp.v) * 100
        : undefined;
      return { workload: w, metric: m, rows, winner, runnerUp, margin };
    });
  }

  /** "a unit → b unit" for one variant row, so every number says what it measures. */
  function formatDelta(d, a, b) {
    return `${a.toFixed(2)} ${d.unit} → ${b.toFixed(2)} ${d.unit}`;
  }

  function panel(title, what, id) {
    const section = el("section", { className: "ds-panel" });
    if (id) section.id = id;
    const head = el("div", { className: "ds-panel-head" });
    const box = el("div");
    box.append(el("h2", {}, title));
    if (what) box.append(el("p", { className: "pb-what" }, what));
    head.append(box);
    section.append(head);
    return section;
  }

  function renderVariants(run) {
    const byLane = new Map(run.results.filter((r) => r.parent).map((r) => [r.lane, r]));
    const variants = (run.lanes || [...byLane.keys()]).filter((l) => byLane.has(l)).map((l) => byLane.get(l));
    if (!variants.length) return null;
    const card = panel("Variants vs parent", "Each variant changes one thing and runs on the same machine as its parent. Changes under 3% are within run-to-run noise and marked “same”.", "variants");
    for (const v of variants) {
      const block = el("details", { className: "pb-variant" });
      const head = el("summary");
      const tally = { better: 0, worse: 0, same: 0 };
      head.append(el("h3", { className: "pb-lane" }, v.lane));
      block.append(head);
      const list = el("ul", { className: "ds-rows" });
      for (const d of DELTAS) {
        const a = metricOf(run, v.parent, d), b = metricOf(run, v.lane, d);
        const row = el("li", { className: "ds-row" });
        row.append(el("span", { className: "ds-row-name" }, d.label));
        if (a === undefined || b === undefined) {
          row.append(el("span", { className: "ds-row-detail" }, "Not measured for both lanes"), el("span", { className: "ds-row-value" }, "—"));
        } else {
          const r = verdict(a, b, d.higher);
          tally[r.word] += 1;
          const value = el("span", { className: "ds-row-value pb-verdict" }, `${r.pct > 0 ? "+" : ""}${r.pct.toFixed(0)}% `);
          value.append(pill(r.tone, r.word));
          row.append(el("span", { className: "ds-row-detail" }, formatDelta(d, a, b)), value);
        }
        list.append(row);
      }
      const counts = Object.keys(tally).filter((word) => tally[word]).map((word) => `${tally[word]} ${word}`).join(", ");
      head.append(el("p", {}, `${v.change || "One change"} · against ${v.parent}${counts ? ` · ${counts}` : ""}`));
      block.append(list);
      card.append(block);
    }
    return card;
  }

  function swatch(lang) {
    const s = el("span", { className: "pb-swatch" });
    s.dataset.lang = lang;
    s.setAttribute("aria-hidden", "true");
    return s;
  }

  /** The colour key for the bars: one chip per language that has a lane in this run. */
  function renderLegend(run) {
    const present = new Set(run.results.map((x) => langKey(x.runtime?.language)));
    const legend = el("div", { className: "pb-legend" });
    legend.append(el("span", { className: "pb-legend-title" }, "Bar colour shows the language:"));
    for (const l of [...LANGUAGES, { id: "other", label: "Other" }]) {
      if (!present.has(l.id)) continue;
      const chip = el("span", { className: "pb-chip" });
      chip.append(swatch(l.id), el("span", {}, l.label));
      legend.append(chip);
    }
    return legend;
  }

  function renderWinners(run) {
    const card = panel("Winners by workload", "The fastest lane on each workload's headline metric (its first one), by median, within this run. The margin is how far the winner beats the runner-up; under 3% counts as within noise, as in the variant table.");
    const list = el("ul", { className: "ds-rows pb-winners" });
    for (const w of winnersOf(run)) {
      const row = el("li", { className: "ds-row" });
      row.append(el("span", { className: "ds-row-name" }, w.workload.title));
      if (!w.winner) {
        row.append(el("span", { className: "ds-row-detail" }, "No lane was measured in this run."), el("span", { className: "ds-row-value" }, "—"));
      } else {
        const { winner, runnerUp, margin, metric: m } = w;
        const detail = el("span", { className: "ds-row-detail" });
        detail.append(swatch(winner.lang), el("span", { className: "pb-lane" }, winner.lane),
          el("span", {}, runnerUp ? ` · runner-up ${runnerUp.lane}, ${m.fmt(runnerUp.v)} ${m.unit}` : " · no runner-up measured"));
        const text = !runnerUp ? "Only lane measured" : margin === undefined ? "No margin" : margin < 3 ? "Within 3%" : `Leads by ${margin.toFixed(1)}%`;
        const value = el("span", { className: "ds-row-value pb-verdict" }, `${m.fmt(winner.v)} ${m.unit} `);
        value.append(pill(margin !== undefined && margin >= 3 ? "green" : "grey", text));
        row.append(detail, value);
      }
      list.append(row);
    }
    card.append(list);
    return card;
  }

  /** Section id for a workload, e.g. "w1-json", so each one can be linked to. */
  const sectionId = (w) => w.id.toLowerCase();

  /** Jump links to the sections this run shows: Variants (when the run has any), then W1–W5. Sticks under the top bar. */
  function renderJumpLinks(hasVariants) {
    const nav = el("nav", { className: "pb-toc" });
    nav.setAttribute("aria-label", "Jump to section");
    const list = el("ul");
    const links = (hasVariants ? [{ href: "#variants", text: "Variants" }] : [])
      .concat(WORKLOADS.map((w) => ({ href: `#${sectionId(w)}`, text: w.short })));
    for (const l of links) {
      const li = el("li");
      li.append(el("a", { href: l.href }, l.text));
      list.append(li);
    }
    nav.append(list);
    return nav;
  }

  function renderRun(run) {
    const cards = document.getElementById("cards");
    cards.replaceChildren();
    delete cards.dataset.loading;
    const r = run.runner;
    const status = document.getElementById("status");
    status.replaceChildren(el("strong", {}, `${run.group || "core"} · ${r.kind} runner`),
      el("span", {}, `${r.cpu_model || r.machine} · ${r.vcpu} vCPU · commit ${run.commit.slice(0, 7)} · ${run.settings.repeats} repeats · load generator ${run.load_generator}`));
    const variants = renderVariants(run);
    cards.append(renderJumpLinks(Boolean(variants)), renderLegend(run), renderWinners(run));
    if (variants) cards.append(variants);

    for (const w of WORKLOADS) {
      const rows = run.results.filter((x) => x.workload === w.id);
      const card = panel(w.title, w.what, sectionId(w));
      if (!rows.length) { card.append(el("p", { className: "pb-empty" }, "Not measured in this run.")); cards.append(card); continue; }
      // The headline metric stays open; the others fold, so the page reads as an overview first.
      const [, ...others] = w.metrics;
      let more = null;
      if (others.length) {
        more = el("details", { className: "pb-more" });
        more.append(el("summary", {}, `More: ${others.map((m) => m.label.split(" — ")[0]).join(", ")}`));
      }
      for (const m of w.metrics) {
        const target = m === w.metrics[0] ? card : more;
        target.append(el("h3", { className: "pb-metric" }, m.label));
        // Best first. For a lower-is-better metric the best lane has the shortest bar, so read each list from the top.
        const vals = rankRows(rows.filter((x) => x.metrics).map((x) => {
          const v = x.metrics[m.key];
          const lang = langKey(x.runtime?.language);
          return m.single ? { lane: x.lane, lang, v } : { lane: x.lane, lang, v: v.median, lo: v.min, hi: v.max };
        }), m);
        const max = Math.max(...vals.map((x) => x.hi ?? x.v));
        const list = el("ul", { className: "ds-rows" });
        for (const x of vals) {
          const row = el("li", { className: "ds-row" });
          const meter = el("span", { className: "ds-meter" });
          meter.setAttribute("aria-hidden", "true");
          meter.dataset.lang = x.lang;
          const fill = el("span");
          fill.style.width = `${max > 0 ? Math.max(1, (x.v / max) * 100) : 0}%`;
          meter.append(fill);
          row.append(el("span", { className: "ds-row-name pb-lane" }, x.lane),
            el("span", { className: "ds-row-detail" }, x.lo !== undefined && x.hi > x.lo ? `median · range ${m.fmt(x.lo)}–${m.fmt(x.hi)}` : m.single ? "one value per run" : "median"),
            el("span", { className: "ds-row-value" }, m.fmt(x.v)), meter);
          list.append(row);
        }
        target.append(list);
        for (const x of rows.filter((y) => !y.metrics)) card.append(el("p", { className: "pb-empty" }, `${x.lane}: failed the contract, so it was not measured.`));
      }
      if (more) card.append(more);
      const d = el("details", { className: "pb-record" });
      const pre = el("pre", {}, JSON.stringify(rows.map((x) => ({ lane: x.lane, runtime: x.runtime, contract_passed: x.contract_passed, metrics: x.metrics })), null, 2));
      pre.tabIndex = 0;
      d.append(el("summary", {}, "Run record (raw JSON)"), pre);
      card.append(d);
      cards.append(card);
    }
  }

  function showMessage(title, text, loading = false) {
    document.getElementById("status").replaceChildren(el("strong", {}, title), el("span", {}, text));
    const cards = document.getElementById("cards");
    cards.replaceChildren();
    if (loading) cards.dataset.loading = "fetch"; // keeps the room, so what follows does not jump up and down
    else delete cards.dataset.loading;
  }

  // Each openRun takes a number; only the latest one may touch the page, so a slower answer (or failure) for a run
  // picked earlier never replaces the run picked last.
  let latestRequest = 0;
  async function openRun(meta) {
    const request = ++latestRequest;
    showMessage("Loading run…", `${meta.started_at.slice(0, 16).replace("T", " ")} UTC · ${meta.group || "core"}`, true);
    try {
      const res = await fetch(`data/runs/${encodeURIComponent(meta.id)}.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const run = await res.json();
      if (request === latestRequest) renderRun(run);
    } catch (error) {
      if (request === latestRequest) showMessage("This run could not be loaded", `${error.message}. Try another run or reload the page.`);
    }
  }

  async function start() {
    const select = document.getElementById("run");
    document.getElementById("cards").dataset.loading = "fetch";
    try {
      const res = await fetch("data/index.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const runs = (await res.json()).runs.slice().reverse();
      select.replaceChildren();
      if (!runs.length) { showMessage("No published runs yet", "Results appear here after the first benchmark run is published."); return; }
      runs.forEach((run, i) => select.append(el("option", { value: String(i) }, `${run.started_at.slice(0, 16).replace("T", " ")} UTC · ${run.group || "core"} (${run.runner.kind})`)));
      select.disabled = false;
      select.addEventListener("change", () => openRun(runs[Number(select.value)]));
      await openRun(runs[0]);
    } catch (error) {
      select.replaceChildren(el("option", {}, "No runs"));
      showMessage("The run list could not be loaded", `${error.message}. Reload the page to try again.`);
    }
  }

  window.PB = { verdict, rankRows, winnersOf, formatDelta, langKey, renderJumpLinks };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
