"""Records written to a file or a database come out of every lane unchanged: file to server to client."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from support import HAS_DB, UNDER_TEST, get_json, running

from contract.fixtures import build_records, expected_w1

# Not the benchmark fixture: a lane that answered from anything but the file it was given would differ.
OTHER = [
    {"id": 7, "name": 'quote " and \\ slash', "price_cents": 5, "qty": 3, "tags": []},
    {"id": 8, "name": "ชื่อสินค้า <b>", "price_cents": 900, "qty": 2, "tags": ["b", "a"]},
    {"id": 42, "name": "last", "price_cents": 1, "qty": 1, "tags": ["a"]},
]


class RecordsFlowTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "records.json"
        self.path.write_text(json.dumps(OTHER), encoding="utf-8")

    def test_servers_serve_the_file_they_are_given(self):
        for lane, server in running(self.path):
            with self.subTest(lane=lane.id):
                for record in OTHER:
                    path = f"/items/{record['id']}"
                    self.assertEqual(get_json(server, path), (200, record))
                self.assertEqual(get_json(server, "/items/1")[0], 404)

    def test_command_line_workload_reads_the_same_file(self):
        for lane in UNDER_TEST:
            if "W1-json" not in lane.workloads:
                continue
            with self.subTest(lane=lane.id):
                out = subprocess.run(
                    [*lane.w1, str(self.path)],
                    capture_output=True,
                    text=True,
                    check=True,
                    timeout=60,
                )
                self.assertEqual(json.loads(out.stdout), expected_w1(OTHER))

    def test_following_the_cursor_reads_the_whole_table_once(self):
        if not HAS_DB:
            self.skipTest("needs the seeded PostgreSQL database (DATABASE_URL)")
        for lane, server in running():
            with self.subTest(lane=lane.id):
                seen, after = [], 0
                while True:
                    status, page = get_json(
                        server, f"/db/items?after={after}&limit=100"
                    )
                    self.assertEqual(status, 200)
                    if not page["items"]:
                        break
                    seen += page["items"]
                    after = page["items"][-1]["id"]
                    self.assertLessEqual(len(seen), 10_000)
                self.assertEqual(seen, build_records())


if __name__ == "__main__":
    unittest.main()
