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
  const stored = readStored<{ entries?: Entry[]; view?: Viewport }>(KEY, {});
  let entries: Entry[] = $state(
    Array.isArray(stored.entries) && stored.entries.length
      ? stored.entries.slice(0, MAX)
      : [
          { id: 1, text: "sin(x)", visible: true },
          { id: 2, text: "x^2/4 - 1", visible: true },
        ],
  );
  let view: Viewport = $state(stored.view ?? { ...DEFAULT_VIEW });
  $effect(() => {
    writeStored(KEY, { entries: $state.snapshot(entries), view: $state.snapshot(view) });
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
    const found: { text: string; marker: Marker }[] = [];
    const span = view.xMax - view.xMin;
    for (const c of shown) {
      const fn = c.fn as Fn;
      for (const x of findZeros(fn, view.xMin, view.xMax, 800)) {
        found.push({
          text: `f${c.index + 1} zero at x = ${label(x)}`,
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
            marker: { x, y, color: theme.dark ? "#e6edf7" : "#0b1324" },
          });
        }
      }
    }
    return found.slice(0, 60);
  });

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
  const height = $derived(Math.round(Math.min(520, Math.max(260, width * (pane ? 0.72 : 0.62)))));
  let canvas: HTMLCanvasElement | undefined = $state();
  let cursor: { x: number; y: number } | null = $state(null);

  const colors = $derived(
    theme.dark
      ? { background: "#060b16", grid: "#16213a", axis: "#7f8da6", text: "#9aa8bd" }
      : { background: "#fbfcfe", grid: "#e1e7f0", axis: "#46546b", text: "#46546b" },
  );
  const scene = $derived(
    width > 0
      ? buildScene(
          view,
          { width, height },
          shown.map((c) => ({ color: colorOf(c.index), fn: c.fn as Fn })),
          [
            ...points.map((p) => p.marker),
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

  const description = $derived(
    shown.length === 0
      ? "Empty graph"
      : `Graph of ${shown.map((c) => `f${c.index + 1}(x) = ${c.entry.text}`).join(", ")} for x from ${label(view.xMin)} to ${label(view.xMax)}`,
  );
</script>

<section class="graph" class:pane aria-labelledby="graph-title">
  <svelte:element this={pane ? "h2" : "h1"} id="graph-title" class="title" tabindex="-1">
    {title}
  </svelte:element>

  <div class="layout">
    <div class="functions">
      <ol>
        {#each compiled as c (c.entry.id)}
          <li>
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
                onchange={(e) => {
                  const visible = e.currentTarget.checked;
                  entries = entries.map((x) => (x.id === c.entry.id ? { ...x, visible } : x));
                }}
              />
            </label>
            <button
              type="button"
              class="small"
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
      <button type="button" class="action" onclick={add} disabled={entries.length >= MAX}>
        Add function
      </button>

      <svelte:element this={pane ? "h3" : "h2"} class="sub">Zeros and intersections</svelte:element>
      {#if points.length === 0}
        <p class="soft">None in the visible window.</p>
      {:else}
        <ul class="points" data-testid="points">
          {#each points as p, i (i)}
            <li>
              <span class="dot" style:background={p.marker.color} aria-hidden="true"></span>{p.text}
            </li>
          {/each}
        </ul>
      {/if}
    </div>

    <div class="plot">
      <div class="canvas-box" bind:clientWidth={width}>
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
          onpointerleave={() => (cursor = null)}
          onwheel={onWheel}
          onkeydown={onCanvasKey}
        ></canvas>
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
      <div class="tools">
        <button
          type="button"
          class="action"
          onclick={() => {
            zoomBy(0.8);
          }}
        >
          Zoom in
        </button>
        <button
          type="button"
          class="action"
          onclick={() => {
            zoomBy(1.25);
          }}
        >
          Zoom out
        </button>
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
        <span class="spacer"></span>
        <button type="button" class="action" onclick={exportPng}>Export PNG</button>
        <button type="button" class="action" onclick={exportSvg}>Export SVG</button>
      </div>
      <p id="graph-help" class="soft help">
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
  .title {
    margin: 0;
    font-size: 1.25rem;
  }
  .pane .title {
    font-size: 1rem;
  }
  .sub {
    margin: 1.25rem 0 0.5rem;
    font-size: 1rem;
  }
  .pane .sub {
    margin-top: 0.75rem;
    font-size: 0.875rem;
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
  /* As a pane: the functions, then the plot, then the zeros and intersections. */
  .pane .functions {
    display: contents;
  }
  .pane .plot {
    order: 1;
  }
  .pane .functions > .action {
    justify-self: start;
  }
  .pane .sub,
  .pane .points,
  .pane .functions > .soft {
    order: 2;
    margin: 0;
  }
  .functions ol {
    display: grid;
    gap: 0.5rem;
    margin: 0 0 0.75rem;
    padding: 0;
    list-style: none;
  }
  .functions li {
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 0.4rem;
  }
  .swatch,
  .dot {
    display: inline-block;
    width: 0.75rem;
    height: 0.75rem;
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
    padding: 0.4rem 0.5rem;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--paper);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.9375rem;
  }
  input[aria-invalid="true"] {
    border-color: var(--danger);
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
  .small,
  .action {
    min-height: 2rem;
    padding: 0 0.7rem;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: 0.875rem;
    cursor: pointer;
  }
  .action:disabled {
    color: var(--ink-soft);
    cursor: default;
  }
  .points {
    display: grid;
    gap: 0.25rem;
    margin: 0;
    padding: 0;
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    list-style: none;
  }
  .soft {
    color: var(--ink-soft);
    font-size: 0.875rem;
  }
  .plot {
    display: grid;
    gap: 0.5rem;
    min-width: 0;
  }
  .canvas-box {
    min-width: 0;
  }
  canvas {
    display: block;
    width: 100%;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    cursor: grab;
    touch-action: none;
  }
  canvas:active {
    cursor: grabbing;
  }
  .cursor {
    min-height: 1.5rem;
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.875rem;
  }
  .trace {
    margin: 0;
    color: var(--amber);
    font-family: var(--font-mono);
    font-size: 0.875rem;
  }
  .action[aria-pressed="true"] {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .spacer {
    flex: 1;
  }
  .help {
    margin: 0;
  }
</style>
