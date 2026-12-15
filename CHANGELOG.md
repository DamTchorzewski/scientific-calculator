# Changelog

All notable changes to Scientific Calculator. Generated from the commits by [git-cliff](https://git-cliff.org); versions
follow [SemVer](https://semver.org).

## [1.0.0] - 2026-12-15

### Features

- **ui:** Add design tokens, app shell and the five mode routes
- **engine:** Add the tokenizer, Pratt parser and decimal evaluator
- **engine:** Add complex numbers, matrices, statistics and variables
- **ui:** Add the basic and scientific calculator screens
- **engine:** Add ROL and ROR rotation to programmer mode
- **ui:** Add the programmer screen with the bit keyboard
- **ui:** Add function graphs with zeros, intersections and export
- **ui:** Add the unit converter with exact factors
- **pwa:** Work offline with a generated service worker
- **ui:** Explain the keyboard, the decimal comma and offline use on the about page
- **engine:** Add IEEE-754 inspection, solve, diff and linsolve
- Add the float inspector, graph trace, currency rates and scratchpad logic
- Add the math scratchpad with CodeMirror 6, live results and NBP rates
- Add the three-pane workbench and name the app Calqo
- Move the icons and the plotter pane to the navy, cyan and amber look

### Fixes

- Let the browser paste clean text into the expression

### Performance

- **ui:** Load the other modes on demand and keep only the needed font subsets

### Documentation

- Add the plan to v1.0, six ADRs, community files and the README
- **plan:** Cover every owner requirement in the scope and milestones
- Record the own graph renderer and unit table decisions
- **plan:** List the gaps against the standards and close them in M6 and M7
- Record the own service worker decision
- **engine:** Add the npm README with examples
- Add screenshots, the social preview and the v1.0 feature list to the README
- Describe the graph, converter and offline architecture and what is left for v1.0
- Add the hero GIF and the calculator comparison to the README
- Update what is left before v1.0.0
- Record the CodeMirror 6 scratchpad decision
- Describe Calqo, the workbench and the 2026 features
- Update the screenshots, the plan and the look for M8
- Note that the hero GIF still shows the old look
- Add the new hero GIF and the launch checks
- Record the new GitHub description and topics
- **readme:** Use the shared header with the icon, name, badges and hero GIF
- **readme:** Put the icon next to the name

