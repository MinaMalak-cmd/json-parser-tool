import { useEffect, useRef, type KeyboardEvent } from "react";
import {
  Box,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  ToggleButton,
  Tooltip,
  Typography,
} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import KeyboardArrowUpRoundedIcon from "@mui/icons-material/KeyboardArrowUpRounded";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import { MONO_FONT } from "../../../theme";

export interface SearchBoxProps {
  /** Lower-case name of the pane being searched, e.g. "input". */
  target: string;
  query: string;
  onQueryChange: (query: string) => void;
  caseSensitive: boolean;
  onToggleCaseSensitive: () => void;
  matchCount: number;
  /** Index of the focused match, or -1 when there is none. */
  activeIndex: number;
  /** True when more matches exist than are highlighted. */
  truncated: boolean;
  onNext: () => void;
  onPrevious: () => void;
  onClose: () => void;
  /**
   * Changing this value moves focus to the query field and selects whatever is
   * in it, so a repeat find shortcut lands in the right box ready for retyping.
   */
  focusToken?: number;
}

/**
 * The search bar shown above an editor: a query field, a live match counter and
 * previous/next navigation. Enter and Shift+Enter step through matches without
 * leaving the field, and Escape dismisses the bar.
 */
export default function SearchBox({
  target,
  query,
  onQueryChange,
  caseSensitive,
  onToggleCaseSensitive,
  matchCount,
  activeIndex,
  truncated,
  onNext,
  onPrevious,
  onClose,
  focusToken = 0,
}: SearchBoxProps) {
  const fieldRef = useRef<HTMLInputElement>(null);

  // Opening the bar should put the caret straight in the field so the user can
  // type immediately after the shortcut or the toolbar button; a repeat request
  // selects the existing query so it can be replaced in one go.
  useEffect(() => {
    fieldRef.current?.focus();
    fieldRef.current?.select();
  }, [focusToken]);

  const hasQuery = query !== "";
  const hasMatches = matchCount > 0;

  const counter = !hasQuery
    ? ""
    : hasMatches
      ? `${activeIndex + 1} of ${matchCount}${truncated ? "+" : ""}`
      : "No matches";

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (!hasMatches) return;
      if (event.shiftKey) onPrevious();
      else onNext();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <Stack
      direction="row"
      spacing={0.5}
      alignItems="center"
      sx={{
        px: 1.5,
        py: 0.75,
        borderBottom: "1px solid",
        borderColor: "divider",
        backgroundColor: "rgba(148, 163, 184, 0.06)",
      }}
    >
      <TextField
        inputRef={fieldRef}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={`Search ${target}…`}
        size="small"
        variant="outlined"
        inputProps={{ "aria-label": `Search ${target}`, spellCheck: false }}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchRoundedIcon fontSize="small" />
            </InputAdornment>
          ),
          sx: { fontFamily: MONO_FONT, fontSize: 13 },
        }}
        sx={{ flexGrow: 1, minWidth: 0 }}
      />

      <Typography
        variant="caption"
        role="status"
        aria-live="polite"
        data-testid={`search-count-${target}`}
        sx={{
          flexShrink: 0,
          minWidth: 72,
          textAlign: "right",
          fontVariantNumeric: "tabular-nums",
          fontWeight: 600,
          color: hasQuery && !hasMatches ? "error.main" : "text.secondary",
        }}
      >
        {counter}
      </Typography>

      <Tooltip title="Match case">
        <ToggleButton
          value="caseSensitive"
          selected={caseSensitive}
          onChange={onToggleCaseSensitive}
          size="small"
          aria-label={`Match case in ${target}`}
          aria-pressed={caseSensitive}
          sx={{
            px: 1,
            py: 0.25,
            border: "none",
            fontFamily: MONO_FONT,
            fontSize: 12,
            fontWeight: 700,
            lineHeight: 1.4,
          }}
        >
          Aa
        </ToggleButton>
      </Tooltip>

      <Tooltip title="Previous match (Shift+Enter)">
        <span>
          <IconButton
            size="small"
            onClick={onPrevious}
            disabled={!hasMatches}
            aria-label={`Previous match in ${target}`}
          >
            <KeyboardArrowUpRoundedIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>

      <Tooltip title="Next match (Enter)">
        <span>
          <IconButton
            size="small"
            onClick={onNext}
            disabled={!hasMatches}
            aria-label={`Next match in ${target}`}
          >
            <KeyboardArrowDownRoundedIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>

      <Box sx={{ width: 4 }} />

      <Tooltip title="Close search (Esc)">
        <IconButton
          size="small"
          onClick={onClose}
          aria-label={`Close ${target} search`}
        >
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Stack>
  );
}
