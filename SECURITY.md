# Security Policy

## Scope & Intended Use

**Trajectories** is a synthetic data generation and temporal entity resolution demonstration platform.

- All bundled and generated datasets are **100% synthetic** and do not contain real-world personally identifiable information (PII).
- The built-in HTTP server (`backend/server.py`) uses Python's standard `ThreadingHTTPServer` and is intended for **local development and demonstration**. By default, it binds to `127.0.0.1` and restricts batch file exports to `backend/data/`.
- Do not expose the built-in prototype server directly to untrusted public networks without placing it behind a production WSGI/ASGI server, authentication, and TLS.

## Supported Versions

Security fixes are applied to the latest state of the `main` branch.

| Branch / Version | Supported |
| :--- | :---: |
| `main` | Yes |

## Reporting a Vulnerability

If you discover a security vulnerability (for example, path traversal, arbitrary file write, XSS, or denial-of-service in `backend/server.py` or `frontend/`):

1. **Please do not open a public GitHub issue** with exploit details.
2. Report the vulnerability privately via **GitHub Security Advisories** ("Report a vulnerability" under the repository's **Security** tab) or contact the repository maintainer directly.
3. Include a clear description of the issue, reproduction steps, and potential impact.

We will acknowledge receipt, investigate the report, and coordinate a fix before public disclosure.
