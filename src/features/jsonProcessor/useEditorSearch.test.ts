import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useEditorSearch } from "./useEditorSearch";

const TEXT = '{"id":1,"idx":2,"nested":{"id":3}}';

describe("useEditorSearch", () => {
  it("starts closed with no query and no matches", () => {
    const { result } = renderHook(() => useEditorSearch(TEXT));
    expect(result.current.open).toBe(false);
    expect(result.current.query).toBe("");
    expect(result.current.matches).toEqual([]);
    expect(result.current.activeIndex).toBe(-1);
  });

  it("produces no matches while closed, even with a query set", () => {
    const { result } = renderHook(() => useEditorSearch(TEXT));

    act(() => result.current.openSearch());
    act(() => result.current.setQuery("id"));
    expect(result.current.matchCount).toBe(3);

    // Closing hides the highlights but keeps the query for the next open.
    act(() => result.current.closeSearch());
    expect(result.current.matchCount).toBe(0);
    expect(result.current.activeIndex).toBe(-1);
    expect(result.current.query).toBe("id");

    act(() => result.current.openSearch());
    expect(result.current.matchCount).toBe(3);
  });

  it("focuses the first match for a new query", () => {
    const { result } = renderHook(() => useEditorSearch(TEXT));

    act(() => result.current.openSearch());
    act(() => result.current.setQuery("id"));
    expect(result.current.activeIndex).toBe(0);
  });

  it("steps forward and wraps past the last match", () => {
    const { result } = renderHook(() => useEditorSearch(TEXT));

    act(() => result.current.openSearch());
    act(() => result.current.setQuery("id"));

    act(() => result.current.goToNextMatch());
    expect(result.current.activeIndex).toBe(1);
    act(() => result.current.goToNextMatch());
    expect(result.current.activeIndex).toBe(2);
    act(() => result.current.goToNextMatch());
    expect(result.current.activeIndex).toBe(0);
  });

  it("steps backward and wraps past the first match", () => {
    const { result } = renderHook(() => useEditorSearch(TEXT));

    act(() => result.current.openSearch());
    act(() => result.current.setQuery("id"));

    act(() => result.current.goToPreviousMatch());
    expect(result.current.activeIndex).toBe(2);
    act(() => result.current.goToPreviousMatch());
    expect(result.current.activeIndex).toBe(1);
  });

  it("toggles case sensitivity and restarts from the first match", () => {
    const { result } = renderHook(() => useEditorSearch("Id id ID"));

    act(() => result.current.openSearch());
    act(() => result.current.setQuery("id"));
    expect(result.current.matchCount).toBe(3);

    act(() => result.current.goToNextMatch());
    expect(result.current.activeIndex).toBe(1);

    act(() => result.current.toggleCaseSensitive());
    expect(result.current.caseSensitive).toBe(true);
    expect(result.current.matchCount).toBe(1);
    expect(result.current.activeIndex).toBe(0);
  });

  it("keeps the active index in range when the text shrinks under it", () => {
    const { result, rerender } = renderHook(
      ({ text }) => useEditorSearch(text),
      { initialProps: { text: "id id id" } },
    );

    act(() => result.current.openSearch());
    act(() => result.current.setQuery("id"));
    act(() => result.current.goToNextMatch());
    act(() => result.current.goToNextMatch());
    expect(result.current.activeIndex).toBe(2);

    // The document is edited down to a single match: the third hit is gone, so
    // the active index must fall back into range rather than dangle.
    rerender({ text: "id" });
    expect(result.current.matchCount).toBe(1);
    expect(result.current.activeIndex).toBe(0);
  });

  it("reports -1 and no matches for a query that matches nothing", () => {
    const { result } = renderHook(() => useEditorSearch(TEXT));

    act(() => result.current.openSearch());
    act(() => result.current.setQuery("missing"));
    expect(result.current.matchCount).toBe(0);
    expect(result.current.activeIndex).toBe(-1);
  });

  it("offsets align with CodeMirror positions for CRLF documents", () => {
    const { result } = renderHook(() => useEditorSearch('{\r\n  "id": 1\r\n}'));

    act(() => result.current.openSearch());
    act(() => result.current.setQuery("id"));

    // In the normalized (single-\n) document "id" starts at offset 5; the raw
    // CRLF string would report 6.
    expect(result.current.matches).toEqual([{ from: 5, to: 7 }]);
  });

  it("bumps the reveal token only for deliberate search actions", () => {
    const { result, rerender } = renderHook(
      ({ text }) => useEditorSearch(text),
      { initialProps: { text: "id id id" } },
    );

    const tokenAfter = (action: () => void) => {
      const before = result.current.revealToken;
      act(action);
      return result.current.revealToken - before;
    };

    expect(tokenAfter(() => result.current.openSearch())).toBe(1);
    expect(tokenAfter(() => result.current.setQuery("id"))).toBe(1);
    expect(tokenAfter(() => result.current.goToNextMatch())).toBe(1);
    expect(tokenAfter(() => result.current.goToPreviousMatch())).toBe(1);
    expect(tokenAfter(() => result.current.toggleCaseSensitive())).toBe(1);

    // Editing the document must NOT bump it: revealing on every keystroke would
    // drag the caret to a match while the user is typing.
    const before = result.current.revealToken;
    rerender({ text: "id id id id" });
    expect(result.current.revealToken).toBe(before);
    expect(result.current.matchCount).toBe(4);
  });

  it("bumps the focus token on every open request, including repeats", () => {
    const { result } = renderHook(() => useEditorSearch("id id"));

    const first = result.current.focusToken;
    act(() => result.current.openSearch());
    expect(result.current.focusToken).toBe(first + 1);

    // Already open: the box must still be re-focused rather than ignored.
    act(() => result.current.openSearch());
    expect(result.current.focusToken).toBe(first + 2);
    expect(result.current.open).toBe(true);

    // Typing a query is not a focus request; the field already has focus.
    act(() => result.current.setQuery("id"));
    expect(result.current.focusToken).toBe(first + 2);
  });
});
