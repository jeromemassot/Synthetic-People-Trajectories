"""Integration tests for backend/server.py HTTP API and static file serving."""

import http.client
import json
import sys
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path

BACKEND_DIR = Path(__file__).parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import server


class TestServer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.port = cls.httpd.server_address[1]
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.thread.join(timeout=5)

    def setUp(self):
        with server.DATA_LOCK:
            self._orig_observations = server.OBSERVATIONS
            self._orig_candidate_features = server.CANDIDATE_FEATURES

    def tearDown(self):
        with server.DATA_LOCK:
            server.OBSERVATIONS = self._orig_observations
            server.CANDIDATE_FEATURES = self._orig_candidate_features

    def _request(self, method, path, body=None, headers=None):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=15)
        try:
            req_headers = dict(headers or {})
            payload = body
            if isinstance(payload, (dict, list)):
                payload = json.dumps(payload).encode("utf-8")
                req_headers.setdefault("Content-Type", "application/json")
            elif isinstance(payload, str):
                payload = payload.encode("utf-8")
            conn.request(method, path, body=payload, headers=req_headers)
            resp = conn.getresponse()
            raw = resp.read()
            return resp.status, resp.headers, raw
        finally:
            conn.close()

    def test_get_health(self):
        status, _, raw = self._request("GET", "/api/health")
        self.assertEqual(status, 200)
        data = json.loads(raw)
        self.assertEqual(data["status"], "ok")
        self.assertEqual(data["n_observations"], len(self._orig_observations))

    def test_get_dataset(self):
        status, _, raw = self._request("GET", "/api/dataset")
        self.assertEqual(status, 200)
        data = json.loads(raw)
        self.assertIn("observations", data)
        self.assertEqual(len(data["observations"]), len(self._orig_observations))

    def test_get_export(self):
        status, headers, raw = self._request("GET", "/api/export")
        self.assertEqual(status, 200)
        self.assertEqual(headers.get("Content-Type"), "application/json")
        self.assertEqual(
            headers.get("Content-Disposition"),
            'attachment; filename="trajectories_observations.json"',
        )
        exported = json.loads(raw)
        self.assertIsInstance(exported, list)
        self.assertEqual(len(exported), len(self._orig_observations))

    def test_post_resolve_valid(self):
        status, _, raw = self._request(
            "POST",
            "/api/resolve",
            body={"threshold": 0.65, "use_persistent_tokens": True},
        )
        self.assertEqual(status, 200)
        data = json.loads(raw)
        self.assertIn("metrics", data)
        self.assertIn("entities", data)
        self.assertIn("pairs", data)
        self.assertEqual(data["threshold"], 0.65)
        self.assertTrue(data["use_persistent_tokens"])

    def test_post_resolve_invalid_json_returns_400(self):
        status, _, raw = self._request(
            "POST",
            "/api/resolve",
            body=b"{not valid json",
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(status, 400)
        data = json.loads(raw)
        self.assertIn("error", data)

    def test_post_generate_in_memory_without_overwriting_disk(self):
        disk_before = server.DATA_PATH.read_bytes()
        mtime_before = server.DATA_PATH.stat().st_mtime_ns

        status, _, raw = self._request(
            "POST",
            "/api/generate",
            body={"seed": 123},
        )
        self.assertEqual(status, 200)
        data = json.loads(raw)
        self.assertEqual(data["status"], "ok")
        expected_count = len(data["observations"])
        self.assertGreater(expected_count, 0)
        self.assertIn("summary", data)
        self.assertIn("result", data)

        # In-memory dataset updated, disk file untouched
        health_status, _, health_raw = self._request("GET", "/api/health")
        self.assertEqual(health_status, 200)
        self.assertEqual(json.loads(health_raw)["n_observations"], expected_count)

        self.assertEqual(server.DATA_PATH.stat().st_mtime_ns, mtime_before)
        self.assertEqual(server.DATA_PATH.read_bytes(), disk_before)

    def test_post_generate_preview(self):
        status, _, raw = self._request(
            "POST",
            "/api/generate/preview",
            body={"target_preview_obs": 50, "seed": 99},
        )
        self.assertEqual(status, 200)
        data = json.loads(raw)
        self.assertEqual(data["status"], "ok")
        self.assertGreater(len(data["observations"]), 0)
        self.assertIn("summary", data)
        self.assertIn("result", data)

    def test_post_generate_batch_rejects_path_escape_403(self):
        outside_path = str((server.BACKEND_DIR / "outside_escape.jsonl").resolve())
        status, _, raw = self._request(
            "POST",
            "/api/generate/batch",
            body={"output_path": outside_path, "n_individuals": 10},
        )
        self.assertEqual(status, 403)
        data = json.loads(raw)
        self.assertIn("error", data)

    def test_static_root_serves_index_html(self):
        status, headers, raw = self._request("GET", "/")
        self.assertEqual(status, 200)
        self.assertTrue(headers.get("Content-Type", "").startswith("text/html"))
        expected = (server.FRONTEND_DIR / "index.html").read_bytes()
        self.assertEqual(raw, expected)

    def test_static_missing_returns_404(self):
        status, _, raw = self._request("GET", "/nonexistent_file_12345.html")
        self.assertEqual(status, 404)
        data = json.loads(raw)
        self.assertEqual(data["error"], "not found")

    def test_static_path_traversal_returns_403(self):
        status, _, raw = self._request("GET", "/../backend/server.py")
        self.assertEqual(status, 403)
        data = json.loads(raw)
        self.assertEqual(data["error"], "forbidden")


if __name__ == "__main__":
    unittest.main()
