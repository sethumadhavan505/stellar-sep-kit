# Security Policy

## Reporting a Vulnerability
Please report security vulnerabilities (e.g., SEP-10 challenge replay/spoofing, JWT validation bypasses, SSRF in SEP-1 domain resolution, or unsafe redirects in SEP-24 interactive URLs) privately via **Security → Advisories → Report a vulnerability** on `stellar-dove-labs/stellar-sep-kit`.

## Defensive Engineering Standards
- Enforce HTTPS by default for all production Anchor URLs (`allowHttp` must be explicitly opted into for local testing only).
- Never log bearer JWT tokens, secret keys, or PII KYC payloads.
- Validate StrKey account/contract prefixes and Anchor domain origins before signing SEP-10 challenges.
