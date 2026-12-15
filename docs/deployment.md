# Deployment

How the live demo is built, released and rolled back. Settings and secrets to create by hand are in
[repository.md](repository.md); the rules behind the workflows are `reops/standards/workflows.md` and
`firebase-hosting.md`.

## Hosting

Firebase Hosting (free Spark plan) serves `apps/web/dist` at `https://scientific-calculator.damreboot.pl` (and
`<project-id>.web.app`). `firebase.json` sets the security headers (CSP `default-src 'self'`, no `eval`), `no-cache`
for HTML, a one-year cache for hashed `/assets/**`, and the SPA rewrite. `vite preview` sends the same headers, so the
e2e tests run under the production CSP.

## Workflows

| File          | Trigger                      | Does                                                                                                   |
| ------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------ |
| `ci.yml`      | pull request, manual, called | format → lint → typecheck → unit tests → audit, then e2e (desktop + mobile, axe light and dark)        |
| `deploy.yml`  | push to `main` / `develop`   | CI (e2e on `main` only) → build (artifact) → on `main`: `pnpm deploy:firebase --skip-build` + `health` |
| `weekly.yml`  | Monday 06:00 UTC, manual     | `health` of the live demo; a failure opens a `weekly-failure` issue                                    |
| `release.yml` | tag `v*`, manual             | CI with e2e → build → web zip + engine tarball + `SHA256SUMS.txt` → GitHub Release (git-cliff notes)   |

## Variables and secrets

| Name                             | Where                         | Kind     | Value                                                                                       |
| -------------------------------- | ----------------------------- | -------- | ------------------------------------------------------------------------------------------- |
| `FIREBASE_PROJECT`               | environment `production`      | variable | Firebase project ID                                                                         |
| `GCP_SERVICE_ACCOUNT`            | environment `production`      | variable | `github-deploy@<project>.iam.gserviceaccount.com`, role **Firebase Hosting Admin**          |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | environment `production`      | variable | `projects/<number>/locations/global/workloadIdentityPools/github/providers/github-provider` |
| `SITE_URL`                       | repository variable, optional | variable | defaults to `https://scientific-calculator.damreboot.pl`                                    |

The deploy is keyless (Workload Identity Federation): the owner's Google organisation blocks service account JSON
keys, and none is needed. In `deploy.yml` the deploy job has `id-token: write`; `google-github-actions/auth` trades the
GitHub OIDC token for short-lived credentials of `GCP_SERVICE_ACCOUNT` and sets `GOOGLE_APPLICATION_CREDENTIALS`,
which firebase-tools reads. The provider accepts this repository only. None of the values is a secret.

Locally, `FIREBASE_PROJECT` may be in `.env.local` (see `.env.example`); log in once with `npx firebase-tools login`,
or use Application Default Credentials (`gcloud auth application-default login`).

## Commands

```bash
pnpm build                       # engine (tsup) + web (Vite) + size budget
pnpm deploy:firebase             # build, deploy, health check (project from FIREBASE_PROJECT)
pnpm deploy:firebase --skip-build
pnpm health https://scientific-calculator.damreboot.pl
```

## Releasing

1. On a working branch: bump `version` in the root `package.json` and in `packages/engine/package.json`, run
   `pnpm changelog`, commit `chore(release): vX.Y.Z`, merge into `develop` through its pull request.
2. Release PR `develop` → `main` with **Create a merge commit** (owner's word "wydanie").
3. Tag the merge commit: `git tag -a vX.Y.Z -m "vX.Y.Z" && git push origin vX.Y.Z`; `release.yml` publishes the
   GitHub Release. Then fast-forward `develop` to `main`.

## Rollback

Firebase console → Hosting → release history → **Roll back** (instant). The service worker (M6) picks up the
rolled-back files on the next visit because HTML and `sw.js` are never cached.
