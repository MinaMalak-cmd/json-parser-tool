import { describe, expect, it } from "vitest";
import {
  findMatches,
  normalizeLineEndings,
  MAX_SEARCH_MATCHES,
} from "./findMatches";

describe("findMatches", () => {
  it("returns no matches for an empty query or empty text", () => {
    expect(findMatches("hello", "")).toEqual({ matches: [], truncated: false });
    expect(findMatches("", "hello")).toEqual({ matches: [], truncated: false });
  });

  it("finds every occurrence as offset ranges", () => {
    const { matches, truncated } = findMatches('{"id":1,"id2":2}', "id");
    expect(truncated).toBe(false);
    expect(matches).toEqual([
      { from: 2, to: 4 },
      { from: 9, to: 11 },
    ]);
  });

  it("ignores case by default", () => {
    expect(findMatches("Ada LOVELACE ada", "ada").matches).toEqual([
      { from: 0, to: 3 },
      { from: 13, to: 16 },
    ]);
  });

  it("respects the caseSensitive option", () => {
    const { matches } = findMatches("Ada LOVELACE ada", "ada", {
      caseSensitive: true,
    });
    expect(matches).toEqual([{ from: 13, to: 16 }]);
  });

  it("treats the query literally rather than as a regular expression", () => {
    // `.*` would match everything if the query were compiled as a regex.
    expect(findMatches("a.b a*b", ".*").matches).toEqual([]);
    expect(findMatches('data["items"]', '["').matches).toEqual([
      { from: 4, to: 6 },
    ]);
  });

  it("reports non-overlapping matches", () => {
    expect(findMatches("aaaa", "aa").matches).toEqual([
      { from: 0, to: 2 },
      { from: 2, to: 4 },
    ]);
  });

  it("flags truncation once the cap is reached", () => {
    const { matches, truncated } = findMatches("aaaaa", "a", { limit: 3 });
    expect(matches).toHaveLength(3);
    expect(truncated).toBe(true);
  });

  it("does not flag truncation when the cap is exactly met", () => {
    const { matches, truncated } = findMatches("aaa", "a", { limit: 3 });
    expect(matches).toHaveLength(3);
    expect(truncated).toBe(false);
  });

  it("caps at MAX_SEARCH_MATCHES by default", () => {
    const { matches, truncated } = findMatches(
      "x".repeat(MAX_SEARCH_MATCHES + 10),
      "x",
    );
    expect(matches).toHaveLength(MAX_SEARCH_MATCHES);
    expect(truncated).toBe(true);
  });
});

describe("normalizeLineEndings", () => {
  it("collapses CRLF and lone CR to LF so offsets match the editor", () => {
    expect(normalizeLineEndings("a\r\nb\rc\nd")).toBe("a\nb\nc\nd");
  });

  it("leaves LF-only text untouched", () => {
    expect(normalizeLineEndings("a\nb")).toBe("a\nb");
  });
});
