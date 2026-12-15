<script lang="ts">
  import { PRODUCT_NAME } from "$lib/routes";

  const version = __APP_VERSION__;
</script>

<section class="page prose">
  <h1 tabindex="-1">About and privacy</h1>
  <p class="lead">
    {PRODUCT_NAME} is an open-source calculator that works in your browser, also without a connection.
  </p>
  <h2>Exact decimal math</h2>
  <p>
    Results are computed with decimal numbers, not the binary floating point most calculators in the
    browser use, so 0.1 + 0.2 is 0.3. The expression is read by its own parser; nothing is run with
    <code>eval</code>.
  </p>
  <h2>Keyboard</h2>
  <table>
    <caption class="visually-hidden">Keyboard shortcuts</caption>
    <thead><tr><th scope="col">Keys</th><th scope="col">What they do</th></tr></thead>
    <tbody>
      <tr>
        <td>
          <kbd>0</kbd>–<kbd>9</kbd>, <kbd>+</kbd> <kbd>-</kbd> <kbd>*</kbd> <kbd>/</kbd>
          <kbd>^</kbd> <kbd>(</kbd> <kbd>)</kbd>
        </td><td>type the expression, from anywhere on the page</td>
      </tr>
      <tr><td><kbd>Enter</kbd> or <kbd>=</kbd></td><td>calculate</td></tr>
      <tr>
        <td><kbd>Esc</kbd>, <kbd>Backspace</kbd></td><td>clear, delete the last character</td>
      </tr>
      <tr><td><kbd>Ctrl</kbd> + <kbd>V</kbd></td><td>paste an expression</td></tr>
      <tr>
        <td>
          <kbd>Alt</kbd> + <kbd>M</kbd> / <kbd>P</kbd> / <kbd>Q</kbd> / <kbd>R</kbd> / <kbd>L</kbd>
        </td><td>memory store, add, subtract, recall, clear</td>
      </tr>
      <tr>
        <td>arrows, <kbd>+</kbd> <kbd>-</kbd>, <kbd>0</kbd> on a graph</td><td>
          move, zoom, reset the view
        </td>
      </tr>
    </tbody>
  </table>
  <p>
    With a decimal comma, <kbd>,</kbd> is the decimal separator and <kbd>;</kbd> separates
    arguments: <code>log(8; 2)</code>. The separator key of the numeric keypad types the right one.
  </p>

  <h2>Offline</h2>
  <p>
    After the first visit the calculator works without a connection. Your browser can install it as
    an app (Install in the address bar or Add to Home Screen); a new version is offered, never
    forced.
  </p>

  <h2>Privacy</h2>
  <p>
    Nothing you type leaves your device. The app sends no analytics, sets no cookies and calls no
    server. Your theme, history, memory, variables and graphs are kept in this browser's local
    storage, and you can clear them at any time.
  </p>
  <h2>Source code</h2>
  <p>
    The code is MIT-licensed and published on
    <a href="https://github.com/DamTchorzewski/scientific-calculator">GitHub</a>.
  </p>
  <p class="version">Version {version}</p>
</section>

<style>
  table {
    width: 100%;
    margin: 0 0 1rem;
    border-collapse: collapse;
    font-size: 0.9375rem;
  }
  th,
  td {
    padding: 0.4rem 0.5rem;
    border-bottom: 1px solid var(--line);
    text-align: left;
    vertical-align: top;
  }
  .version {
    color: var(--ink-soft);
    font-family: var(--font-mono);
    font-size: 0.875rem;
  }
</style>
