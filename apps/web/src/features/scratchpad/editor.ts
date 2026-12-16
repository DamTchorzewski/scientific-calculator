// The scratchpad's editor: CodeMirror 6 with line numbers, undo history, light syntax colouring and the result of
// each line drawn at its end. Only @codemirror/state, view and commands: no language package (ADR 0010).

import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { EditorState, RangeSetBuilder, StateEffect, StateField } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  keymap,
  lineNumbers,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";

/** What the results column shows for one line. */
export interface LineView {
  text: string;
  error: boolean;
  /** `input`: a variable set to a plain value; `computed`: a variable worked out from others. */
  tone?: "input" | "computed" | undefined;
}

const setResults = StateEffect.define<(LineView | null)[]>();

class ResultWidget extends WidgetType {
  constructor(readonly view: LineView) {
    super();
  }
  override eq(other: ResultWidget): boolean {
    return (
      other.view.text === this.view.text &&
      other.view.error === this.view.error &&
      other.view.tone === this.view.tone
    );
  }
  override toDOM(): HTMLElement {
    const span = document.createElement("span");
    span.className = this.view.error
      ? "cm-result cm-result-error"
      : this.view.tone
        ? `cm-result cm-result-${this.view.tone}`
        : "cm-result";
    // The results are read out by the page's own list and status line, not from inside the editor.
    span.setAttribute("aria-hidden", "true");
    span.textContent = this.view.text;
    if (this.view.error) span.title = this.view.text;
    return span;
  }
  override ignoreEvent(): boolean {
    return true;
  }
}

const results = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, transaction) {
    let next = value.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (!effect.is(setResults)) continue;
      const builder = new RangeSetBuilder<Decoration>();
      const doc = transaction.state.doc;
      effect.value.forEach((view, index) => {
        if (!view || index >= doc.lines) return;
        const line = doc.line(index + 1);
        // Placed at the start of the line: a right float set before the text stays on the
        // line's first row, so a long line wraps around the chip instead of pushing it down.
        builder.add(
          line.from,
          line.from,
          Decoration.widget({ widget: new ResultWidget(view), side: -1 }),
        );
      });
      next = builder.finish();
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const TOKEN =
  /(\/\/.*$|#.*$)|(\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?%?)|\b(in|to|as|of|off|on|solve|diff|total|ans)\b|\b([A-Z]{3})\b/g;
const marks = {
  comment: Decoration.mark({ class: "cm-t-comment" }),
  number: Decoration.mark({ class: "cm-t-number" }),
  keyword: Decoration.mark({ class: "cm-t-keyword" }),
  unit: Decoration.mark({ class: "cm-t-unit" }),
};

/** Colours comments, numbers, the scratchpad's words and currency codes in the visible lines. */
function highlight(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  for (const { from, to } of view.visibleRanges) {
    for (let pos = from; pos <= to;) {
      const line = view.state.doc.lineAt(pos);
      for (const match of line.text.matchAll(TOKEN)) {
        const start = line.from + match.index;
        const end = start + match[0].length;
        const mark = match[1]
          ? marks.comment
          : match[2]
            ? marks.number
            : match[3]
              ? marks.keyword
              : marks.unit;
        builder.add(start, end, mark);
      }
      pos = line.to + 1;
    }
  }
  return builder.finish();
}

const highlighter = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = highlight(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) this.decorations = highlight(update.view);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

const theme = EditorView.theme({
  "&": {
    height: "100%",
    color: "var(--ink)",
    backgroundColor: "var(--panel)",
    fontSize: "0.9375rem",
  },
  "&.cm-focused": { outline: "2px solid var(--focus)", outlineOffset: "2px" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.9" },
  ".cm-content": { padding: "0.5rem 0", caretColor: "var(--accent)" },
  ".cm-cursor": { borderLeftColor: "var(--accent)", borderLeftWidth: "2px" },
  ".cm-gutters": {
    backgroundColor: "var(--panel)",
    color: "var(--ink-soft)",
    borderRight: "1px solid var(--line)",
  },
  ".cm-activeLine": { backgroundColor: "color-mix(in srgb, var(--accent) 7%, transparent)" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": {
    backgroundColor: "color-mix(in srgb, var(--accent) 28%, transparent) !important",
  },
  ".cm-line": { padding: "0 0.75rem 0 0.5rem" },
  ".cm-result": {
    float: "right",
    marginLeft: "1rem",
    padding: "0 0.5rem",
    border: "1px solid var(--line)",
    borderRadius: "6px",
    backgroundColor: "var(--surface)",
    color: "var(--ink)",
    fontVariantNumeric: "tabular-nums",
    lineHeight: "1.6",
    maxWidth: "60%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  ".cm-result-input": {
    color: "var(--amber)",
    borderColor: "color-mix(in srgb, var(--amber) 55%, transparent)",
    backgroundColor: "var(--amber-soft)",
  },
  ".cm-result-computed": {
    color: "color-mix(in srgb, var(--accent) 70%, var(--ink))",
    borderColor: "color-mix(in srgb, var(--accent) 55%, transparent)",
    backgroundColor: "var(--accent-soft)",
  },
  ".cm-result-error": { color: "var(--danger)", borderColor: "var(--danger)" },
  ".cm-t-comment": { color: "var(--ink-soft)", fontStyle: "italic" },
  ".cm-t-number": { color: "var(--amber)" },
  ".cm-t-keyword": { color: "var(--accent)" },
  ".cm-t-unit": { color: "var(--accent)" },
});

export interface ScratchpadEditor {
  view: EditorView;
  /** Draws the results column; one entry per line, null for none. */
  showResults: (lines: (LineView | null)[]) => void;
  /** Replaces the whole text as one undoable change. */
  replace: (text: string) => void;
}

export function createEditor(
  parent: HTMLElement,
  text: string,
  onChange: (text: string, cursorLine: number) => void,
  label: string,
): ScratchpadEditor {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: text,
      extensions: [
        lineNumbers(),
        history(),
        // Tab is not captured, so keyboard users can leave the editor (WCAG 2.1.2).
        keymap.of([...defaultKeymap, ...historyKeymap]),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({
          "aria-label": label,
          "aria-multiline": "true",
          "aria-describedby": "scratchpad-help",
          spellcheck: "false",
          autocapitalize: "off",
          autocorrect: "off",
        }),
        results,
        highlighter,
        theme,
        EditorView.updateListener.of((update) => {
          if (update.docChanged || update.selectionSet) {
            const line = update.state.doc.lineAt(update.state.selection.main.head).number;
            onChange(update.state.doc.toString(), line);
          }
        }),
      ],
    }),
  });
  return {
    view,
    showResults: (lines) => {
      view.dispatch({ effects: setResults.of(lines) });
    },
    replace: (next) => {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: next } });
      view.focus();
    },
  };
}
