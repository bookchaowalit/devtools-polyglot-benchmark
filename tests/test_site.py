"""The static results page stays on the Dashboard shell and the site floor (stdlib only)."""

import json
import re
import shutil
import subprocess
import unittest
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"


class SiteTest(unittest.TestCase):
    def setUp(self):
        self.html = (SITE / "index.html").read_text()

    def test_uses_the_shell_and_a_self_hosted_font(self):
        self.assertIn('href="dashboard-shell.css"', self.html)
        self.assertIn('class="ds"', self.html)
        self.assertIn('href="#main"', self.html)
        self.assertIn('id="main"', self.html)
        self.assertTrue((SITE / "fonts" / "geist-latin.woff2").is_file())
        self.assertNotRegex(
            self.html, r"fonts\.googleapis|vercel-insights|speed-insights"
        )

    def test_font_ships_with_the_full_ofl_text(self):
        # OFL 1.1 condition 2: redistributed fonts carry the copyright notice and the license itself.
        text = (SITE / "fonts" / "LICENSE.txt").read_text()
        self.assertIn("Copyright (c) 2023 Vercel", text)
        for heading in (
            "PREAMBLE",
            "DEFINITIONS",
            "PERMISSION AND CONDITIONS",
            "TERMINATION",
            "DISCLAIMER",
        ):
            self.assertIn(heading, text)

    def test_shell_copy_has_the_selected_period_ring_and_forced_colors_edge(self):
        css = (SITE / "dashboard-shell.css").read_text()
        self.assertIn("box-shadow: inset 0 0 0 2px var(--ds-fg)", css)
        self.assertIn(".ds-segmented button { border: 1px solid ButtonText; }", css)

    def test_links_back_to_the_hub_and_redirects_more_projects(self):
        self.assertIn('href="https://bookchaowalit.com/"', self.html)
        redirects = json.loads((SITE / "vercel.json").read_text())["redirects"]
        self.assertIn(
            {
                "source": "/more-projects",
                "destination": "https://bookchaowalit.com/",
                "permanent": True,
            },
            redirects,
        )
        self.assertIn(
            "polyglot-benchmark-lab.vercel.app/sitemap.xml",
            (SITE / "robots.txt").read_text(),
        )

    def test_page_has_loading_and_failure_states(self):
        script = (SITE / "app.js").read_text()
        self.assertIn('role="status"', self.html)
        for text in (
            "could not be loaded",
            "No published runs yet",
            "data/index.json",
            "data/runs/",
        ):
            self.assertIn(text, script)
        # better / worse is written out, never colour alone
        self.assertRegex(script, r'word: better \? "better" : "worse"')

    @unittest.skipUnless(shutil.which("node"), "needs Node.js to run site/app.js")
    def test_only_the_run_picked_last_reaches_the_page(self):
        # A slower answer (or failure) for a run picked earlier must not replace the run picked last.
        out = subprocess.run(
            ["node", str(Path(__file__).with_name("site_open_run.mjs"))],
            capture_output=True,
            text=True,
            check=True,
            timeout=30,
        )
        seen = json.loads(out.stdout.strip().splitlines()[-1])
        self.assertTrue(seen["late_success"].startswith("python · github runner"), seen)
        self.assertTrue(seen["late_failure"].startswith("python · github runner"), seen)
        # A row of jump links leads the results; every link has a section to land on.
        workloads = [
            "#w1-json",
            "#w2-hash",
            "#w3-http-read",
            "#w4-http-db",
            "#w5-cold-start",
        ]
        self.assertEqual(seen["toc_first"], "nav")
        self.assertEqual(seen["toc"], workloads)
        self.assertEqual(["#" + i for i in seen["section_ids"]], workloads)
        self.assertEqual(seen["toc_with_variants"], ["#variants"] + workloads)

    @unittest.skipUnless(shutil.which("node"), "needs Node.js to run site/app.js")
    def test_winners_and_bar_order_come_from_the_run(self):
        # The winner is the best lane on each workload's headline metric; the margin is the winner's lead over the
        # runner-up, in percent of the runner-up. Bars and winners rank best first, and failed lanes never rank.
        out = subprocess.run(
            ["node", str(Path(__file__).with_name("site_winners.mjs"))],
            capture_output=True,
            text=True,
            check=True,
            timeout=30,
        )
        seen = json.loads(out.stdout.strip().splitlines()[-1])
        by = {w["workload"]: w for w in seen["winners"]}
        # lower is better, tie on 80 ms broken by lane name; the failed ruby lane is not ranked
        self.assertEqual(by["W1-json"]["winner"], "rust-axum")
        self.assertEqual(by["W1-json"]["runnerUp"], "typescript-fastify")
        self.assertEqual(by["W1-json"]["margin"], 0)
        self.assertEqual(
            by["W1-json"]["ranked"],
            ["rust-axum", "typescript-fastify", "go-nethttp", "python-fastapi"],
        )
        # higher is better: a variant (go-gin) is an entry and beats its parent by 20%
        self.assertEqual(by["W3-http-read"]["winner"], "go-gin")
        self.assertEqual(by["W3-http-read"]["runnerUp"], "go-nethttp")
        self.assertEqual(by["W3-http-read"]["margin"], 20.0)
        self.assertEqual(
            by["W3-http-read"]["ranked"],
            ["go-gin", "go-nethttp", "rust-axum", "python-fastapi"],
        )
        # nothing measured, and a single lane with no runner-up
        self.assertIsNone(by["W2-hash"]["winner"])
        self.assertEqual(by["W2-hash"]["ranked"], [])
        self.assertEqual(by["W5-cold-start"]["winner"], "rust-axum")
        self.assertIsNone(by["W5-cold-start"]["runnerUp"])
        self.assertIsNone(by["W5-cold-start"]["margin"])
        # sort direction, tie order, and the language key for unknown languages
        self.assertEqual(seen["lowerFirst"], ["c", "a", "b"])
        self.assertEqual(seen["higherFirst"], ["b", "c", "a"])
        self.assertEqual(seen["delta"], "1.07 ms → 1.00 ms")
        self.assertEqual(seen["langs"], ["go", "other", "other"])

    def test_every_value_names_its_unit(self):
        script = (SITE / "app.js").read_text()
        # every metric definition (WORKLOADS) and every variant row (DELTAS) carries a unit
        metrics = re.findall(r'\{ key: "[a-z0-9_]+", label: "[^"]+"', script)
        units = re.findall(r'unit: "[^"]+"', script)
        self.assertEqual(len(metrics), 11)  # W1 2, W2 2, W3 3, W4 3, W5 1
        self.assertGreaterEqual(len(units), len(metrics) + 7)  # plus the 7 DELTAS rows
        self.assertIn("Within 3%", script)
        self.assertIn("Winners by workload", script)

    def test_no_text_below_12px_in_site_css(self):
        css = (SITE / "site.css").read_text()
        sizes = [int(s) for s in re.findall(r"font(?:-size)?:[^;]*?(\d+)px", css)]
        self.assertTrue(sizes)
        self.assertGreaterEqual(min(sizes), 12)


if __name__ == "__main__":
    unittest.main()
