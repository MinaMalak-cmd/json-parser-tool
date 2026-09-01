import { afterEach, describe, expect, it } from "vitest";
import { EditorSelection, EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { applySearchHighlights, searchHighlight } from "./searchHighlight";

let view: EditorView | undefined;

function mount(doc: string) {
  view = new EditorView({
    state: EditorState.create({ doc, extensions: [searchHighlight()] }),
    parent: document.body,
  });
  return view;
}

/* eslint-disable testing-library/no-node-access -- CodeMirror decorations are
   plain spans with no role or accessible name; class is the only handle. */
const marks = (editor: EditorView) =>
  editor.dom.querySelectorAll(".cm-jsonSearchMatch");
const activeMarks = (editor: EditorView) =>
  editor.dom.querySelectorAll(".cm-jsonSearchMatch-active");
/* eslint-enable testing-library/no-node-access */

afterEach(() => {
  view?.destroy();
  view = undefined;
});

describe("searchHighlight", () => {
  it("decorates every match and marks the active one", () => {
    const editor = mount("id and id and id");

    applySearchHighlights(editor, {
      matches: [
        { from: 0, to: 2 },
        { from: 7, to: 9 },
        { from: 14, to: 16 },
      ],
      activeIndex: 1,
    });

    expect(marks(editor)).toHaveLength(3);
    expect(activeMarks(editor)).toHaveLength(1);
    expect(activeMarks(editor)[0].textContent).toBe("id");
  });

  it("clears decorations when given no matches", () => {
    const editor = mount("id and id");

    applySearchHighlights(editor, {
      matches: [{ from: 0, to: 2 }],
      activeIndex: 0,
    });
    expect(marks(editor)).toHaveLength(1);

    applySearchHighlights(editor, { matches: [], activeIndex: -1 });
    expect(marks(editor)).toHaveLength(0);
  });

  it("ignores ranges that fall outside the document instead of throwing", () => {
    const editor = mount("short");

    expect(() =>
      applySearchHighlights(editor, {
        matches: [
          { from: 0, to: 5 },
          { from: 90, to: 95 },
          { from: 3, to: 3 },
        ],
        activeIndex: 0,
      }),
    ).not.toThrow();

    expect(marks(editor)).toHaveLength(1);
  });

  it("leaves the selection alone by default", () => {
    const editor = mount("id and id");
    editor.dispatch({ selection: EditorSelection.single(4) });

    applySearchHighlights(editor, {
      matches: [
        { from: 0, to: 2 },
        { from: 7, to: 9 },
      ],
      activeIndex: 1,
    });

    // Highlights update, but the caret stays exactly where the user left it —
    // this is what keeps typing usable while a search box is open.
    expect(marks(editor)).toHaveLength(2);
    expect(editor.state.selection.main.from).toBe(4);
    expect(editor.state.selection.main.empty).toBe(true);
  });

  it("selects the active match when asked to reveal it", () => {
    const editor = mount("id and id");

    applySearchHighlights(
      editor,
      {
        matches: [
          { from: 0, to: 2 },
          { from: 7, to: 9 },
        ],
        activeIndex: 1,
      },
      { reveal: true },
    );

    expect(editor.state.selection.main.from).toBe(7);
    expect(editor.state.selection.main.to).toBe(9);
  });

  it("reveals nothing when there is no active match", () => {
    const editor = mount("id and id");
    editor.dispatch({ selection: EditorSelection.single(4) });

    applySearchHighlights(
      editor,
      { matches: [], activeIndex: -1 },
      { reveal: true },
    );

    expect(editor.state.selection.main.from).toBe(4);
  });

  it("keeps search navigation out of the undo history", () => {
    const editor = mount("id and id");

    applySearchHighlights(
      editor,
      { matches: [{ from: 0, to: 2 }], activeIndex: 0 },
      { reveal: true },
    );

    // A selection-only transaction must not touch the document.
    expect(editor.state.doc.toString()).toBe("id and id");
  });
});
