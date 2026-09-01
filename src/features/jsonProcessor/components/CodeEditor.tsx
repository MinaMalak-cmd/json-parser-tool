import { useEffect, useMemo, useRef, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { json } from "@codemirror/lang-json";
import { oneDark } from "@codemirror/theme-one-dark";
import { Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { Box } from "@mui/material";
import type { SearchMatch } from "../../../core/search";
import {
  applySearchHighlights,
  searchHighlight,
} from "../editor/searchHighlight";

export interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  placeholder?: string;
  /** Accessible label, forwarded to the underlying editable element. */
  ariaLabel: string;
  /** Ranges to highlight as search hits, in document order. */
  searchMatches?: readonly SearchMatch[];
  /** Index into `searchMatches` of the hit to emphasise, or -1 for none. */
  activeMatchIndex?: number;
  /**
   * Bumped by the owner on every deliberate search action. A change reveals the
   * active match (selects it and scrolls to it); highlights alone are re-applied
   * on every change without touching the selection.
   */
  searchRevealToken?: number;
  /** Called when the user presses the find shortcut inside the editor. */
  onRequestSearch?: () => void;
}

const NO_MATCHES: readonly SearchMatch[] = [];

/**
 * Thin wrapper around CodeMirror 6 configured for JSON: syntax highlighting,
 * line numbers, code folding and a dark theme. When `readOnly` is set the
 * surface still allows selection/copy but blocks edits — used for the output
 * pane.
 *
 * Search highlighting is driven from the outside: the parent computes match
 * offsets and this component projects them into the editor as decorations,
 * revealing the active one.
 */
export default function CodeEditor({
  value,
  onChange,
  readOnly = false,
  placeholder,
  ariaLabel,
  searchMatches = NO_MATCHES,
  activeMatchIndex = -1,
  searchRevealToken = 0,
  onRequestSearch,
}: CodeEditorProps) {
  const [view, setView] = useState<EditorView | null>(null);
  const revealedTokenRef = useRef<number | null>(null);

  // Read the handler through a ref so the extension list stays stable and the
  // editor is never torn down just because the callback identity changed.
  const requestSearchRef = useRef(onRequestSearch);
  requestSearchRef.current = onRequestSearch;

  const extensions = useMemo(
    () => [
      json(),
      EditorView.lineWrapping,
      searchHighlight(),
      // A non-editable editor's content is not focusable on its own, which
      // would leave the output pane unable to receive the find shortcut (and
      // unreachable by keyboard). An explicit tabindex restores both.
      ...(readOnly ? [EditorView.contentAttributes.of({ tabindex: "0" })] : []),
      // Prec.high keeps the find shortcut ahead of the keymaps basicSetup
      // installs, which are registered before any extension passed in here.
      Prec.high(
        keymap.of([
          {
            key: "Mod-f",
            preventDefault: true,
            run: () => {
              if (!requestSearchRef.current) return false;
              requestSearchRef.current();
              return true;
            },
          },
        ]),
      ),
    ],
    [readOnly],
  );

  // Child effects run before this one, so the document is already up to date
  // when the offsets computed against the same text are applied.
  useEffect(() => {
    if (!view) return;
    const reveal = revealedTokenRef.current !== searchRevealToken;
    revealedTokenRef.current = searchRevealToken;
    applySearchHighlights(
      view,
      { matches: searchMatches, activeIndex: activeMatchIndex },
      { reveal },
    );
  }, [view, searchMatches, activeMatchIndex, searchRevealToken]);

  return (
    <Box
      sx={{
        height: "100%",
        overflow: "auto",
        "& .cm-editor": { height: "100%", fontSize: 13.5 },
        "& .cm-editor.cm-focused": { outline: "none" },
        "& .cm-scroller": { fontFamily: "inherit" },
      }}
      data-testid={readOnly ? "output-editor" : "input-editor"}
    >
      <CodeMirror
        value={value}
        onChange={onChange}
        readOnly={readOnly}
        editable={!readOnly}
        placeholder={placeholder}
        theme={oneDark}
        extensions={extensions}
        onCreateEditor={(editorView) => setView(editorView)}
        basicSetup={{
          lineNumbers: true,
          foldGutter: true,
          highlightActiveLine: !readOnly,
          autocompletion: false,
          // The pane's own search box replaces CodeMirror's built-in find
          // panel; leaving its keymap on would open a second, competing UI.
          searchKeymap: false,
        }}
        aria-label={ariaLabel}
      />
    </Box>
  );
}
