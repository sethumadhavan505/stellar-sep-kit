# Architecture — `stellar-sep-kit`

`stellar-sep-kit` provides modular, strictly typed TypeScript clients for Stellar Ecosystem Proposals (SEPs) built over a shared zero-dependency HTTP transport and paired with an in-process / CLI Mock Stellar Anchor Server.

---

## End-to-End Anchor Integration Flow

```mermaid
sequenceDiagram
    participant App as Wallet / dApp
    participant Kit as StellarAnchorClient
    participant Anchor as Stellar Anchor Server

    App->>Kit: fromDomain("anchor.example.com")
    Kit->>Anchor: GET /.well-known/stellar.toml (SEP-1)
    Anchor-->>Kit: Endpoints + SIGNING_KEY + CURRENCIES

    App->>Kit: sep10.authenticate(account, signer)
    Kit->>Anchor: GET /auth?account=G... (SEP-10)
    Anchor-->>Kit: Challenge XDR
    Kit->>App: signer(challengeXdr)
    App-->>Kit: Signed XDR
    Kit->>Anchor: POST /auth { transaction }
    Anchor-->>Kit: Bearer JWT

    App->>Kit: sep38.createQuote(jwt, req)
    Kit->>Anchor: POST /sep38/quote (SEP-38)
    Anchor-->>Kit: Firm Quote { id, expires_at, buy_amount }

    App->>Kit: sep24.initiateDeposit(jwt, { quote_id })
    Kit->>Anchor: POST /sep24/transactions/deposit/interactive (SEP-24)
    Anchor-->>Kit: { id, url }
    Kit->>Anchor: Poll GET /sep24/transaction?id=... until terminal status
```

---

## Core Modules

| Module | Responsibility |
|---|---|
| `src/types.ts` | Strongly typed protocol DTOs, terminal status sets, `SepKitError`, StrKey validation, HTTPS URL assertions. |
| `src/http.ts` | Unified JSON `fetch` wrapper with HTTPS enforcement (`allowHttp` opt-in), `AbortSignal.timeout`, Bearer JWT headers, and structured error mapping. |
| `src/sep1/toml.ts` | Pure-TS `stellar.toml` parser (scalars, multiline arrays, `[TABLE]`, `[[ARRAY_OF_TABLES]]`) + structural validator + domain fetcher. |
| `src/sep10/auth.ts` | SEP-10 challenge/submit client + base64url JWT claim decoding & clock-skew-aware expiry checks. |
| `src/sep24/interactive.ts` | SEP-24 deposit/withdrawal client + cancelable polling loop over terminal statuses. |
| `src/sep38/quotes.ts` | SEP-38 info, indicative prices, firm quote creation (enforcing mutually exclusive amounts), and lookup. |
| `src/client.ts` | `StellarAnchorClient` facade wiring all discovered SEP endpoints from a domain's `stellar.toml`. |
| `src/mock/anchor-server.ts` | Native `node:http` stateful mock anchor server supporting SEP-1, SEP-10, SEP-24, and SEP-38 for offline dev and CI. |
