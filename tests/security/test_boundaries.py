"""What a lane server must refuse: other network addresses, files, injected SQL, echoed markup, a shared database."""

import os
import socket
import subprocess
import sys
import unittest
from pathlib import Path
from urllib.parse import quote, urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tests"))

from support import HAS_DB, call, get_json, running

from runner.lanes import PY


class BoundaryTest(unittest.TestCase):
    def test_servers_listen_on_127_0_0_1_only(self):
        for lane, server in running():
            # A server bound to every address would accept this second loopback address too.
            with self.subTest(lane=lane.id), self.assertRaises(OSError):
                socket.create_connection(("127.0.0.2", server.port), timeout=2)

    def test_no_files_and_no_self_description(self):
        for lane, server in running():
            for path in (
                "/items/..%2F..%2F..%2Fetc%2Fpasswd",
                "/../../../../etc/passwd",
                "/%2e%2e/runner/lanes.py",
                "/.env",
                "/records.json",
                "/docs",
                "/openapi.json",
                "/debug/pprof/",
            ):
                with self.subTest(lane=lane.id, path=path):
                    status, headers, body = call(server, path)
                    # Some routers answer a path with ".." by redirecting to the cleaned one.
                    self.assertIn(status, (301, 307, 400, 404))
                    self.assertTrue(headers.get("location", "/").startswith("/"))
                    self.assertNotIn("root:", body)
                    self.assertNotIn("def ", body)
                    self.assertNotIn("item-00001", body)

    def test_markup_in_a_request_is_not_echoed_into_a_page(self):
        attack = quote("<script>alert(1)</script>", safe="")
        for lane, server in running():
            for path in (f"/items/{attack}", f"/{attack}", f"/db/items?limit={attack}"):
                with self.subTest(lane=lane.id, path=path):
                    _, headers, body = call(server, path)
                    if "<script>" in body:
                        self.assertNotIn("text/html", headers.get("content-type", ""))
                    if path.startswith("/items/"):
                        self.assertNotIn("<script>", body)

    def test_sql_in_a_parameter_is_refused_and_changes_nothing(self):
        attacks = ("1;DROP TABLE bench_items", "0 OR 1=1", "1' --")
        refused = (
            (400, {"error": "bad_request"})
            if HAS_DB
            else (503, {"error": "no_database"})
        )
        for lane, server in running():
            with self.subTest(lane=lane.id):
                for attack in attacks:
                    for name in ("after", "limit"):
                        path = f"/db/items?{name}={quote(attack)}"
                        self.assertEqual(get_json(server, path), refused, path)
                if HAS_DB:
                    page = get_json(server, "/db/items?limit=1")[1]
                    self.assertEqual(page["items"][0]["id"], 1)


class SeedGuardTest(unittest.TestCase):
    def test_seed_refuses_a_database_that_is_not_the_bench_one(self):
        if not HAS_DB:
            self.skipTest("needs PostgreSQL (DATABASE_URL)")
        parts = urlsplit(os.environ["DATABASE_URL"])
        other = urlunsplit(parts._replace(path="/postgres"))
        out = subprocess.run(
            [PY, str(ROOT / "runner/seed_db.py")],
            env={**os.environ, "DATABASE_URL": other},
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
        )
        self.assertEqual(out.returncode, 2, out.stderr)
        self.assertIn("refusing to seed database 'postgres'", out.stderr)


if __name__ == "__main__":
    unittest.main()
