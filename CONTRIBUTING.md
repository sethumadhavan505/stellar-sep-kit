# Contributing to `stellar-sep-kit`

Thank you for contributing to **Stellar SEP Kit**, maintained by **Stellar Dove Labs**! We welcome open-source builders, including participants in the **Stellar Wave Program on Drips Wave**.

## Prerequisites
- **Node.js 20+**
- **npm 10+**

## Local Verification
```bash
npm install
npm run typecheck
npm run build
npm test
```

## Working on Drips Wave Issues
- Apply via Drips Wave and wait to be assigned before starting work.
- Follow the official [Stellar Ecosystem Proposals (SEPs)](https://github.com/stellar/stellar-protocol/tree/master/ecosystem) specifications accurately.
- Write strict TypeScript (`strict: true`, zero `any` leaks) and deterministic `node:test` coverage including error and edge cases.
- Keep zero runtime dependencies in `src/` unless an issue explicitly specifies an approved package.
- Reference `Closes #<issue-number>` in your pull request description.
