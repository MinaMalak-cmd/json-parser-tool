import { useCallback, useMemo, useState } from "react";
import {
  findMatches,
  normalizeLineEndings,
  type SearchMatch,
} from "../../core/search";

export interface EditorSearchState {
  /** Whether the search box is revealed. Highlighting is off while closed. */
  open: boolean;
  query: string;
  caseSensitive: boolean;
  /** Matches in document order; empty while closed or with an empty query. */
  matches: readonly SearchMatch[];
  /** True when the document had more matches than the cap allows. */
  truncated: boolean;
  /** Index of the focused match, or -1 when there is nothing to focus. */
  activeIndex: number;
  matchCount: number;
  /**
   * Increments on every deliberate search action (opening the box, editing the
   * query, toggling case, stepping between matches). Consumers reveal the
   * active match only when this changes, so an edit to the document never drags
   * the caret away from what the user is typing.
   */
  revealToken: number;
  /**
   * Increments every time the search box should take focus — on opening, and
   * again on a repeat find request while it is already open.
   */
  focusToken: number;
}

export interface EditorSearchApi extends EditorSearchState {
  openSearch: () => void;
  closeSearch: () => void;
  setQuery: (query: string) => void;
  toggleCaseSensitive: () => void;
  goToNextMatch: () => void;
  goToPreviousMatch: () => void;
}

/**
 * Headless search controller for a single editor pane.
 *
 * Matches are derived from the current text on every render rather than stored,
 * so edits upstream (typing, loading a sample, switching modes) can never leave
 * stale highlights behind. The active match is likewise derived from a
 * monotonic cursor, which makes wrap-around free and guarantees the index stays
 * in range even when the match list shrinks under it.
 */
export function useEditorSearch(text: string): EditorSearchApi {
  const [open, setOpen] = useState(false);
  const [query, setQueryState] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [revealToken, setRevealToken] = useState(0);
  const [focusToken, setFocusToken] = useState(0);

  const requestReveal = useCallback(
    () => setRevealToken((token) => token + 1),
    [],
  );

  const { matches, truncated } = useMemo(() => {
    if (!open || query === "") {
      return { matches: [] as SearchMatch[], truncated: false };
    }
    return findMatches(normalizeLineEndings(text), query, { caseSensitive });
  }, [open, query, text, caseSensitive]);

  const matchCount = matches.length;
  const activeIndex =
    matchCount === 0 ? -1 : ((cursor % matchCount) + matchCount) % matchCount;

  // Safe to call when already open: it re-focuses the box rather than doing
  // nothing, which is what a second press of the find shortcut should do.
  const openSearch = useCallback(() => {
    setOpen(true);
    setFocusToken((token) => token + 1);
    requestReveal();
  }, [requestReveal]);

  const closeSearch = useCallback(() => setOpen(false), []);

  const setQuery = useCallback(
    (next: string) => {
      setQueryState(next);
      // A new query starts from the first hit rather than wherever the previous
      // one left off.
      setCursor(0);
      requestReveal();
    },
    [requestReveal],
  );

  const toggleCaseSensitive = useCallback(() => {
    setCaseSensitive((previous) => !previous);
    setCursor(0);
    requestReveal();
  }, [requestReveal]);

  const goToNextMatch = useCallback(() => {
    setCursor((c) => c + 1);
    requestReveal();
  }, [requestReveal]);

  const goToPreviousMatch = useCallback(() => {
    setCursor((c) => c - 1);
    requestReveal();
  }, [requestReveal]);

  return {
    open,
    query,
    caseSensitive,
    matches,
    truncated,
    activeIndex,
    matchCount,
    revealToken,
    focusToken,
    openSearch,
    closeSearch,
    setQuery,
    toggleCaseSensitive,
    goToNextMatch,
    goToPreviousMatch,
  };
}
