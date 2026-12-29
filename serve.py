#!/usr/bin/env python3
"""Lightweight local HTTP server for BRASS LAB (proper ES module MIME types)."""
import argparse
import functools
import http.server
import os
import socketserver
import sys


class BrassHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".mjs": "application/javascript; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".svg": "image/svg+xml",
        ".json": "application/json",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, format, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description="Serve BRASS LAB locally.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=7842)
    args = parser.parse_args()

    root = os.path.dirname(os.path.abspath(__file__))
    handler = functools.partial(BrassHandler, directory=root)
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    socketserver.ThreadingTCPServer.daemon_threads = True

    with socketserver.ThreadingTCPServer((args.host, args.port), handler) as httpd:
        if sys.stdout is not None:
            print(f"BRASS LAB serving at http://{args.host}:{args.port}", flush=True)
        httpd.serve_forever()


if __name__ == "__main__":
    main()
