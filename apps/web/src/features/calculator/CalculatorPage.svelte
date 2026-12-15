<script lang="ts">
  import {
    backspace,
    cleanPaste,
    continuesFromAnswer,
    insertAt,
    toggleNegation,
  } from "$lib/editing";
  import { calculator as calc } from "./calculator.svelte";
  import { basicKeys, scientificKeys, type Key } from "./keys";
  import Keypad from "./Keypad.svelte";
  import SidePanel from "./SidePanel.svelte";

  let { scientific = false, title }: { scientific?: boolean; title: string } = $props();

  let input: HTMLInputElement | undefined = $state();
  let second = $state(false);
  let hyp = $state(false);
  /** The selection kept while focus is on a key, so a key inserts where the caret was. */
  let selection = { start: 0, end: 0 };

  const basic = $derived(basicKeys(calc.separator));
  const extra = $derived(scientificKeys(calc.separator, second, hyp));

  /** The problem to highlight: the one from `=`, else the live one. */
  const problem = $derived(
    calc.error ?? (calc.preview && !calc.preview.ok ? calc.preview.problem : null),
  );
  const marked = $derived.by(() => {
    const text = calc.expression;
    if (!problem || text === "") return null;
    const start = Math.min(problem.start, text.length);
    const end = Math.max(start + 1, Math.min(problem.end, text.length + 1));
    return {
      before: text.slice(0, start),
      bad: text.slice(start, end) || " ",
      after: text.slice(end),
    };
  });

  function remember(): void {
    if (!input) return;
    selection = { start: input.selectionStart ?? 0, end: input.selectionEnd ?? 0 };
  }

  function place(caret: number, focus: boolean): void {
    selection = { start: caret, end: caret };
    queueMicrotask(() => {
      if (!input) return;
      if (focus) input.focus();
      input.setSelectionRange(caret, caret);
    });
  }

  function insert(text: string, focus = true): void {
    let current = calc.expression;
    let { start, end } = selection;
    if (current === "" && calc.last && continuesFromAnswer(text)) {
      current = "ans";
      start = end = 3;
    }
    start = Math.min(start, current.length);
    end = Math.min(end, current.length);
    const edit = insertAt(current, start, end, text);
    calc.setExpression(edit.text);
    place(edit.caret, focus);
  }

  function run(action: Key["action"], focus = true): void {
    switch (action) {
      case "equals":
        calc.equals();
        place(0, focus);
        second = false;
        break;
      case "clear":
        calc.clear();
        place(0, focus);
        break;
      case "backspace": {
        const edit = backspace(calc.expression, selection.start, selection.end);
        calc.setExpression(edit.text);
        place(edit.caret, focus);
        break;
      }
      case "negate": {
        const text = calc.expression === "" && calc.last ? "ans" : calc.expression;
        calc.setExpression(toggleNegation(text));
        place(calc.expression.length, focus);
        break;
      }
    }
  }

  function press(key: Key, event: MouseEvent): void {
    // A touch press keeps the on-screen keyboard closed; a mouse click goes back to the input.
    const focus = !(event instanceof PointerEvent && event.pointerType === "touch");
    if (key.action) run(key.action, focus);
    else if (key.insert !== undefined) insert(key.insert, focus);
    if (key.kind === "fn" && (second || hyp) && /sin|cos|tan|ln|log/.test(key.id)) {
      second = false;
      hyp = false;
    }
  }

  function onInput(event: Event): void {
    calc.setExpression((event.currentTarget as HTMLInputElement).value);
    remember();
  }

  const MEMORY_KEYS: Record<string, () => void> = {
    KeyM: () => {
      calc.memoryStore();
    },
    KeyP: () => {
      calc.memoryAdd(1);
    },
    KeyQ: () => {
      calc.memoryAdd(-1);
    },
    KeyR: () => {
      const top = calc.memory[0];
      if (top !== undefined) insert(calc.recall(top));
    },
    KeyL: () => {
      calc.memoryClear();
    },
  };

  function onKeydown(event: KeyboardEvent): void {
    remember();
    if (event.altKey && !event.ctrlKey && MEMORY_KEYS[event.code]) {
      event.preventDefault();
      MEMORY_KEYS[event.code]?.();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" || event.key === "=") {
      // `=` right after a name is an assignment (`x = 12`), not equals.
      if (event.key === "=" && /[A-Za-z_]\w*\s*$/.test(calc.expression.slice(0, selection.start)))
        return;
      event.preventDefault();
      run("equals");
    } else if (event.key === "Escape") {
      event.preventDefault();
      run("clear");
    } else if (event.code === "NumpadDecimal") {
      event.preventDefault();
      insert(calc.separator);
    } else if (calc.expression === "" && calc.last && continuesFromAnswer(event.key)) {
      event.preventDefault();
      insert(event.key);
    }
  }

  function onPaste(event: ClipboardEvent): void {
    const raw = event.clipboardData?.getData("text") ?? "";
    const text = cleanPaste(raw);
    remember();
    // The browser pastes clean text itself; text to clean, or to continue from the answer, is inserted by hand.
    const fromAnswer = calc.expression === "" && calc.last !== null && continuesFromAnswer(text);
    if (text === raw && !fromAnswer) return;
    event.preventDefault();
    if (text) insert(text);
  }

  const TYPED = /^[0-9a-zA-Z.,;+\-*/^()[\]!%πφ√×÷−]$/;

  /** Typing anywhere on the page goes to the expression; Ctrl+V anywhere pastes into it. */
  function onWindowKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (!input || target === input || target?.closest("input, select, textarea, [contenteditable]"))
      return;
    if (event.ctrlKey || event.metaKey || event.altKey) {
      if (event.altKey && MEMORY_KEYS[event.code]) {
        event.preventDefault();
        MEMORY_KEYS[event.code]?.();
      }
      return;
    }
    const onButton = target?.closest("button, a, [role='tab']");
    if ((event.key === "Enter" || event.key === "=") && !onButton) {
      event.preventDefault();
      run("equals");
    } else if (event.key === "Escape") {
      run("clear");
    } else if (event.key === "Backspace") {
      event.preventDefault();
      selection = { start: calc.expression.length, end: calc.expression.length };
      run("backspace");
    } else if (event.code === "NumpadDecimal" || (TYPED.test(event.key) && event.key !== " ")) {
      event.preventDefault();
      selection = { start: calc.expression.length, end: calc.expression.length };
      insert(event.code === "NumpadDecimal" ? calc.separator : event.key);
    }
  }

  function onWindowPaste(event: ClipboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (!input || target === input || target?.closest("input, textarea, [contenteditable]")) return;
    const text = cleanPaste(event.clipboardData?.getData("text") ?? "");
    if (!text) return;
    event.preventDefault();
    selection = { start: calc.expression.length, end: calc.expression.length };
    insert(text);
  }
</script>

<svelte:window onkeydown={onWindowKeydown} onpaste={onWindowPaste} />

<section class="calculator" class:scientific aria-labelledby="calc-title">
  <div class="head">
    <h1 id="calc-title" tabindex="-1">{title}</h1>
    <div class="settings">
      {#if scientific}
        <fieldset class="segmented">
          <legend class="visually-hidden">Angle unit</legend>
          {#each [["deg", "DEG", "Degrees"], ["rad", "RAD", "Radians"], ["grad", "GRAD", "Gradians"]] as [value, label, name] (value)}
            <label title={name}>
              <input
                type="radio"
                name="angle"
                {value}
                checked={calc.settings.angle === value}
                onchange={() => {
                  calc.update({ angle: value as "deg" | "rad" | "grad" });
                }}
              />
              <span aria-hidden="true">{label}</span>
              <span class="visually-hidden">{name}</span>
            </label>
          {/each}
        </fieldset>
        <label class="field">
          <span>Notation</span>
          <select
            value={calc.settings.notation}
            onchange={(e) => {
              calc.update({
                notation: e.currentTarget.value as "auto" | "scientific" | "engineering",
              });
            }}
          >
            <option value="auto">Normal</option>
            <option value="scientific">SCI</option>
            <option value="engineering">ENG</option>
          </select>
        </label>
        <label class="check">
          <input
            type="checkbox"
            checked={calc.settings.complex}
            onchange={(e) => {
              calc.update({ complex: e.currentTarget.checked });
            }}
          />
          <span>Complex results</span>
        </label>
      {/if}
      <label class="field">
        <span>Decimal</span>
        <select
          value={calc.settings.separator}
          onchange={(e) => {
            calc.update({
              separator: e.currentTarget.value as "auto" | "." | ",",
            });
          }}
        >
          <option value="auto">Auto ({calc.separator})</option>
          <option value=",">Comma 1,5</option>
          <option value=".">Point 1.5</option>
        </select>
      </label>
    </div>
  </div>

  <div class="layout">
    <div class="main">
      <div class="display">
        <p class="previous" data-testid="previous">
          {#if calc.last}{calc.last.expression} ={/if}
        </p>
        <label class="visually-hidden" for="expression">Expression</label>
        <input
          bind:this={input}
          id="expression"
          class="expression"
          type="text"
          inputmode={scientific ? "text" : "decimal"}
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          value={calc.expression}
          aria-invalid={problem ? "true" : undefined}
          aria-describedby={problem ? "expression-error" : undefined}
          oninput={onInput}
          onkeydown={onKeydown}
          onkeyup={remember}
          onclick={remember}
          onselect={remember}
          onblur={remember}
          onpaste={onPaste}
        />
        {#if marked}
          <p class="mirror" aria-hidden="true">
            {marked.before}<mark>{marked.bad}</mark>{marked.after}
          </p>
        {/if}
        <p class="result" data-testid="result">
          {#if calc.expression.trim() !== "" && calc.preview?.ok}
            <span class="soft">= {calc.preview.text}</span>
          {:else if calc.expression.trim() === "" && calc.last}
            {calc.last.result}
          {:else if calc.expression.trim() === ""}
            0
          {/if}
        </p>
        {#if problem}
          <p id="expression-error" class="error">{problem.message}</p>
        {/if}
        <p class="visually-hidden" role="status" aria-live="polite" data-testid="announcement">
          {calc.announcement}
        </p>
      </div>

      <div class="memory" role="group" aria-label="Memory">
        <button
          type="button"
          onclick={() => {
            calc.memoryClear();
          }}
          aria-keyshortcuts="Alt+L"
          title="Memory clear (Alt+L)"
        >
          MC
        </button>
        <button
          type="button"
          onclick={() => {
            const top = calc.memory[0];
            if (top !== undefined) insert(calc.recall(top));
          }}
          aria-keyshortcuts="Alt+R"
          title="Memory recall (Alt+R)"
          disabled={calc.memory.length === 0}
        >
          MR
        </button>
        <button
          type="button"
          onclick={() => {
            calc.memoryAdd(1);
          }}
          aria-keyshortcuts="Alt+P"
          title="Memory add (Alt+P)"
        >
          M+
        </button>
        <button
          type="button"
          onclick={() => {
            calc.memoryAdd(-1);
          }}
          aria-keyshortcuts="Alt+Q"
          title="Memory subtract (Alt+Q)"
        >
          M−
        </button>
        <button
          type="button"
          onclick={() => {
            calc.memoryStore();
          }}
          aria-keyshortcuts="Alt+M"
          title="Memory store (Alt+M)"
        >
          MS
        </button>
      </div>

      <div class="pads">
        {#if scientific}
          <div class="extra">
            <div class="toggles" role="group" aria-label="Function keys">
              <button type="button" aria-pressed={second} onclick={() => (second = !second)}>
                2nd
              </button>
              <button type="button" aria-pressed={hyp} onclick={() => (hyp = !hyp)}>hyp</button>
            </div>
            <Keypad keys={extra} columns={5} label="Scientific functions" onpress={press} />
          </div>
        {/if}
        <Keypad keys={basic} columns={4} label="Keypad" onpress={press} />
      </div>
    </div>

    <SidePanel
      onuse={(text: string) => {
        insert(text);
      }}
    />
  </div>
</section>

<style>
  .calculator {
    display: grid;
    gap: 1rem;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem 1rem;
  }
  h1 {
    margin: 0;
    font-size: 1.25rem;
  }
  .settings {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 1rem;
    font-size: 0.875rem;
  }
  .segmented {
    display: inline-flex;
    margin: 0;
    padding: 2px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
  }
  .segmented label {
    position: relative;
  }
  .segmented input {
    position: absolute;
    opacity: 0;
    inset: 0;
    margin: 0;
    cursor: pointer;
  }
  .segmented span[aria-hidden] {
    display: block;
    padding: 0.25rem 0.6rem;
    border-radius: 6px;
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    color: var(--ink-soft);
  }
  .segmented input:checked + span {
    background: var(--paper);
    color: var(--ink);
    box-shadow: inset 0 -2px 0 var(--accent);
  }
  .segmented input:focus-visible + span {
    outline: 2px solid var(--focus);
    outline-offset: 1px;
  }
  .field,
  .check {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    color: var(--ink-soft);
  }
  select {
    padding: 0.25rem 0.4rem;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--paper);
    color: var(--ink);
    font: inherit;
  }
  .check input {
    width: 1rem;
    height: 1rem;
    accent-color: var(--accent);
  }

  .layout {
    display: grid;
    gap: 1rem;
    align-items: start;
  }
  @media (min-width: 60rem) {
    .layout {
      grid-template-columns: minmax(0, 1fr) 20rem;
    }
  }
  .main {
    display: grid;
    gap: 0.75rem;
    min-width: 0;
  }

  .display {
    display: grid;
    gap: 0.15rem;
    padding: 0.75rem 1rem 0.9rem;
    border-radius: var(--radius);
    background: var(--display-bg);
    color: var(--display-ink);
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }
  .previous {
    min-height: 1.25rem;
    margin: 0;
    overflow: hidden;
    color: var(--display-soft);
    font-size: 0.875rem;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .expression {
    width: 100%;
    padding: 0.2rem 0;
    border: 0;
    border-bottom: 1px solid transparent;
    background: transparent;
    color: var(--display-ink);
    font: inherit;
    font-size: 1.375rem;
    text-align: right;
    caret-color: var(--accent);
  }
  .expression::placeholder {
    color: var(--display-soft);
  }
  .expression:focus-visible {
    outline: none;
    border-bottom-color: var(--display-soft);
  }
  .mirror {
    margin: 0;
    overflow: hidden;
    color: var(--display-soft);
    font-size: 0.875rem;
    text-align: right;
    white-space: pre;
    text-overflow: ellipsis;
  }
  mark {
    background: transparent;
    color: var(--display-error);
    text-decoration: underline wavy var(--display-error);
    text-underline-offset: 3px;
  }
  .result {
    min-height: 2.75rem;
    margin: 0;
    overflow-x: auto;
    font-size: clamp(1.75rem, 5vw, 2.25rem);
    font-weight: 500;
    line-height: 1.25;
    text-align: right;
    white-space: nowrap;
  }
  .soft {
    color: var(--display-soft);
    font-size: 0.7em;
  }
  .error {
    margin: 0;
    color: var(--display-error);
    font-family: var(--font-ui);
    font-size: 0.875rem;
    text-align: right;
  }

  .memory {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 0.35rem;
  }
  .memory button,
  .toggles button {
    min-height: 2.25rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: transparent;
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.875rem;
    cursor: pointer;
  }
  .memory button:hover:not(:disabled),
  .toggles button:hover {
    background: var(--surface);
  }
  .memory button:disabled {
    color: var(--ink-soft);
    cursor: default;
  }
  .toggles {
    display: flex;
    gap: 0.35rem;
    margin-bottom: 0.35rem;
  }
  .toggles button {
    padding: 0 0.9rem;
  }
  .toggles button[aria-pressed="true"] {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .pads {
    display: grid;
    gap: 0.75rem;
  }
  @media (min-width: 48rem) {
    .scientific .pads {
      grid-template-columns: 5fr 4fr;
      align-items: end;
    }
  }
</style>
