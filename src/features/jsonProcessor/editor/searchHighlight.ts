import { EditorSelection, StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, type DecorationSet } from "@codemirror/view";
import type { SearchMatch } from "../../../core/search";
import { ACCENT, ACCENT_ALT } from "../../../theme";

export interface SearchHighlightPayload {
  matches: readonly SearchMatch[];
  /** Index into `matches` of the match to emphasise, or -1 for none. */
  activeIndex: number;
}

/**
 * Effect that replaces the highlighted ranges in an editor. Dispatched from
 * React whenever the query, the document or the active match changes.
 */
export const setSearchHighlights = StateEffect.define<SearchHighlightPayload>();

const matchMark = Decoration.mark({ class: "cm-jsonSearchMatch" });
const activeMatchMark = Decoration.mark({
  class: "cm-jsonSearchMatch cm-jsonSearchMatch-active",
});

/**
 * Turn match offsets into a decoration set, discarding anything that no longer
 * fits the document. Offsets are computed in React against the same text the
 * editor holds, but a race between a keystroke and a re-render could leave them
 * momentarily stale, and out-of-range decorations make CodeMirror throw.
 */
function buildDecorations(
  docLength: number,
  { matches, activeIndex }: SearchHighlightPayload,
): DecorationSet {
  const ranges = [];

  for (let i = 0; i < matches.length; i += 1) {
    const { from, to } = matches[i];
    if (from < 0 || to > docLength || from >= to) continue;
    ranges.push(
      (i === activeIndex ? activeMatchMark : matchMark).range(from, to),
    );
  }

  // `true` sorts the ranges; matches arrive in document order already, but the
  // filter above must not be allowed to invalidate that assumption.
  return Decoration.set(ranges, true);
}

const searchHighlightField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(highlights, transaction) {
    let next = highlights.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (effect.is(setSearchHighlights)) {
        next = buildDecorations(transaction.state.doc.length, effect.value);
      }
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const searchHighlightTheme = EditorView.baseTheme({
  ".cm-jsonSearchMatch": {
    backgroundColor: "rgba(94, 234, 212, 0.22)",
    borderRadius: "2px",
    outline: `1px solid ${ACCENT}55`,
  },
  ".cm-jsonSearchMatch-active": {
    backgroundColor: "rgba(129, 140, 248, 0.45)",
    outline: `1px solid ${ACCENT_ALT}`,
  },
});

/** Extension enabling externally-driven search highlighting. */
export function searchHighlight() {
  return [searchHighlightField, searchHighlightTheme];
}

/**
 * Push a new set of highlights into the editor.
 *
 * `reveal` additionally selects the active match and scrolls it into view, so
 * navigation works on documents taller than the viewport and the hit can be
 * copied straight out. It must only be set for deliberate search actions:
 * revealing on every document change would drag the caret away from the user
 * while they type in a pane whose search box happens to be open.
 */
export function applySearchHighlights(
  view: EditorView,
  payload: SearchHighlightPayload,
  { reveal = false }: { reveal?: boolean } = {},
): void {
  const { matches, activeIndex } = payload;
  const active = activeIndex >= 0 ? matches[activeIndex] : undefined;
  const docLength = view.state.doc.length;

  const selection =
    reveal && active && active.from >= 0 && active.to <= docLength
      ? EditorSelection.single(active.from, active.to)
      : undefined;

  view.dispatch({
    selection,
    effects: [
      setSearchHighlights.of(payload),
      ...(selection
        ? [EditorView.scrollIntoView(selection.main, { y: "center" })]
        : []),
    ],
    // Marks the change as a search navigation rather than a user edit, keeping
    // it out of the undo history.
    userEvent: "select.search",
  });
}
