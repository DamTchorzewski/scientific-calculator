# Privacy

What the app stores and sends. Short answer: it stores a few preferences in your browser and sends nothing.

| Stored in this browser (`localStorage`)             | Key prefix               | Why                              |
| --------------------------------------------------- | ------------------------ | -------------------------------- |
| theme (Auto, Light, Dark)                           | `scientific-calculator:` | to open in the theme you chose   |
| history, memory, angle unit, mode options (from M2) | `scientific-calculator:` | to keep your work between visits |

- No cookies, no analytics, no error tracking, no ads.
- No request to any host other than the app's own (the e2e tests fail on any such request).
- Clearing the site data in the browser removes everything; the app also has buttons to clear history and memory.
