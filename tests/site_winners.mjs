// Loads site/app.js with a stub DOM (no page, no fetch) and prints the winner, ranking and unit helpers for a
// small fixture run as one JSON line. Run by tests/test_site.py.
import { readFileSync } from "node:fs";
import vm from "node:vm";

const stub = () => ({ dataset: {}, style: {}, setAttribute() {}, addEventListener() {} });
// readyState "loading" with a no-op addEventListener: start() never runs, so no fetch is made.
const document = { readyState: "loading", createElement: stub, getElementById: () => null, querySelector: () => null, addEventListener() {} };
const ctx = vm.createContext({ document, fetch: () => new Promise(() => {}), console, Map, Set, Promise, JSON, Math, Number, String, Error, encodeURIComponent });
ctx.window = ctx;
vm.runInContext(readFileSync(new URL("../site/app.js", import.meta.url), "utf8"), ctx);
const PB = ctx.PB;

const lane = (workload, id, language, metrics) => ({ workload, lane: id, runtime: { language }, metrics });
const run = {
  results: [
    // W1 is lower-is-better. rust-axum ties typescript-fastify on 80 ms, so the lane name breaks the tie.
    lane("W1-json", "python-fastapi", "python", { wall_ms: { median: 120 }, peak_rss_mib: 50 }),
    lane("W1-json", "typescript-fastify", "typescript", { wall_ms: { median: 80 }, peak_rss_mib: 40 }),
    lane("W1-json", "rust-axum", "rust", { wall_ms: { median: 80 }, peak_rss_mib: 20 }),
    lane("W1-json", "go-nethttp", "go", { wall_ms: { median: 100 }, peak_rss_mib: 30 }),
    // A lane that failed the contract has no metrics and must not be ranked.
    { workload: "W1-json", lane: "ruby-x", runtime: { language: "ruby" } },
    // W3 is higher-is-better. go-gin is a variant of go-nethttp, and it counts as an entry.
    lane("W3-http-read", "python-fastapi", "python", { rps: { median: 1000 } }),
    lane("W3-http-read", "rust-axum", "rust", { rps: { median: 4000 } }),
    lane("W3-http-read", "go-nethttp", "go", { rps: { median: 5000 } }),
    lane("W3-http-read", "go-gin", "go", { rps: { median: 6000 } }),
    // W5 has one measured lane, so there is no runner-up and no margin.
    lane("W5-cold-start", "rust-axum", "rust", { ready_ms: { median: 300 } }),
  ],
};

const summary = (w) => ({
  workload: w.workload.id,
  winner: w.winner?.lane ?? null,
  winnerValue: w.winner?.v ?? null,
  runnerUp: w.runnerUp?.lane ?? null,
  margin: w.margin === undefined ? null : Math.round(w.margin * 100) / 100,
  ranked: w.rows.map((r) => r.lane),
});
const winners = PB.winnersOf(run).map(summary);

const lowerFirst = PB.rankRows([{ lane: "b", v: 2 }, { lane: "a", v: 2 }, { lane: "c", v: 1 }], { higher: false }).map((r) => r.lane);
const higherFirst = PB.rankRows([{ lane: "a", v: 1 }, { lane: "b", v: 3 }, { lane: "c", v: 2 }], { higher: true }).map((r) => r.lane);

console.log(JSON.stringify({
  winners,
  lowerFirst,
  higherFirst,
  delta: PB.formatDelta({ unit: "ms" }, 1.07, 1),
  langs: [PB.langKey("go"), PB.langKey("ruby"), PB.langKey(undefined)],
}));
