"""Each route of every lane over real HTTP: status, headers, body, wrong method, unknown route, paging limits."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from support import HAS_DB, call, get_json, running

from contract.fixtures import build_records

RECORDS = build_records()


class EndpointTest(unittest.TestCase):
    def test_health_and_items(self):
        for lane, server in running():
            with self.subTest(lane=lane.id):
                self.assertEqual(get_json(server, "/health"), (200, {"status": "ok"}))
                for record in (RECORDS[0], RECORDS[4999], RECORDS[-1]):
                    path = f"/items/{record['id']}"
                    self.assertEqual(get_json(server, path), (200, record))

    def test_only_get_succeeds(self):
        for lane, server in running():
            for path in ("/health", "/items/1", "/db/items"):
                for method in ("POST", "PUT", "DELETE", "PATCH"):
                    with self.subTest(lane=lane.id, request=f"{method} {path}"):
                        status, _, body = call(server, path, method)
                        # Frameworks differ: some name the wrong method, some say there is no such route.
                        self.assertIn(status, (404, 405))
                        self.assertNotIn("item-00001", body)

    def test_unknown_routes(self):
        for lane, server in running():
            for path in ("/", "/nothing", "/items/1/more", "/db"):
                with self.subTest(lane=lane.id, path=path):
                    self.assertEqual(call(server, path)[0], 404)

    def test_database_route_default_and_largest_page(self):
        for lane, server in running():
            with self.subTest(lane=lane.id):
                if not HAS_DB:
                    want = (503, {"error": "no_database"})
                    self.assertEqual(get_json(server, "/db/items"), want)
                    continue
                for query, first, size in (
                    ("", 0, 50),
                    ("?limit=1", 0, 1),
                    ("?limit=100&after=10", 10, 100),
                    ("?after=10000", 10000, 0),
                    ("?after=2147483647", 10000, 0),
                ):
                    want = (200, {"items": RECORDS[first : first + size]})
                    self.assertEqual(get_json(server, f"/db/items{query}"), want, query)


if __name__ == "__main__":
    unittest.main()
