import { type KeyboardEvent, type ReactNode } from "react";
import {
  Box,
  Collapse,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import UnfoldLessRoundedIcon from "@mui/icons-material/UnfoldLessRounded";
import UnfoldMoreRoundedIcon from "@mui/icons-material/UnfoldMoreRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CodeEditor from "./CodeEditor";
import CopyButton from "./CopyButton";
import SearchBox from "./SearchBox";
import { useEditorSearch } from "../useEditorSearch";

export interface EditorPaneProps {
  title: string;
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  placeholder?: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  /** Optional extra controls rendered in the header (e.g. upload button). */
  headerActions?: ReactNode;
  /** Optional status/error strip rendered under the editor. */
  footer?: ReactNode;
  /**
   * Short name used in the search box's labels and placeholder. Defaults to the
   * lower-cased title, which is right for "Input" but not for a decorated title
   * such as "Output · Parsed".
   */
  searchTarget?: string;
}

/**
 * A self-contained editor card: header with title, custom actions, search,
 * copy and collapse controls, plus a collapsible code editor body and optional
 * footer. Used for both the editable input and the read-only output.
 *
 * Each pane owns its own search state, so the two panes can be searched for
 * different terms at the same time.
 */
export default function EditorPane({
  title,
  value,
  onChange,
  readOnly = false,
  placeholder,
  collapsed,
  onToggleCollapse,
  headerActions,
  footer,
  searchTarget,
}: EditorPaneProps) {
  const search = useEditorSearch(value);
  const target = searchTarget ?? title.toLowerCase();

  /**
   * Reveal this pane's search box and put focus in it. Safe to call when the
   * box is already open, where it simply re-focuses the query field.
   */
  const handleRequestSearch = () => {
    // Searching a collapsed pane would highlight matches nobody can see.
    if (collapsed) onToggleCollapse();
    search.openSearch();
  };

  const handleToggleSearch = () => {
    if (search.open) {
      search.closeSearch();
      return;
    }
    handleRequestSearch();
  };

  /**
   * Cmd/Ctrl+F anywhere inside this pane targets *this* pane's search box, so
   * the shortcut always acts on the editor the user is working in. The editor
   * itself handles the key through its own keymap; this catches the rest of the
   * card — header buttons, the footer, the search field on a repeat press.
   */
  const handlePaneKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) return;
    if (event.key !== "f" || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    handleRequestSearch();
  };

  return (
    <Paper
      variant="outlined"
      onKeyDown={handlePaneKeyDown}
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: 0,
        overflow: "hidden",
        borderColor: "divider",
        backgroundColor: "background.paper",
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{
          px: 1.5,
          py: 1,
          borderBottom: "1px solid",
          borderColor: "divider",
          backgroundColor: "rgba(148, 163, 184, 0.04)",
        }}
      >
        <Typography
          variant="subtitle2"
          sx={{ fontWeight: 700, letterSpacing: "0.02em", flexShrink: 0 }}
        >
          {title}
        </Typography>
        <Box sx={{ flexGrow: 1 }} />
        {headerActions}
        <Tooltip title={search.open ? "Hide search bar" : `Find in ${target}`}>
          <span>
            <IconButton
              size="small"
              onClick={handleToggleSearch}
              // Stays clickable while the bar is open so it can always be
              // used to dismiss it, even if the pane has since been emptied.
              disabled={!value && !search.open}
              aria-label={`Find in ${target}`}
              aria-pressed={search.open}
              color={search.open ? "primary" : "default"}
            >
              <SearchRoundedIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <CopyButton value={value} label={`Copy ${title.toLowerCase()}`} />
        <Tooltip title={collapsed ? "Expand" : "Collapse"}>
          <IconButton
            size="small"
            onClick={onToggleCollapse}
            aria-label={`${collapsed ? "Expand" : "Collapse"} ${title.toLowerCase()}`}
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <UnfoldMoreRoundedIcon fontSize="small" />
            ) : (
              <UnfoldLessRoundedIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>
      </Stack>

      {search.open && (
        <SearchBox
          target={target}
          query={search.query}
          onQueryChange={search.setQuery}
          caseSensitive={search.caseSensitive}
          onToggleCaseSensitive={search.toggleCaseSensitive}
          matchCount={search.matchCount}
          activeIndex={search.activeIndex}
          truncated={search.truncated}
          onNext={search.goToNextMatch}
          onPrevious={search.goToPreviousMatch}
          onClose={search.closeSearch}
          focusToken={search.focusToken}
        />
      )}

      <Collapse
        in={!collapsed}
        timeout="auto"
        sx={{
          flexGrow: collapsed ? 0 : 1,
          minHeight: 0,
          "& .MuiCollapse-wrapper": { height: "100%" },
          "& .MuiCollapse-wrapperInner": { height: "100%" },
        }}
      >
        <Box sx={{ height: "100%", minHeight: 0 }}>
          <CodeEditor
            value={value}
            onChange={onChange}
            readOnly={readOnly}
            placeholder={placeholder}
            ariaLabel={title}
            searchMatches={search.matches}
            activeMatchIndex={search.activeIndex}
            searchRevealToken={search.revealToken}
            onRequestSearch={handleRequestSearch}
          />
        </Box>
      </Collapse>

      {footer}
    </Paper>
  );
}
