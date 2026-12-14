# Status

What works, what waits, what is missing, per milestone of [plan.md](plan.md). As of 2026-12-14.

| Milestone | Branch                 | State     | Notes                                                                                       |
| --------- | ---------------------- | --------- | ------------------------------------------------------------------------------------------- |
| M0        | `chore/bootstrap`      | done      | tooling, CI, community files, docs and ADRs, app shell with five modes                      |
| M1        | `feat/engine`          | done      | parser, decimal and BigInt evaluators, float compiler                                       |
| M2        | `feat/calculator`      | done      | complex, matrices, statistics, variables; basic and scientific screens                      |
| M3        | `feat/programmer-mode` | done      | four bases at once, QWORD to BYTE, signed/unsigned, ROL/ROR, bit keyboard                   |
| M4        | `feat/function-graphs` | done      | canvas graphs, zoom/pan/pinch, cursor values, zeros and intersections, PNG/SVG              |
| M5        | `feat/unit-converter`  | done      | ten categories with exact factors, swap, copy, expressions as input                         |
| M6        | `feat/pwa-launch`      | in review | own service worker, manifest and icons, update banner, modes loaded on demand, font subsets |
| M7        | `feat/pwa-launch`      | in review | README with screenshots, social preview, engine README, keyboard help, labels, secret scan  |

## Left before `v1.0.0`

- A hero GIF of at most 15 s (`docs/images/hero.gif`): needs a screen recording or `ffmpeg`, which this machine lacks.
- The comparison table in the README: facts about the Windows calculator, Google and Desmos, checked on their sites
  with the date of the check.
- Lighthouse on the live demo (Performance ≥ 95, the rest 100) once it is deployed.
- `gitleaks detect` right before the switch to public (a `git grep` of the whole history for key patterns was clean
  on 2026-12-15).
- The release commit `chore(release): v1.0.0` (versions and `CHANGELOG.md`), the release PR and the tag: on the
  owner's word.

## Waiting for the owner

- GitHub settings from [repository.md](repository.md), including the social preview `docs/images/social-preview.png`.
- Firebase project, service account and the DNS record for `scientific-calculator.damreboot.pl`.
- The `@damreboot` organisation on npm and the first publish of the engine (at the launch).
