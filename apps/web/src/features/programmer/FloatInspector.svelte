<script lang="ts">
  import {
    CalcError,
    evaluate,
    FLOAT_LAYOUT,
    floatBytes,
    floatParts,
    floatToBits,
    roundingError,
    type FloatFormat,
  } from "@damreboot/calc-engine";
  import { readStored, writeStored } from "$lib/storage";

  /** `pane`: one pane of the workbench, with a title bar and without its own frame. */
  let { pane = false }: { pane?: boolean } = $props();

  const KEY = "calc.float";
  const stored = readStored<{ format?: FloatFormat; text?: string }>(KEY, {});

  let format: FloatFormat = $state(stored.format === "float32" ? "float32" : "float64");
  let text = $state(typeof stored.text === "string" ? stored.text : "0.1");
  let error = $state("");
  let announcement = $state("");
  /** The bits shown; typing a number sets them, flipping a bit changes them directly (NaN payloads included). */
  let bits = $state(0n);

  $effect(() => {
    writeStored(KEY, { format, text });
  });

  /** A typed value as a JavaScript number: expressions, `NaN`, `Infinity` and `-0` included. */
  function toNumber(input: string): number {
    const t = input.trim();
    if (/^[-+]?(inf|infinity|∞)$/i.test(t)) return t.startsWith("-") ? -Infinity : Infinity;
    if (/^nan$/i.test(t)) return NaN;
    if (/^-0(\.0*)?$/.test(t)) return -0;
    // The shortest decimal string of the 50-digit result rounds to the nearest double exactly once.
    return Number(evaluate(t).toString());
  }

  function read(): void {
    if (text.trim() === "") {
      error = "";
      return;
    }
    try {
      bits = floatToBits(toNumber(text), format);
      error = "";
    } catch (e) {
      error = e instanceof CalcError ? e.message : "Not a number";
    }
  }
  read();

  const layout = $derived(FLOAT_LAYOUT[format]);
  const parts = $derived(floatParts(bits, format));
  const delta = $derived(error ? undefined : roundingError(text, parts));
  const width = $derived(layout.bits / 4);
  const hex = (n: bigint, digits: number) => n.toString(16).toUpperCase().padStart(digits, "0");
  const bytes = (endian: "big" | "little") =>
    floatBytes(bits, format, endian)
      .map((b) => b.toString(16).toUpperCase().padStart(2, "0"))
      .join(" ");
  /** The bit pattern in base 8 and base 2, grouped for reading (octal in threes, binary in nibbles). */
  const group = (t: string, size: number) =>
    t
      .padStart(Math.ceil(t.length / size) * size, "0")
      .replace(new RegExp(`(.{${String(size)}})(?=.)`, "g"), "$1 ");
  const octal = $derived(bits.toString(8).padStart(Math.ceil(layout.bits / 3), "0"));
  const binary = $derived(group(bits.toString(2).padStart(layout.bits, "0"), 4));
  const shownValue = (v: number) => (Object.is(v, -0) ? "-0" : String(v));

  /** Bit position (63 … 0) of each cell, most significant first. */
  const positions = $derived(Array.from({ length: layout.bits }, (_, k) => layout.bits - 1 - k));
  const field = (bit: number): "sign" | "exponent" | "mantissa" =>
    bit === layout.bits - 1 ? "sign" : bit >= layout.mantissa ? "exponent" : "mantissa";
  const isSet = (bit: number) => ((bits >> BigInt(bit)) & 1n) === 1n;

  function setFormat(next: FloatFormat): void {
    if (next === format) return;
    const value = parts.value;
    format = next;
    bits = floatToBits(value, next);
    text = shownValue(floatParts(bits, next).value);
    error = "";
  }

  function flip(bit: number): void {
    bits = bits ^ (1n << BigInt(bit));
    const next = floatParts(bits, format);
    text = shownValue(next.value);
    error = "";
    announcement = `Bit ${String(bit)} (${field(bit)}) is ${isSet(bit) ? "1" : "0"}. Value ${text}`;
  }

  /** The next representable value up or down: one step of the bits, across zero correctly. */
  function step(direction: 1 | -1): void {
    const max = (1n << BigInt(layout.bits)) - 1n;
    const signBit = 1n << BigInt(layout.bits - 1);
    const magnitude = bits & (signBit - 1n);
    const negative = (bits & signBit) !== 0n;
    let next: bigint;
    if (magnitude === 0n) next = direction === 1 ? 1n : signBit | 1n;
    else if (negative === (direction === -1)) next = bits + 1n;
    else next = bits - 1n;
    bits = next & max;
    text = shownValue(floatParts(bits, format).value);
    error = "";
    announcement = `Value ${text}`;
  }

  // Roving focus in the bit grid: one tab stop, arrow keys move, Space or Enter flips.
  let focusIndex = $state(0);
  let grid: HTMLDivElement | undefined = $state();
  function onGridKey(event: KeyboardEvent): void {
    const columns = window.matchMedia("(min-width: 40rem)").matches ? 16 : 8;
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -columns,
      ArrowDown: columns,
      Home: -focusIndex,
      End: layout.bits - 1 - focusIndex,
    };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    focusIndex = Math.max(0, Math.min(layout.bits - 1, focusIndex + move));
    grid?.querySelectorAll<HTMLButtonElement>("button")[focusIndex]?.focus();
  }
</script>

<section class="inspector" class:pane aria-labelledby="float-title">
  <div class="head">
    <h2 id="float-title">IEEE-754 inspector</h2>
    <fieldset class="segmented">
      <legend class="visually-hidden">Format</legend>
      {#each [["float64", "float64 · double"], ["float32", "float32 · single"]] as [id, name] (id)}
        <label>
          <input
            type="radio"
            name="float-format"
            value={id}
            checked={format === id}
            onchange={() => {
              setFormat(id as FloatFormat);
            }}
          />
          <span>{name}</span>
        </label>
      {/each}
    </fieldset>
  </div>

  <div class="entry">
    <label for="float-input">Decimal value</label>
    <input
      id="float-input"
      type="text"
      inputmode="decimal"
      autocomplete="off"
      spellcheck="false"
      bind:value={text}
      oninput={read}
      aria-invalid={error ? "true" : undefined}
      aria-describedby={error ? "float-error" : "float-help"}
    />
    <button
      type="button"
      class="small"
      onclick={() => {
        step(-1);
      }}
    >
      −1 ulp<span class="visually-hidden">, next value down</span>
    </button>
    <button
      type="button"
      class="small"
      onclick={() => {
        step(1);
      }}
    >
      +1 ulp<span class="visually-hidden">, next value up</span>
    </button>
  </div>
  {#if error}
    <p id="float-error" class="error">{error}</p>
  {:else}
    <p id="float-help" class="soft">
      An expression, <code>NaN</code>, <code>Infinity</code> or <code>-0</code>. Flip any bit below.
    </p>
  {/if}

  <dl class="readouts" aria-label="Bit pattern">
    <div class="readout hex">
      <dt>HEX</dt>
      <dd data-testid="float-hex">0x{hex(bits, width)}</dd>
    </div>
    <div class="readout">
      <dt>OCT</dt>
      <dd data-testid="float-oct">{octal}</dd>
    </div>
    <div class="readout">
      <dt>BIN</dt>
      <dd data-testid="float-bin">{binary}</dd>
    </div>
  </dl>

  <p class="legend" aria-hidden="true">
    <span class="key sign">sign 1</span>
    <span class="key exponent">exponent {layout.exponent}</span>
    <span class="key mantissa">mantissa {layout.mantissa}</span>
  </p>
  <div
    class="grid"
    class:wide={layout.bits === 64}
    role="group"
    aria-label="Bits of the {format} value, most significant first. Arrow keys move, Space flips."
    bind:this={grid}
  >
    {#each positions as bit, k (bit)}
      <button
        type="button"
        class="bit {field(bit)}"
        aria-pressed={isSet(bit)}
        tabindex={k === focusIndex ? 0 : -1}
        data-bit={bit}
        title="Bit {bit} · {field(bit)}"
        onfocus={() => (focusIndex = k)}
        onkeydown={onGridKey}
        onclick={() => {
          flip(bit);
        }}
      >
        {isSet(bit) ? "1" : "0"}
        <span class="visually-hidden">bit {bit}, {field(bit)}</span>
      </button>
    {/each}
  </div>
  <p class="visually-hidden" role="status" aria-live="polite">{announcement}</p>

  <svelte:element this={pane ? "details" : "div"} class="more">
    {#if pane}<summary>Value details</summary>{/if}
    <dl class="facts" data-testid="float-facts">
      <div>
        <dt>Stored value</dt>
        <dd data-testid="float-value">{shownValue(parts.value)}</dd>
      </div>
      <div>
        <dt>Class</dt>
        <dd>{parts.kind}</dd>
      </div>
      <div>
        <dt>Sign · exponent · mantissa</dt>
        <dd>
          {parts.sign} · {parts.exponentField}
          <span class="soft">
            ({parts.kind === "normal" || parts.kind === "subnormal"
              ? `2^${String(parts.exponent)}`
              : "special"})
          </span>
          · 0x{hex(parts.mantissaField, Math.ceil(layout.mantissa / 4))}
        </dd>
      </div>
      <div class="full">
        <dt>Exact decimal value</dt>
        <dd class="exact" data-testid="float-exact">{parts.exact}</dd>
      </div>
      {#if delta !== undefined}
        <div class="full">
          <dt>Rounding error (stored − typed)</dt>
          <dd data-testid="float-error-value">{delta}</dd>
        </div>
      {/if}
      <div class="full">
        <dt>Bytes, big-endian (network order)</dt>
        <dd data-testid="float-big">{bytes("big")}</dd>
      </div>
      <div class="full">
        <dt>Bytes, little-endian (x86, ARM memory)</dt>
        <dd data-testid="float-little">{bytes("little")}</dd>
      </div>
    </dl>
  </svelte:element>
</section>

<style>
  .inspector {
    container-type: inline-size;
    display: grid;
    gap: 0.75rem;
    align-content: start;
    padding: 1rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--panel);
  }
  .readouts {
    display: grid;
    gap: 0.5rem;
    margin: 0;
  }
  .readout {
    display: grid;
    grid-template-columns: 2.75rem minmax(0, 1fr);
    align-items: baseline;
    gap: 0.5rem;
    padding: 0.55rem 0.8rem;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--paper);
  }
  .readout.hex {
    border-color: var(--accent);
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 35%, transparent);
  }
  .readout dt {
    color: var(--ink-soft);
    font-family: var(--font-mono);
    font-size: 0.8125rem;
  }
  .readout dd {
    font-size: 1rem;
    letter-spacing: 0.02em;
  }
  .readout.hex dd {
    color: var(--ink);
    font-size: 1.125rem;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  h2 {
    margin: 0;
    font-size: 1rem;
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
  .segmented input:focus-visible + span {
    outline: 2px solid var(--focus);
    outline-offset: 1px;
  }
  .entry {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 0.4rem;
  }
  .entry label {
    font-size: 0.875rem;
  }
  .entry input {
    min-width: 0;
    padding: 0.45rem 0.55rem;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--paper);
    color: var(--ink);
    font-family: var(--font-mono);
  }
  .entry input[aria-invalid="true"] {
    border-color: var(--danger);
  }
  .small {
    min-height: 2rem;
    padding: 0 0.55rem;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    cursor: pointer;
  }
  .error {
    margin: 0;
    color: var(--danger);
    font-size: 0.8125rem;
  }
  .soft {
    margin: 0;
    color: var(--ink-soft);
    font-size: 0.8125rem;
  }
  .legend {
    display: flex;
    gap: 0.75rem;
    margin: 0;
    font-size: 0.75rem;
    color: var(--ink-soft);
  }
  .key::before {
    content: "";
    display: inline-block;
    width: 0.65rem;
    height: 0.65rem;
    margin-right: 0.3rem;
    border-radius: 2px;
    vertical-align: -0.05rem;
    border: 2px solid currentColor;
  }
  .key.sign::before {
    border-color: var(--danger);
  }
  .key.exponent::before {
    border-color: var(--amber);
  }
  .key.mantissa::before {
    border-color: var(--accent);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(8, minmax(1.5rem, 1fr));
    gap: 4px;
  }
  /* Sixteen bits a row once the inspector itself is wide enough: it is also a narrow workbench pane. */
  @container (min-width: 30rem) {
    .grid.wide,
    .grid {
      grid-template-columns: repeat(16, minmax(1.5rem, 1fr));
    }
  }
  .bit {
    min-height: 2rem;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--paper);
    color: var(--ink-soft);
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    cursor: pointer;
  }
  .bit.sign {
    border-color: var(--danger);
  }
  .bit.exponent {
    border-color: var(--amber);
  }
  .bit.mantissa {
    border-color: var(--accent);
  }
  .bit[aria-pressed="true"] {
    color: var(--ink);
    font-weight: 700;
  }
  .bit.exponent[aria-pressed="true"] {
    background: var(--amber-soft);
  }
  .bit.mantissa[aria-pressed="true"],
  .bit.sign[aria-pressed="true"] {
    background: var(--accent-soft);
  }
  .facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
    gap: 0.5rem 1rem;
    margin: 0;
  }
  .facts .full {
    grid-column: 1 / -1;
  }
  dt {
    color: var(--ink-soft);
    font-size: 0.75rem;
  }
  dd {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.875rem;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .exact {
    color: var(--amber);
  }

  .more summary {
    margin-bottom: 0.5rem;
    color: var(--ink-soft);
    font-size: 0.875rem;
    cursor: pointer;
  }

  /* As a workbench pane: the card is the slot's; the title becomes a bar across it. */
  .pane {
    height: 100%;
    padding: 0 1rem 1rem;
    border: 0;
    border-radius: 0;
  }
  .pane .head {
    margin: 0 -1rem;
    padding: 0.7rem 1rem;
    border-bottom: 1px solid var(--line);
  }
</style>
