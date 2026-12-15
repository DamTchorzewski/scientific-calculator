<script lang="ts">
  import {
    CalcError,
    evaluateProgrammer,
    formatProgrammer,
    toBits,
    type Radix,
    type WordSize,
  } from "@damreboot/calc-engine";
  import { cleanPaste } from "$lib/editing";
  import { readStored, writeStored } from "$lib/storage";
  import FloatInspector from "./FloatInspector.svelte";

  let { title }: { title: string } = $props();

  interface Settings {
    wordSize: WordSize;
    signed: boolean;
    base: Radix;
  }
  const KEY = "calc.programmer";
  const stored = readStored<Partial<Settings>>(KEY, {});
  let settings: Settings = $state({
    wordSize: [8, 16, 32, 64].includes(stored.wordSize ?? 0) ? (stored.wordSize as WordSize) : 64,
    signed: stored.signed !== false,
    base: [2, 8, 10, 16].includes(stored.base ?? 0) ? (stored.base as Radix) : 10,
  });
  $effect(() => {
    writeStored(KEY, $state.snapshot(settings));
  });

  const WORDS: [WordSize, string][] = [
    [64, "QWORD"],
    [32, "DWORD"],
    [16, "WORD"],
    [8, "BYTE"],
  ];
  const BASES: [Radix, string, string][] = [
    [16, "HEX", "Hexadecimal"],
    [10, "DEC", "Decimal"],
    [8, "OCT", "Octal"],
    [2, "BIN", "Binary"],
  ];

  let expression = $state("");
  let input: HTMLInputElement | undefined = $state();
  let value = $state(0n);
  let previous = $state("");
  let announcement = $state("");

  const options = $derived({
    wordSize: settings.wordSize,
    signed: settings.signed,
    base: settings.base,
  });

  const live = $derived.by(() => {
    if (expression.trim() === "") return { ok: true as const, value };
    try {
      return { ok: true as const, value: evaluateProgrammer(expression, options) };
    } catch (error) {
      const e = error instanceof CalcError ? error : new CalcError("syntax", "Invalid input");
      return { ok: false as const, message: e.message, start: e.start, end: e.end };
    }
  });
  const shown = $derived(live.ok ? live.value : value);
  const bits = $derived(toBits(shown, settings.wordSize));
  const nibbles = $derived(
    Array.from({ length: settings.wordSize / 4 }, (_, n) => bits.slice(n * 4, n * 4 + 4)),
  );

  const text = (v: bigint, base: Radix, group = false) =>
    formatProgrammer(v, base, { wordSize: settings.wordSize, signed: settings.signed, group });

  /** Replaces the expression with a value written in the input base. */
  function setValue(v: bigint): void {
    value = v;
    expression = text(v, settings.base);
  }

  function equals(): void {
    if (expression.trim() === "") return;
    if (!live.ok) {
      announcement = `Error: ${live.message}`;
      return;
    }
    previous = `${expression} =`;
    setValue(live.value);
    announcement = `Result: ${text(live.value, settings.base)} ${BASES.find((b) => b[0] === settings.base)?.[2] ?? ""}`;
  }

  /** Changing the input base, word or sign keeps the value and rewrites it. */
  function change(update: Partial<Settings>): void {
    const current = shown;
    settings = { ...settings, ...update };
    setValue(current);
  }

  function insert(t: string): void {
    const start = input?.selectionStart ?? expression.length;
    const end = input?.selectionEnd ?? expression.length;
    expression = expression.slice(0, start) + t + expression.slice(end);
    const caret = start + t.length;
    queueMicrotask(() => {
      input?.focus();
      input?.setSelectionRange(caret, caret);
    });
  }

  function flip(index: number): void {
    const bit = BigInt(settings.wordSize - 1 - index);
    const unsigned = BigInt.asUintN(settings.wordSize, shown) ^ (1n << bit);
    const next = settings.signed
      ? BigInt.asIntN(settings.wordSize, unsigned)
      : BigInt.asUintN(settings.wordSize, unsigned);
    setValue(next);
    announcement = `Bit ${String(bit)} is ${bits[index] ? "0" : "1"}`;
  }

  const DIGITS = "0123456789ABCDEF".split("");
  const digitAllowed = (d: string) => parseInt(d, 16) < settings.base;

  const OPERATORS: [string, string, string][] = [
    ["AND", " and ", "Bitwise and"],
    ["OR", " or ", "Bitwise or"],
    ["XOR", " xor ", "Bitwise exclusive or"],
    ["NOT", "not ", "Bitwise not"],
    ["NAND", " nand ", "Bitwise not and"],
    ["NOR", " nor ", "Bitwise not or"],
    ["<<", " << ", "Shift left"],
    [">>", " >> ", "Shift right"],
    ["ROL", " rol ", "Rotate left"],
    ["ROR", " ror ", "Rotate right"],
    ["(", "(", "Open bracket"],
    [")", ")", "Close bracket"],
    ["mod", " mod ", "Remainder"],
    ["÷", "÷", "Divide"],
    ["×", "×", "Multiply"],
    ["−", "−", "Minus"],
    ["+", "+", "Plus"],
  ];

  function onKeydown(event: KeyboardEvent): void {
    if (event.key === "Enter" || event.key === "=") {
      event.preventDefault();
      equals();
    } else if (event.key === "Escape") {
      event.preventDefault();
      expression = "";
      value = 0n;
      previous = "";
    }
  }

  function onPaste(event: ClipboardEvent): void {
    const pasted = cleanPaste(event.clipboardData?.getData("text") ?? "");
    event.preventDefault();
    if (pasted) insert(pasted);
  }
</script>

<div class="workbench">
  <section class="programmer" aria-labelledby="prog-title">
    <div class="head">
      <h1 id="prog-title" tabindex="-1">{title}</h1>
      <div class="settings">
        <fieldset class="segmented">
          <legend class="visually-hidden">Word size</legend>
          {#each WORDS as [size, label] (size)}
            <label>
              <input
                type="radio"
                name="word"
                checked={settings.wordSize === size}
                onchange={() => {
                  change({ wordSize: size });
                }}
              />
              <span>{label}</span>
            </label>
          {/each}
        </fieldset>
        <fieldset class="segmented">
          <legend class="visually-hidden">Sign</legend>
          {#each [true, false] as signed (signed)}
            <label>
              <input
                type="radio"
                name="signed"
                checked={settings.signed === signed}
                onchange={() => {
                  change({ signed });
                }}
              />
              <span>{signed ? "Signed" : "Unsigned"}</span>
            </label>
          {/each}
        </fieldset>
      </div>
    </div>

    <div class="display">
      <p class="previous">{previous}</p>
      <label class="visually-hidden" for="prog-expression">Expression</label>
      <input
        bind:this={input}
        id="prog-expression"
        class="expression"
        type="text"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        placeholder="0xFF and 0b1010"
        value={expression}
        aria-invalid={live.ok ? undefined : "true"}
        aria-describedby={live.ok ? undefined : "prog-error"}
        oninput={(e) => {
          expression = e.currentTarget.value;
        }}
        onkeydown={onKeydown}
        onpaste={onPaste}
      />
      {#if !live.ok}
        <p id="prog-error" class="error">{live.message}</p>
      {/if}
      <fieldset class="bases">
        <legend class="visually-hidden">Input base and the value in every base</legend>
        {#each BASES as [base, label, name] (base)}
          <label class="base" class:active={settings.base === base}>
            <input
              type="radio"
              name="base"
              checked={settings.base === base}
              onchange={() => {
                change({ base });
              }}
            />
            <span class="base-label" title={name}>{label}</span>
            <output class="base-value" data-testid="base-{label.toLowerCase()}">
              {text(shown, base, true)}
            </output>
          </label>
        {/each}
      </fieldset>
      <p class="visually-hidden" role="status" aria-live="polite" data-testid="prog-announcement">
        {announcement}
      </p>
    </div>

    <div class="bitpad" role="group" aria-label="Bits, click to flip">
      {#each nibbles as nibble, n (n)}
        <div class="nibble">
          <div class="nibble-bits">
            {#each nibble as bit, k (k)}
              {@const index = n * 4 + k}
              <button
                type="button"
                class="bit"
                aria-pressed={bit}
                onclick={() => {
                  flip(index);
                }}
              >
                <span class="visually-hidden">Bit {settings.wordSize - 1 - index}</span>
                {bit ? "1" : "0"}
              </button>
            {/each}
          </div>
          <span class="nibble-index" aria-hidden="true">{settings.wordSize - 4 - n * 4}</span>
        </div>
      {/each}
    </div>

    <div class="pads">
      <div class="keys ops" role="group" aria-label="Operators">
        {#each OPERATORS as [label, insertText, name] (label)}
          <button
            type="button"
            class="key op"
            aria-label={/[A-Za-z]/.test(label) && label.toLowerCase() !== name.toLowerCase()
              ? `${label}, ${name}`
              : name}
            onclick={() => {
              insert(insertText);
            }}
          >
            {label}
          </button>
        {/each}
      </div>
      <div class="keys digits" role="group" aria-label="Digits">
        {#each DIGITS as d (d)}
          <button
            type="button"
            class="key"
            disabled={!digitAllowed(d)}
            onclick={() => {
              insert(d);
            }}
          >
            {d}
          </button>
        {/each}
        <button
          type="button"
          class="key util"
          aria-label="C, Clear"
          onclick={() => {
            expression = "";
            value = 0n;
            previous = "";
          }}
        >
          C
        </button>
        <button
          type="button"
          class="key util"
          aria-label="Delete last character"
          onclick={() => {
            expression = expression.slice(0, -1);
          }}
        >
          ⌫
        </button>
        <button
          type="button"
          class="key util"
          aria-label="Change sign"
          onclick={() => {
            setValue(
              settings.signed
                ? BigInt.asIntN(settings.wordSize, -shown)
                : BigInt.asUintN(settings.wordSize, -shown),
            );
          }}
        >
          ±
        </button>
        <button type="button" class="key eq" aria-label="Equals" onclick={equals}>=</button>
      </div>
    </div>
  </section>
  <FloatInspector />
</div>

<style>
  .workbench {
    display: grid;
    gap: 1.5rem;
    align-items: start;
  }
  @media (min-width: 80rem) {
    .workbench {
      grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
    }
  }
  .programmer {
    display: grid;
    gap: 1rem;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }
  h1 {
    margin: 0;
    font-size: 1.25rem;
  }
  .settings {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .segmented {
    display: inline-flex;
    margin: 0;
    padding: 2px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
  }
  .segmented label,
  .base {
    position: relative;
  }
  .segmented input,
  .base input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .segmented span {
    display: block;
    padding: 0.25rem 0.6rem;
    border-radius: 6px;
    color: var(--ink-soft);
    font-family: var(--font-mono);
    font-size: 0.8125rem;
  }
  .segmented input:checked + span {
    background: var(--paper);
    color: var(--ink);
    box-shadow: inset 0 -2px 0 var(--accent);
  }
  .segmented input:focus-visible + span,
  .base input:focus-visible ~ .base-label {
    outline: 2px solid var(--focus);
    outline-offset: 1px;
  }
  .display {
    display: grid;
    gap: 0.25rem;
    padding: 0.75rem 1rem;
    border-radius: var(--radius);
    background: var(--display-bg);
    color: var(--display-ink);
    font-family: var(--font-mono);
  }
  .previous {
    min-height: 1.25rem;
    margin: 0;
    color: var(--display-soft);
    font-size: 0.875rem;
    text-align: right;
  }
  .expression {
    width: 100%;
    border: 0;
    background: transparent;
    color: var(--display-ink);
    font: inherit;
    font-size: 1.5rem;
    text-align: right;
    caret-color: var(--accent);
  }
  .expression::placeholder {
    color: var(--display-soft);
  }
  .expression:focus-visible {
    outline: none;
    box-shadow: 0 1px 0 var(--display-soft);
  }
  .error {
    margin: 0;
    color: var(--display-error);
    font-family: var(--font-ui);
    font-size: 0.875rem;
    text-align: right;
  }
  .bases {
    display: grid;
    gap: 0.15rem;
    margin: 0.5rem 0 0;
    padding: 0;
    border: 0;
  }
  .base {
    display: grid;
    grid-template-columns: 3rem 1fr;
    align-items: baseline;
    gap: 0.5rem;
    padding: 0.2rem 0.4rem;
    border-radius: 6px;
  }
  .base.active {
    background: color-mix(in srgb, var(--display-ink) 10%, transparent);
  }
  .base-label {
    color: var(--display-soft);
    font-size: 0.8125rem;
  }
  .base.active .base-label {
    color: var(--display-ink);
    box-shadow: inset 2px 0 0 var(--accent);
    padding-left: 0.35rem;
  }
  .base-value {
    overflow-wrap: anywhere;
    text-align: right;
  }
  .bitpad {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
    gap: 0.5rem 0.75rem;
  }
  .nibble {
    display: grid;
    gap: 0.1rem;
  }
  .nibble-bits {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 2px;
  }
  .bit {
    min-width: 1.5rem;
    min-height: 1.75rem;
    border: 1px solid var(--line);
    border-radius: 4px;
    background: var(--paper);
    color: var(--ink-soft);
    font-family: var(--font-mono);
    font-size: 0.875rem;
    cursor: pointer;
  }
  .bit[aria-pressed="true"] {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--ink);
    font-weight: 600;
  }
  .nibble-index {
    color: var(--ink-soft);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    text-align: right;
  }
  .pads {
    display: grid;
    gap: 0.75rem;
  }
  @media (min-width: 48rem) {
    .pads {
      grid-template-columns: 3fr 2fr;
    }
  }
  .keys {
    display: grid;
    gap: 0.35rem;
  }
  .ops {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
  .digits {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .key {
    min-height: 2.75rem;
    border: 1px solid var(--key-edge);
    border-bottom-width: 2px;
    border-radius: 10px;
    background: var(--key);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 1rem;
    cursor: pointer;
  }
  .key:disabled {
    color: var(--ink-soft);
    opacity: 0.45;
    cursor: default;
  }
  .op,
  .util {
    background: var(--key-op);
  }
  .eq {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--accent-ink);
  }
</style>
