"""Start lane servers for the HTTP tests and send them exact request paths.

TEST_LANES="python-fastapi go-gin" limits a local run to the lanes built on that machine; CI runs all of them.
"""

from __future__ import annotations

import http.client
import json
import os
import sys
from collections.abc import Iterator
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from contract.fixtures import ensure_records
from runner.lanes import LANES, Lane, Server

UNDER_TEST = [LANES[i] for i in os.environ.get("TEST_LANES", "").split() or LANES]
HAS_DB = bool(os.environ.get("DATABASE_URL"))


def running(records: Path | None = None) -> Iterator[tuple[Lane, Server]]:
    """One lane at a time: each server with a database holds 10 connections."""
    for lane in UNDER_TEST:
        with Server(lane, records or ensure_records()) as server:
            yield lane, server


def call(
    server: Server, path: str, method: str = "GET"
) -> tuple[int, dict[str, str], str]:
    """The path goes out as written and redirects are not followed."""
    conn = http.client.HTTPConnection("127.0.0.1", server.port, timeout=10)
    try:
        conn.request(method, path)
        answer = conn.getresponse()
        headers = {k.lower(): v for k, v in answer.getheaders()}
        return answer.status, headers, answer.read().decode(errors="replace")
    finally:
        conn.close()


def get_json(server: Server, path: str) -> tuple[int, object]:
    status, headers, body = call(server, path)
    if not headers.get("content-type", "").startswith("application/json"):
        raise AssertionError(
            f"{path}: {status} {headers.get('content-type')} {body[:80]}"
        )
    return status, json.loads(body)
