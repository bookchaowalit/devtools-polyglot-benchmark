"""Wrong, repeated, missing and extreme input: every lane refuses it the same way and keeps serving."""

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from urllib.parse import quote

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from support import HAS_DB, UNDER_TEST, call, get_json, running

NOT_IDS = (
    "0",
    "10001",
    "99999999999999999999",
    "-1",
    "+1",
    "1.5",
    "1e3",
    "0x10",
    "abc",
    " 1",
    "1 ",
    "²",  # a "digit" to Python's str.isdigit, not a number
    "١",  # Arabic-Indic one
)
BAD_QUERIES = (
    "limit=0",
    "limit=101",
    "limit=-1",
    "limit=",
    "limit=abc",
    "limit=1.5",
    f"limit={quote('²')}",
    f"limit={'9' * 30}",
    "after=-1",
    "after=",
    "after=abc",
    f"after={quote('²')}",
    "after=2147483648",
    f"after={'9' * 30}",
)


class BadInputTest(unittest.TestCase):
    def assert_alive(self, server):
        self.assertEqual(get_json(server, "/health"), (200, {"status": "ok"}))

    def test_anything_but_a_stored_id_is_not_found(self):
        for lane, server in running():
            for raw in NOT_IDS:
                with self.subTest(lane=lane.id, id=raw):
                    path = f"/items/{quote(raw, safe='')}"
                    self.assertEqual(
                        get_json(server, path), (404, {"error": "not_found"})
                    )

    def test_bad_paging_values_are_refused(self):
        refused = (
            (400, {"error": "bad_request"})
            if HAS_DB
            else (503, {"error": "no_database"})
        )
        for lane, server in running():
            for query in BAD_QUERIES:
                with self.subTest(lane=lane.id, query=query):
                    self.assertEqual(get_json(server, f"/db/items?{query}"), refused)

    def test_repeated_parameters_and_huge_requests_do_no_harm(self):
        for lane, server in running():
            with self.subTest(lane=lane.id):
                # Frameworks differ on which repeated value wins; none may fail or exceed the page limit.
                status = call(server, "/db/items?limit=1&limit=1000&after=1&after=x")[0]
                self.assertIn(status, (200, 400) if HAS_DB else (503,))
                for size in (5_000, 100_000):
                    try:
                        status = call(server, f"/items/{'9' * size}")[0]
                    except ConnectionError:
                        continue  # hanging up on an oversized request refuses it too
                    self.assertTrue(400 <= status < 500, f"{size} digits: {status}")
                self.assert_alive(server)

    def test_command_line_workloads_fail_on_missing_or_broken_input(self):
        with tempfile.TemporaryDirectory() as tmp:
            broken = Path(tmp) / "broken.json"
            broken.write_text('[{"id": 1, ')
            missing = Path(tmp) / "missing"
            for lane in UNDER_TEST:
                if "W1-json" not in lane.workloads:
                    continue
                for cmd in (
                    [*lane.w1, str(broken)],
                    [*lane.w1, str(missing)],
                    [*lane.w2, str(missing)],
                    [*lane.w1],
                ):
                    with self.subTest(lane=lane.id, args=cmd[-1]):
                        out = subprocess.run(
                            cmd,
                            capture_output=True,
                            text=True,
                            timeout=60,
                            check=False,
                        )
                        self.assertNotEqual(out.returncode, 0)
                        self.assertEqual(out.stdout.strip(), "")


if __name__ == "__main__":
    unittest.main()
