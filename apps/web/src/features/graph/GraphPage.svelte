<script lang="ts">
  import { CalcError, compile } from "@damreboot/calc-engine";
  import { theme } from "../../app/theme.svelte";
  import { download } from "$lib/download";
  import {
    buildScene,
    DEFAULT_VIEW,
    drawScene,
    fromPixelX,
    fromPixelY,
    label,
    toPixelX,
    toPixelY,
    pan,
    sceneToSvg,
    zoom,
    type Marker,
    type Viewport,
  } from "$lib/plot";
  import { findIntersections, findZeros, tidy, type Fn } from "$lib/roots";
  import { readStored, writeStored } from "$lib/storage";

  /** `pane`: shown as one pane of the workbench, with an h2 and the function list above the plot. */
  let { title, pane = false }: { title: string; pane?: boolean } = $props();

  // Cyan and amber first (the design's two accents), then four more that keep 3:1 against the plot background.
  const LIGHT = ["#0e7490", "#a14a06", "#047857", "#7c3aed", "#be185d", "#1d4ed8"];
  const DARK = ["#22d3ee", "#fbbf24", "#34d399", "#c4b5fd", "#f9a8d4", "#8ab4ff"];
  const MAX = 6;

  interface Entry {
    id: number;
    text: string;
    visible: boolean;
  }
  const KEY = "calc.graph";
  interface Layers {
    roots: boolean;
    crossings: boolean;
    grid: boolean;
  }
  const stored = readStored<{ entries?: Entry[]; view?: Viewport; layers?: Partial<Layers> }>(
    KEY,
    {},
  );
  let entries: Entry[] = $state(
    Array.isArray(stored.entries) && stored.entries.length
      ? stored.entries.slice(0, MAX)
      : [
          { id: 1, text: "sin(x)", visible: true },
          { id: 2, text: "x^2/4 - 1", visible: true },
        ],
  );
  let view: Viewport = $state(stored.view ?? { ...DEFAULT_VIEW });
  /** What the plot marks: zeros, intersections and the grid; each can be turned off. */
  let layers: Layers = $state({
    roots: stored.layers?.roots !== false,
    crossings: stored.layers?.crossings !== false,
    grid: stored.layers?.grid !== false,
  });
  $effect(() => {
    writeStored(KEY, {
      entries: $state.snapshot(entries),
      view: $state.snapshot(view),
      layers: $state.snapshot(layers),
    });
  });

  const palette = $derived(theme.dark ? DARK : LIGHT);
  const colorOf = (index: number) => palette[index % palette.length] as string;

  /** Each entry compiled, or its error. */
  const compiled = $derived(
    entries.map((entry, index) => {
      if (entry.text.trim() === "") return { entry, index, fn: undefined, error: undefined };
      try {
        const f = compile(entry.text, { variables: ["x"] });
        const fn: Fn = (x) => f({ x });
        return { entry, index, fn, error: undefined };
      } catch (error) {
        const message = error instanceof CalcError ? error.message : "Invalid function";
        return { entry, index, fn: undefined, error: message };
      }
    }),
  );
  const shown = $derived(compiled.filter((c) => c.fn && c.entry.visible));

  const points = $derived.by(() => {
    const found: { text: string; tag: string; kind: "root" | "crossing"; marker: Marker }[] = [];
    const span = view.xMax - view.xMin;
    for (const c of shown) {
      const fn = c.fn as Fn;
      for (const x of findZeros(fn, view.xMin, view.xMax, 800)) {
        found.push({
          text: `f${c.index + 1} zero at x = ${label(x)}`,
          tag: `Root: x = ${short(x)}`,
          kind: "root",
          marker: { x, y: 0, color: colorOf(c.index) },
        });
      }
    }
    for (let a = 0; a < shown.length; a++) {
      for (let b = a + 1; b < shown.length; b++) {
        const f = shown[a]?.fn as Fn;
        const g = shown[b]?.fn as Fn;
        for (const x of findIntersections(f, g, view.xMin, view.xMax, 800)) {
          const y = tidy(f(x), span);
          found.push({
            text: `f${(shown[a]?.index ?? 0) + 1} and f${(shown[b]?.index ?? 0) + 1} meet at (${label(x)}, ${label(y)})`,
            tag: `Intersect: (${short(x)}, ${short(y)})`,
            kind: "crossing",
            marker: { x, y, color: theme.dark ? "#e6edf7" : "#0b1324" },
          });
        }
      }
    }
    return found.slice(0, 60);
  });
  /** The points the plot marks, after the Roots and Intersections switches. */
  const marked = $derived(
    points.filter((p) => (p.kind === "root" ? layers.roots : layers.crossings)),
  );

  // Trace: the cursor follows one function; the arrow keys step along it and its value is announced.
  let tracing = $state(false);
  let traceIndex = $state(0);
  let traceX = $state(0);
  let traceAnnouncement = $state("");
  const traced = $derived(tracing ? (shown[Math.min(traceIndex, shown.length - 1)] ?? null) : null);
  const tracePoint = $derived.by(() => {
    if (!traced) return null;
    const y = (traced.fn as Fn)(traceX);
    return {
      x: traceX,
      y,
      label: `f${traced.index + 1}(${label(traceX)}) = ${Number.isFinite(y) ? label(y) : "undefined"}`,
    };
  });
  function startTrace(): void {
    tracing = !tracing;
    if (tracing) {
      traceX = cursor?.x ?? (view.xMin + view.xMax) / 2;
      traceAnnouncement = tracePoint ? `Trace on. ${tracePoint.label}` : "Trace on";
      canvas?.focus();
    } else {
      traceAnnouncement = "Trace off";
    }
  }

  let width = $state(0);
  /** As a pane the plot fills the card's free height; as a page it follows the width. */
  let boxHeight = $state(0);
  const height = $derived(
    pane && boxHeight > 0
      ? Math.round(boxHeight)
      : Math.round(Math.min(520, Math.max(260, width * 0.62))),
  );
  let canvas: HTMLCanvasElement | undefined = $state();
  let cursor: { x: number; y: number } | null = $state(null);
  /** Where the pointer is over the canvas, in pixels: places the floating readout. */
  let pointer: { x: number; y: number } | null = $state(null);
  /** Up to three decimals for the labels drawn on the plot; the list below keeps full precision. */
  const short = (t: number) => (Math.abs(t) < 5e-4 ? "0" : String(Number(t.toFixed(3))));

  const colors = $derived.by(() => {
    const base = theme.dark
      ? { background: "#060b16", grid: "#16213a", axis: "#7f8da6", text: "#9aa8bd" }
      : { background: "#fbfcfe", grid: "#e1e7f0", axis: "#46546b", text: "#46546b" };
    return layers.grid ? base : { ...base, grid: base.background };
  });
  const scene = $derived(
    width > 0
      ? buildScene(
          view,
          { width, height },
          shown.map((c) => ({ color: colorOf(c.index), fn: c.fn as Fn })),
          [
            ...marked.map((p) => p.marker),
            ...(tracePoint && Number.isFinite(tracePoint.y)
              ? [{ x: tracePoint.x, y: tracePoint.y, color: theme.dark ? "#fcd34d" : "#0b1324" }]
              : []),
          ],
          colors,
        )
      : null,
  );

  $effect(() => {
    if (!canvas || !scene) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawScene(ctx, scene);
  });

  // Pointer: one finger or the mouse pans, two fingers pinch to zoom, the wheel zooms at the cursor.
  // Plain Map on purpose: pointer positions drive gestures, not the markup.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch = 0;

  function local(event: PointerEvent | WheelEvent): { x: number; y: number } {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function onPointerDown(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, local(event));
    if (pointers.size === 2) pinch = distance();
  }

  function distance(): number {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  function onPointerMove(event: PointerEvent): void {
    const p = local(event);
    const size = { width, height };
    pointer = p;
    cursor = { x: fromPixelX(p.x, view, size), y: fromPixelY(p.y, view, size) };
    if (tracing && pointers.size === 0) traceX = cursor.x;
    const before = pointers.get(event.pointerId);
    if (!before) return;
    pointers.set(event.pointerId, p);
    if (pointers.size === 1) {
      const dx = ((before.x - p.x) / width) * (view.xMax - view.xMin);
      const dy = ((p.y - before.y) / height) * (view.yMax - view.yMin);
      view = pan(view, dx, dy);
    } else if (pointers.size === 2 && pinch > 0) {
      const now = distance();
      if (now > 0) {
        view = zoom(view, pinch / now, cursor.x, cursor.y);
        pinch = now;
      }
    }
  }

  function onPointerUp(event: PointerEvent): void {
    pointers.delete(event.pointerId);
    pinch = 0;
  }

  function onWheel(event: WheelEvent): void {
    event.preventDefault();
    const p = local(event);
    const size = { width, height };
    const factor = Math.exp(event.deltaY * 0.0015);
    view = zoom(view, factor, fromPixelX(p.x, view, size), fromPixelY(p.y, view, size));
  }

  const centre = () => ({ x: (view.xMin + view.xMax) / 2, y: (view.yMin + view.yMax) / 2 });
  function zoomBy(factor: number): void {
    const c = centre();
    view = zoom(view, factor, c.x, c.y);
  }

  function onCanvasKey(event: KeyboardEvent): void {
    if (tracing && traced && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      const step = (view.xMax - view.xMin) / (event.shiftKey ? 20 : 200);
      traceX += event.key === "ArrowLeft" ? -step : step;
      if (traceX < view.xMin || traceX > view.xMax)
        view = pan(view, event.key === "ArrowLeft" ? -step : step, 0);
      traceAnnouncement = tracePoint?.label ?? "";
      return;
    }
    if (tracing && (event.key === "ArrowUp" || event.key === "ArrowDown") && shown.length > 1) {
      event.preventDefault();
      traceIndex = (traceIndex + (event.key === "ArrowUp" ? 1 : shown.length - 1)) % shown.length;
      traceAnnouncement = tracePoint?.label ?? "";
      return;
    }
    if (event.key === "t" || event.key === "T") {
      event.preventDefault();
      startTrace();
      return;
    }
    const stepX = (view.xMax - view.xMin) / 10;
    const stepY = (view.yMax - view.yMin) / 10;
    const moves: Record<string, () => void> = {
      ArrowLeft: () => (view = pan(view, -stepX, 0)),
      ArrowRight: () => (view = pan(view, stepX, 0)),
      ArrowUp: () => (view = pan(view, 0, stepY)),
      ArrowDown: () => (view = pan(view, 0, -stepY)),
      "+": () => {
        zoomBy(0.8);
      },
      "=": () => {
        zoomBy(0.8);
      },
      "-": () => {
        zoomBy(1.25);
      },
      "0": () => (view = { ...DEFAULT_VIEW }),
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      move();
    }
  }

  function add(): void {
    if (entries.length >= MAX) return;
    const id = Math.max(0, ...entries.map((e) => e.id)) + 1;
    entries = [...entries, { id, text: "", visible: true }];
    queueMicrotask(() => document.getElementById(`fn-${String(id)}`)?.focus());
  }

  const stamp = () => new Date().toISOString().slice(0, 10);
  function exportPng(): void {
    canvas?.toBlob((blob) => {
      if (blob) download(`graph-${stamp()}.png`, blob, "image/png");
    }, "image/png");
  }
  function exportSvg(): void {
    if (scene) download(`graph-${stamp()}.svg`, sceneToSvg(scene), "image/svg+xml");
  }

  /** The labels drawn over the plot: the marked points inside the canvas, at most eight. */
  const tags = $derived.by(() => {
    const placed: ((typeof marked)[number] & { left: number; top: number })[] = [];
    // Intersections first, then zeros; a label too close to one already placed is left to the list.
    const order = [...marked].sort((a, b) =>
      a.kind === b.kind ? 0 : a.kind === "crossing" ? -1 : 1,
    );
    for (const p of order) {
      const left = toPixelX(p.marker.x, view, { width, height });
      const top = toPixelY(p.marker.y, view, { width, height });
      if (left < 0 || left > width || top < 0 || top > height) continue;
      if (placed.some((t) => Math.abs(t.left - left) < 150 && Math.abs(t.top - top) < 40)) continue;
      placed.push({ ...p, left, top });
      if (placed.length === 6) break;
    }
    return placed;
  });

  /** Left edge of a point's label: beside the point, kept inside the plot on narrow screens. */
  function tagLeft(x: number, text: string): number {
    // 0.75rem monospace is about 7.2px a character, plus padding and border.
    const w = text.length * 7.2 + 18;
    const left = x + w + 10 > width ? x - w - 10 : x + 10;
    return Math.max(4, Math.min(left, width - w - 4));
  }

  const description = $derived(
    shown.length === 0
      ? "Empty graph"
      : `Graph of ${shown.map((c) => `f${c.index + 1}(x) = ${c.entry.text}`).join(", ")} for x from ${label(view.xMin)} to ${label(view.xMax)}`,
  );
</script>

<section class="graph" class:pane aria-labelledby="graph-title">
  <div class="head">
    <svelte:element this={pane ? "h2" : "h1"} id="graph-title" class="title" tabindex="-1">
      {title}
    </svelte:element>
    <div class="exports">
      <button type="button" class="action" onclick={exportPng}>Export PNG</button>
      <button type="button" class="action" onclick={exportSvg}>Export SVG</button>
    </div>
  </div>

  <div class="layout">
    <div class="functions">
      <ol class="chips">
        {#each compiled as c (c.entry.id)}
          <li class="chip" class:invalid={c.error}>
            <span class="swatch" style:background={colorOf(c.index)} aria-hidden="true"></span>
            <label for="fn-{c.entry.id}">f{c.index + 1}(x) =</label>
            <input
              id="fn-{c.entry.id}"
              type="text"
              autocomplete="off"
              spellcheck="false"
              value={c.entry.text}
              aria-invalid={c.error ? "true" : undefined}
              aria-describedby={c.error ? `fn-error-${String(c.entry.id)}` : undefined}
              oninput={(e) => {
                const text = e.currentTarget.value;
                entries = entries.map((x) => (x.id === c.entry.id ? { ...x, text } : x));
              }}
            />
            <label class="check" title="Show f{c.index + 1}">
              <input
                type="checkbox"
                checked={c.entry.visible}
                aria-label="Show f{c.index + 1}"
                style:accent-color={colorOf(c.index)}
                onchange={(e) => {
                  const visible = e.currentTarget.checked;
                  entries = entries.map((x) => (x.id === c.entry.id ? { ...x, visible } : x));
                }}
              />
            </label>
            <button
              type="button"
              class="remove"
              aria-label="Remove f{c.index + 1}"
              onclick={() => {
                entries = entries.filter((x) => x.id !== c.entry.id);
              }}
            >
              ×
            </button>
            {#if c.error}
              <p class="error" id="fn-error-{c.entry.id}">{c.error}</p>
            {/if}
          </li>
        {/each}
      </ol>
      <button type="button" class="action add" onclick={add} disabled={entries.length >= MAX}>
        Add function
      </button>

      <details class="found" open={!pane}>
        <summary>
          <svelte:element this={pane ? "h3" : "h2"} class="sub">
            Zeros and intersections <span class="count">{points.length}</span>
          </svelte:element>
        </summary>
        {#if points.length === 0}
          <p class="soft">None in the visible window.</p>
        {:else}
          <ul class="points" data-testid="points">
            {#each points as p, i (i)}
              <li>
                <span class="dot" style:background={p.marker.color} aria-hidden="true"
                ></span>{p.text}
              </li>
            {/each}
          </ul>
        {/if}
      </details>
    </div>

    <div class="plot">
      <div class="canvas-box" bind:clientWidth={width} bind:clientHeight={boxHeight}>
        <canvas
          bind:this={canvas}
          style:height="{height}px"
          aria-label={description}
          tabindex="0"
          aria-describedby="graph-help"
          onpointerdown={onPointerDown}
          onpointermove={onPointerMove}
          onpointerup={onPointerUp}
          onpointercancel={onPointerUp}
          onpointerleave={() => {
            cursor = null;
            pointer = null;
          }}
          onwheel={onWheel}
          onkeydown={onCanvasKey}
        ></canvas>
        {#each tags as t, i (i)}
          <span
            class="tag {t.kind}"
            style:left="{tagLeft(t.left, t.tag)}px"
            style:top="{t.top}px"
            style:--tag={t.marker.color}
            aria-hidden="true"
          >
            {t.tag}
          </span>
        {/each}
        {#if cursor && pointer}
          <div
            class="readout"
            class:flip={pointer.x > width - 190}
            class:below={pointer.y < 80}
            style:left="{pointer.x}px"
            style:top="{pointer.y}px"
            aria-hidden="true"
          >
            <strong>Cursor</strong>
            <span>x = {short(cursor.x)}, y = {short(cursor.y)}</span>
          </div>
        {/if}
      </div>
      <p class="cursor" data-testid="cursor" aria-live="off">
        {#if cursor}
          x = {label(cursor.x)}, y = {label(cursor.y)}
          {#each shown as c (c.entry.id)}
            {@const y = (c.fn as Fn)(cursor.x)}
            <span style:color={colorOf(c.index)}>
              · f{c.index + 1} = {Number.isFinite(y) ? label(y) : "undefined"}
            </span>
          {/each}
        {:else}
          Move over the graph to read coordinates.
        {/if}
      </p>
      {#if tracePoint}
        <p class="trace" data-testid="trace">Trace · {tracePoint.label}</p>
      {/if}
      <p class="visually-hidden" role="status" aria-live="polite">{traceAnnouncement}</p>
      <div class="tools" role="toolbar" aria-label="Graph tools">
        <span class="zoom">
          <button
            type="button"
            class="action"
            aria-label="Zoom in"
            onclick={() => {
              zoomBy(0.8);
            }}
          >
            Zoom +
          </button>
          <button
            type="button"
            class="action"
            aria-label="Zoom out"
            onclick={() => {
              zoomBy(1.25);
            }}
          >
            −
          </button>
        </span>
        <button type="button" class="action" onclick={() => (view = { ...DEFAULT_VIEW })}>
          Reset view
        </button>
        <button
          type="button"
          class="action"
          aria-pressed={tracing}
          disabled={shown.length === 0}
          onclick={startTrace}
        >
          Trace
        </button>
        <button
          type="button"
          class="action"
          aria-pressed={layers.roots}
          onclick={() => (layers.roots = !layers.roots)}
        >
          Roots
        </button>
        <button
          type="button"
          class="action"
          aria-pressed={layers.crossings}
          onclick={() => (layers.crossings = !layers.crossings)}
        >
          Intersections
        </button>
        <button
          type="button"
          class="action"
          aria-pressed={layers.grid}
          onclick={() => (layers.grid = !layers.grid)}
        >
          Grid
        </button>
      </div>
      <p id="graph-help" class="soft help" class:visually-hidden={pane}>
        Drag or use the arrow keys to move, the wheel, pinch or <kbd>+</kbd> <kbd>−</kbd> to zoom,
        <kbd>0</kbd> to reset. <kbd>T</kbd> traces: <kbd>←</kbd> <kbd>→</kbd> step along the
        function (<kbd>Shift</kbd> for bigger steps), <kbd>↑</kbd> <kbd>↓</kbd> switch the function. Angles
        are in radians.
      </p>
    </div>
  </div>
</section>

<style>
  .graph {
    display: grid;
    gap: 1rem;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 1rem;
  }
  .title {
    margin: 0;
    font-size: 1.25rem;
  }
  .exports {
    display: flex;
    gap: 0.4rem;
  }
  .layout {
    display: grid;
    gap: 1rem;
    align-items: start;
  }
  @media (min-width: 60rem) {
    .layout {
      grid-template-columns: 22rem minmax(0, 1fr);
    }
    .pane .layout {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .functions {
    display: grid;
    gap: 0.75rem;
    align-content: start;
  }
  .chips {
    display: grid;
    gap: 0.5rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .chip {
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 0.4rem;
    padding: 0.3rem 0.35rem 0.3rem 0.65rem;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--surface);
  }
  .chip:focus-within {
    border-color: var(--accent);
  }
  .chip.invalid {
    border-color: var(--danger);
  }
  .swatch,
  .dot {
    display: inline-block;
    width: 0.7rem;
    height: 0.7rem;
    border-radius: 50%;
  }
  .dot {
    margin-right: 0.4rem;
  }
  label {
    font-family: var(--font-mono);
    font-size: 0.875rem;
    white-space: nowrap;
  }
  input[type="text"] {
    min-width: 0;
    padding: 0.3rem 0.4rem;
    border: 1px solid transparent;
    border-radius: 6px;
    background: transparent;
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.9375rem;
  }
  input[type="text"]:hover {
    border-color: var(--line);
  }
  .check input {
    width: 1.1rem;
    height: 1.1rem;
    accent-color: var(--accent);
  }
  .error {
    grid-column: 3 / -1;
    margin: 0;
    color: var(--danger);
    font-size: 0.8125rem;
  }
  .remove {
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--ink-soft);
    font-size: 1rem;
    cursor: pointer;
  }
  .remove:hover {
    background: var(--surface-strong);
    color: var(--ink);
  }
  .action {
    min-height: 2rem;
    padding: 0 0.7rem;
    border: 1px solid var(--line);
    border-radius: 7px;
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: 0.8125rem;
    cursor: pointer;
  }
  .action:hover:not(:disabled) {
    background: var(--surface-strong);
  }
  .action:disabled {
    color: var(--ink-soft);
    cursor: default;
  }
  .action[aria-pressed="true"] {
    border-color: color-mix(in srgb, var(--accent) 60%, transparent);
    background: var(--accent-soft);
  }
  .add {
    justify-self: start;
  }
  .found summary {
    list-style: none;
    cursor: pointer;
  }
  .found summary::-webkit-details-marker {
    display: none;
  }
  .found summary::before {
    content: "▸";
    display: inline-block;
    margin-right: 0.4rem;
    color: var(--ink-soft);
    transition: transform 150ms;
  }
  .found[open] summary::before {
    transform: rotate(90deg);
  }
  .sub {
    display: inline;
    margin: 0;
    font-size: 0.9375rem;
  }
  .count {
    margin-left: 0.25rem;
    padding: 0 0.4rem;
    border-radius: 999px;
    background: var(--surface-strong);
    color: var(--ink-soft);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-weight: 500;
  }
  .points {
    display: grid;
    gap: 0.25rem;
    margin: 0.6rem 0 0;
    padding: 0;
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    list-style: none;
  }
  .soft {
    margin: 0.5rem 0 0;
    color: var(--ink-soft);
    font-size: 0.875rem;
  }
  .plot {
    display: grid;
    gap: 0.5rem;
    min-width: 0;
  }
  .canvas-box {
    position: relative;
    min-width: 0;
  }
  canvas {
    display: block;
    width: 100%;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    cursor: crosshair;
    touch-action: none;
  }
  canvas:active {
    cursor: grabbing;
  }
  /* Labels on the plot: a chip beside each marked point, in the colour of its series. */
  .tag {
    position: absolute;
    transform: translateY(-130%);
    padding: 0.1rem 0.45rem;
    border: 1px solid color-mix(in srgb, var(--tag) 70%, transparent);
    border-radius: 6px;
    background: color-mix(in srgb, var(--panel) 88%, transparent);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    white-space: nowrap;
    pointer-events: none;
  }
  .tag.crossing {
    transform: translateY(30%);
  }
  .readout {
    position: absolute;
    display: grid;
    transform: translate(14px, calc(-100% - 14px));
    padding: 0.35rem 0.6rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: color-mix(in srgb, var(--panel) 94%, transparent);
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.25);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    white-space: nowrap;
    pointer-events: none;
  }
  .readout.flip {
    transform: translate(calc(-100% - 14px), calc(-100% - 14px));
  }
  .readout.below {
    transform: translate(14px, 14px);
  }
  .readout.flip.below {
    transform: translate(calc(-100% - 14px), 14px);
  }
  .cursor {
    min-height: 1.5rem;
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    color: var(--ink-soft);
  }
  .trace {
    margin: 0;
    color: var(--amber);
    font-family: var(--font-mono);
    font-size: 0.875rem;
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .zoom {
    display: inline-flex;
  }
  .zoom .action:first-child {
    border-radius: 7px 0 0 7px;
  }
  .zoom .action:last-child {
    margin-left: -1px;
    border-radius: 0 7px 7px 0;
  }
  .help {
    margin: 0;
  }

  /* As a workbench pane: a title bar, the function chips in a row, the plot filling the card, the tools as its
     footer. */
  .pane {
    display: flex;
    flex-direction: column;
    gap: 0;
    height: 100%;
  }
  .pane .head {
    padding: 0.7rem 1rem;
    border-bottom: 1px solid var(--line);
  }
  .pane .title {
    font-size: 1rem;
  }
  .pane .layout {
    flex: 1;
    gap: 0;
    align-content: start;
  }
  .pane .functions {
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--line);
  }
  .pane .chips {
    grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  }
  .pane .found {
    font-size: 0.875rem;
  }
  .pane .sub {
    font-size: 0.875rem;
  }
  .pane .layout {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }
  .pane .plot {
    flex: 1;
    grid-template-rows: minmax(18rem, 1fr) auto auto auto auto;
    padding: 0.75rem 1rem 0;
  }
  .pane .canvas-box {
    min-height: 18rem;
  }
  .pane canvas {
    position: absolute;
    inset: 0;
  }
  .pane .tools {
    margin: 0 -1rem;
    padding: 0.6rem 1rem;
    border-top: 1px solid var(--line);
  }
</style>
