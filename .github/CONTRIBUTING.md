# Contributing to Scientific Calculator

Thanks for helping. Scientific Calculator is a Svelte 5 + TypeScript app with a framework-free engine package; this page is the short
version, the details are linked.

## Set up

```bash
pnpm install
pnpm dev            # http://localhost:5187
```

Requirements: Node 22 (`.nvmrc`), pnpm 11 (`packageManager` in `package.json`).

## The checks

Run them before you push; CI runs the same ones.

```bash
pnpm check          # format, lint, typecheck, unit tests
pnpm test:e2e       # Playwright: smoke, accessibility (light and dark), the calculator flows
```

The first e2e run needs a browser: `pnpm exec playwright install chromium`.

## Branches, commits and pull requests

- Branch from `develop` as `<type>/<topic>` (`feat/nth-root-key`, `fix/percent-of-sum`); pull requests target `develop`.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org) (`feat(editor): add split at playhead`);
  the `commit-msg` hook checks them.
- Fill in the pull request template: what changed, why, what you checked.
- A bug fix comes with the test that would have caught it.

## Where things are

[docs/architecture.md](../docs/architecture.md) explains the workspace and the data flow; [docs/engine.md](../docs/engine.md) the expression language;
[docs/adr/](../docs/adr/) records why it is built this way. Look for issues labelled `good first issue`.

## Conduct

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
