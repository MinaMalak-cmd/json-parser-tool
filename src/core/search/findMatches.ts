/** A single match, expressed as a half-open range of character offsets. */
export interface SearchMatch {
  from: number;
  to: number;
}

/**
 * Upper bound on the number of matches collected for one query. Pasted
 * documents can be many megabytes, and a one-character query would otherwise
 * produce a decoration per character; capping keeps highlighting responsive and
 * is surfaced to the user via {@link FindMatchesResult.truncated}.
 */
export const MAX_SEARCH_MATCHES = 5000;

export interface FindMatchesOptions {
  /** When false (the default) matching ignores letter case. */
  caseSensitive?: boolean;
  /** Override the match cap; primarily a testing seam. */
  limit?: number;
}

export interface FindMatchesResult {
  matches: SearchMatch[];
  /** True when the cap was reached and later matches were discarded. */
  truncated: boolean;
}

/**
 * Find every non-overlapping occurrence of `query` in `text`.
 *
 * Matching is plain (literal) substring search — never a regular expression —
 * so JSON punctuation such as `[`, `.` or `*` can be searched for verbatim.
 * An empty or whitespace-only-but-unmatched query simply yields no matches;
 * callers do not need to special-case it.
 */
export function findMatches(
  text: string,
  query: string,
  options: FindMatchesOptions = {},
): FindMatchesResult {
  const { caseSensitive = false, limit = MAX_SEARCH_MATCHES } = options;

  if (!query || !text || limit <= 0) {
    return { matches: [], truncated: false };
  }

  const haystack = caseSensitive ? text : text.toLowerCase();
  const needle = caseSensitive ? query : query.toLowerCase();

  const matches: SearchMatch[] = [];
  let cursor = haystack.indexOf(needle);

  while (cursor !== -1) {
    if (matches.length === limit) {
      return { matches, truncated: true };
    }
    matches.push({ from: cursor, to: cursor + needle.length });
    // Advance past this match so overlapping occurrences ("aa" in "aaa")
    // are reported the same way an editor's find would report them.
    cursor = haystack.indexOf(needle, cursor + needle.length);
  }

  return { matches, truncated: false };
}

/**
 * Normalize line endings the way CodeMirror does when it ingests a document.
 *
 * CodeMirror stores every line break as a single `\n`, so offsets computed
 * against a raw CRLF string would drift from the editor's positions by one per
 * preceding line. Searching the normalized text keeps them aligned.
 */
export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}
