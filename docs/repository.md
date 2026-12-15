# Repository settings

What is set by hand on GitHub for `DamTchorzewski/scientific-calculator` (settings cannot live in the files), as an owner
checklist. The rules behind each item: `reops/standards/github-settings.md` and `reops/standards/open-source.md`.
Renamed from `Calculator` on 2026-12-14 (private, history kept); `develop` created from `main` the same day. Only
the description and topics below have been set (last on 2026-12-15); nothing else in this list has been changed yet.

## About

- **Description:** `Calqo: open-source scientific, programmer and graphing calculator PWA with a math scratchpad,
IEEE-754 inspector, exact decimal math and unit and currency conversion, offline in your browser.` (set on 2026-12-15)
- **Website:** `https://scientific-calculator.damreboot.pl` (after the Firebase step below)
- **Topics (18):** `calculator`, `scientific-calculator`, `programmer-calculator`, `graphing-calculator`,
  `unit-converter`, `math`, `ieee-754`, `pwa`, `offline-first`, `local-first`, `svelte`, `svelte5`, `typescript`,
  `decimal`, `bigint`, `expression-parser`, `codemirror`, `open-source` (set on 2026-12-15)
- Show _Releases_ and _Packages_, hide _Deployments_.

```bash
gh repo edit DamTchorzewski/scientific-calculator --homepage https://scientific-calculator.damreboot.pl \
  --add-topic calculator,scientific-calculator,programmer-calculator,graphing-calculator,unit-converter,math,ieee-754,pwa,offline-first,local-first,svelte,svelte5,typescript,decimal,bigint,expression-parser,codemirror,open-source
```

## Checklist (now, while private)

- [ ] **1 Pull requests** (Settings → General → Pull Requests): _Allow merge commits_ (message: pull request title and
      description) and _Allow rebase merging_ on, _Allow squash merging_ off, _Automatically delete head branches_
      off; pull request creation: _Collaborators only_.
- [ ] **2 Rulesets** (Settings → Rules → Rulesets), solo profile:
  - `Protect history` on `main`, `develop`: restrict deletions, block force pushes; no bypass.
  - `Protect main` on `main`: require a pull request (0 approvals, dismiss stale, resolve conversations), merge method
    **merge** only, required checks `CI / Format, lint, types, unit tests, audit` and
    `CI / End-to-end (desktop + mobile, WCAG 2.2 AA, CSP)`; bypass: Repository admin, pull requests only.
  - `Protect develop` on `develop`: the same pull request rule, merge method **rebase** only, the same two checks,
    branch up to date; bypass: Repository admin, always.
- [ ] **3 Environment `production`** (Settings → Environments → New environment): Deployment branches → Selected →
      `main`; variables `FIREBASE_PROJECT`, `GCP_SERVICE_ACCOUNT`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, no secrets (see
      [deployment.md](deployment.md)).
- [ ] **4 Actions** (Settings → Actions → General): workflow permissions _Read repository contents and packages_;
      fork pull request workflows: _Require approval for all outside collaborators_.
- [ ] **5 Default branch** `main` (already).
- [ ] **6 Code security**: Dependabot alerts, Dependabot security updates, secret scanning, push protection (whatever
      the Free plan unlocks on a private repository). `.github/dependabot.yml` is in the repository.
- [ ] **Features**: Wiki off, Projects off, Issues on; Discussions stays off until the launch.
- [ ] **Labels**: `bug`, `enhancement`, `documentation`, `good first issue`, `help wanted`, `question`, `breaking`
      (the first six exist by default):

```bash
gh label create breaking --repo DamTchorzewski/scientific-calculator --color B60205 --description "Breaks a file format, setting or API"
```

## Firebase and DNS (owner)

Done already: the Firebase project with Hosting, the service account `github-deploy` with **Firebase Hosting Admin**,
and the custom domain `scientific-calculator.damreboot.pl`, connected and serving with a valid certificate.

The deploy is keyless (Workload Identity Federation): the organisation policy `iam.disableServiceAccountKeyCreation`
blocks JSON keys, so there is no `FIREBASE_SERVICE_ACCOUNT`.

1. Google Cloud Shell (console.cloud.google.com → `>_`): run `reops/.scratch/firebase-keyless-setup.sh` with this
   repository's values: `PROJECT_ID` = the Firebase project id, `REPO="scientific-calculator"`, `EXTRA_ROLE=""`. It
   creates the `github` pool and provider (only `DamTchorzewski/scientific-calculator` may use it), lets the
   repository act as `github-deploy` and prints three values.
2. GitHub → Settings → Environments → `production` → variables (not secrets): `FIREBASE_PROJECT`,
   `GCP_SERVICE_ACCOUNT`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, as printed.

Until this is done a release to `main` fails visibly at the authentication step, and nothing is uploaded.

## At the launch (`v1.0.0`, after the checklist in [status.md](status.md))

- [ ] **Social preview** (Settings → General → Social preview): upload `docs/images/social-preview.png` (1280 × 640).
- [ ] **Discussions** on, categories: Announcements, Q&A, Ideas, Show and tell.
- [ ] **Private vulnerability reporting** on (Settings → Code security) and **CodeQL default setup**.
- [ ] Pull request creation: _All users_; fork workflows from first-time contributors need approval.
- [ ] `gitleaks detect` over the history, then **Settings → General → Danger Zone → Change visibility → Public**.
- [ ] Add Calqo (scientific-calculator) to the `DamTchorzewski` profile README.

## npm (owner, at the launch)

1. Create the organisation `damreboot` on [npmjs.com](https://www.npmjs.com/org/create) (free, public packages).
2. In `packages/engine/package.json` remove `"private": true` and add `"publishConfig": { "access": "public" }` in
   the release commit; set its `version` to the release version.
3. Publish from a clean checkout of the tag: `pnpm --filter @damreboot/calc-engine build` then
   `pnpm --filter @damreboot/calc-engine publish --access public` (needs `npm login` with 2FA).
4. Later, publishing can move to `release.yml` with npm trusted publishing (OIDC, `id-token: write`), no token stored.
