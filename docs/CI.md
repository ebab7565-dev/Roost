# CI workflow — Eb's file; agents never edit .github/workflows/*
The GitHub App may be unable to write `.github/workflows/*`. Eb added
`.github/workflows/ci.yml` on main (test, typecheck, build). Agent snapshots
always exclude it.

## One-line update for Eb: add real lint + migration check to CI
ESLint (flat config, zero warnings) and the migration checker now exist but
are NOT in CI until the workflow changes. Add these two steps after
`- run: npm run typecheck` in `.github/workflows/ci.yml`:
```yaml
      - run: npm run lint
      - run: npm run check:migrations
```
Until then, run both locally before pushing. The full intended workflow:
```yaml
name: CI
on:
  pull_request:
  push:
    branches: [main]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run typecheck
      - run: npm run lint
      - run: npm run check:migrations
      - run: npm run build
```
