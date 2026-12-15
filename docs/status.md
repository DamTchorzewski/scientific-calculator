# Status

What works, what waits, what is missing, per milestone of [plan.md](plan.md). As of 2026-12-15.

| Milestone | Branch                 | State | Notes                                                                                        |
| --------- | ---------------------- | ----- | -------------------------------------------------------------------------------------------- |
| M0        | `chore/bootstrap`      | done  | tooling, CI, community files, docs and ADRs, app shell with five modes                       |
| M1        | `feat/engine`          | done  | parser, decimal and BigInt evaluators, float compiler                                        |
| M2        | `feat/calculator`      | done  | complex, matrices, statistics, variables; basic and scientific screens                       |
| M3        | `feat/programmer-mode` | done  | four bases at once, QWORD to BYTE, signed/unsigned, ROL/ROR, bit keyboard                    |
| M4        | `feat/function-graphs` | done  | canvas graphs, zoom/pan/pinch, cursor values, zeros and intersections, PNG/SVG               |
| M5        | `feat/unit-converter`  | done  | ten categories with exact factors, swap, copy, expressions as input                          |
| M6        | `feat/pwa-launch`      | done  | own service worker, manifest and icons, update banner, modes loaded on demand, font subsets  |
| M7        | `feat/pwa-launch`      | done  | README with screenshots, social preview, engine README, keyboard help, labels, secret scan   |
| M8        | `feat/workbench`       | done  | IEEE-754 inspector, scratchpad, solve/diff, NBP rates, trace, workbench, Calqo name and look |

## Checks before the launch

- **Secrets:** `gitleaks git --log-opts=--all` (gitleaks 8.30.1) found no leaks on 2026-12-15. Run it again right
  before the switch to public.
- **Lighthouse 12.8.2 on the local production build** (`vite preview`, not the live demo), 2026-12-15:

  | Page          | Device  | Performance | Accessibility | Best Practices | SEO |
  | ------------- | ------- | ----------- | ------------- | -------------- | --- |
  | `/`           | mobile  | 98          | 100           | 100            | 100 |
  | `/`           | desktop | 100         | 100           | 100            | 100 |
  | `/scientific` | mobile  | 97          | 100           | 100            | 100 |
  | `/scientific` | desktop | 100         | 100           | 100            | 100 |
  | `/workbench`  | mobile  | 92          | 100           | 100            | 100 |
  | `/workbench`  | desktop | 97          | 100           | 100            | 100 |

  `/workbench` on a phone loads the scratchpad editor, the plotter and the inspector at once (about 100 kB gzip of
  CodeMirror); it is a wide-screen page, and the single modes stay ≥ 95.

## Left before `v1.0.0`

- Lighthouse on the live demo (Performance ≥ 95, the rest 100) once it is deployed.
- gitleaks once more right before the switch to public.
- The release commit `chore(release): v1.0.0` (versions and `CHANGELOG.md`), the release PR and the tag: on the
  owner's word.

## Waiting for the owner

- GitHub settings from [repository.md](repository.md), including the social preview `docs/images/social-preview.png`.
- Firebase project, service account and the DNS record for `scientific-calculator.damreboot.pl`.
- The `@damreboot` organisation on npm and the first publish of the engine (at the launch).
