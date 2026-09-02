import { describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithTheme, screen } from "../../../test/utils";
import SearchBox, { type SearchBoxProps } from "./SearchBox";

function setup(overrides: Partial<SearchBoxProps> = {}) {
  const props: SearchBoxProps = {
    target: "input",
    query: "id",
    onQueryChange: vi.fn(),
    caseSensitive: false,
    onToggleCaseSensitive: vi.fn(),
    matchCount: 3,
    activeIndex: 0,
    truncated: false,
    onNext: vi.fn(),
    onPrevious: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  renderWithTheme(<SearchBox {...props} />);
  return props;
}

describe("SearchBox", () => {
  it("labels its controls with the pane it searches", () => {
    setup({ target: "output" });
    expect(screen.getByLabelText("Search output")).toBeInTheDocument();
    expect(screen.getByLabelText("Next match in output")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Previous match in output"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Close output search")).toBeInTheDocument();
  });

  it("focuses the query field on open so the user can type straight away", () => {
    setup();
    expect(screen.getByLabelText("Search input")).toHaveFocus();
  });

  it("shows the position of the active match", () => {
    setup({ activeIndex: 1, matchCount: 3 });
    expect(screen.getByRole("status")).toHaveTextContent("2 of 3");
  });

  it("marks a truncated match count with a trailing plus", () => {
    setup({ activeIndex: 0, matchCount: 5000, truncated: true });
    expect(screen.getByRole("status")).toHaveTextContent("1 of 5000+");
  });

  it("reports when nothing matches", () => {
    setup({ matchCount: 0, activeIndex: -1 });
    expect(screen.getByRole("status")).toHaveTextContent("No matches");
  });

  it("shows no counter until something is typed", () => {
    setup({ query: "", matchCount: 0, activeIndex: -1 });
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("emits each typed character as a query change", async () => {
    const user = userEvent.setup();
    const { onQueryChange } = setup({ query: "" });

    await user.type(screen.getByLabelText("Search input"), "a");
    expect(onQueryChange).toHaveBeenCalledWith("a");
  });

  it("navigates with the previous and next buttons", async () => {
    const user = userEvent.setup();
    const { onNext, onPrevious } = setup();

    await user.click(screen.getByLabelText("Next match in input"));
    expect(onNext).toHaveBeenCalledTimes(1);

    await user.click(screen.getByLabelText("Previous match in input"));
    expect(onPrevious).toHaveBeenCalledTimes(1);
  });

  it("disables navigation when there are no matches", () => {
    setup({ matchCount: 0, activeIndex: -1 });
    expect(screen.getByLabelText("Next match in input")).toBeDisabled();
    expect(screen.getByLabelText("Previous match in input")).toBeDisabled();
  });

  it("steps through matches with Enter and Shift+Enter", async () => {
    const user = userEvent.setup();
    const { onNext, onPrevious } = setup();
    const field = screen.getByLabelText("Search input");

    await user.type(field, "{Enter}");
    expect(onNext).toHaveBeenCalledTimes(1);

    await user.type(field, "{Shift>}{Enter}{/Shift}");
    expect(onPrevious).toHaveBeenCalledTimes(1);
  });

  it("does not navigate on Enter when nothing matches", async () => {
    const user = userEvent.setup();
    const { onNext } = setup({ matchCount: 0, activeIndex: -1 });

    await user.type(screen.getByLabelText("Search input"), "{Enter}");
    expect(onNext).not.toHaveBeenCalled();
  });

  it("closes on Escape and via the close button", async () => {
    const user = userEvent.setup();
    const { onClose } = setup();

    await user.type(screen.getByLabelText("Search input"), "{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByLabelText("Close input search"));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("toggles case sensitivity", async () => {
    const user = userEvent.setup();
    const { onToggleCaseSensitive } = setup();

    const toggle = screen.getByLabelText("Match case in input");
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);
    expect(onToggleCaseSensitive).toHaveBeenCalledTimes(1);
  });

  it("reflects an enabled case-sensitive toggle", () => {
    setup({ caseSensitive: true });
    expect(screen.getByLabelText("Match case in input")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("takes focus again when the focus token changes", async () => {
    const props: SearchBoxProps = {
      target: "input",
      query: "id",
      onQueryChange: vi.fn(),
      caseSensitive: false,
      onToggleCaseSensitive: vi.fn(),
      matchCount: 3,
      activeIndex: 0,
      truncated: false,
      onNext: vi.fn(),
      onPrevious: vi.fn(),
      onClose: vi.fn(),
      focusToken: 1,
    };
    const { rerender } = renderWithTheme(<SearchBox {...props} />);

    const field = screen.getByLabelText("Search input");
    const elsewhere = screen.getByLabelText("Next match in input");
    elsewhere.focus();
    expect(field).not.toHaveFocus();

    // A repeat find request bumps the token, pulling focus back to the query.
    rerender(<SearchBox {...props} focusToken={2} />);
    expect(field).toHaveFocus();
  });

  it("selects the existing query when re-focused so it can be replaced", () => {
    setup({ query: "sku" });

    const field = screen.getByLabelText("Search input") as HTMLInputElement;
    expect(field).toHaveFocus();
    expect(field.selectionStart).toBe(0);
    expect(field.selectionEnd).toBe(3);
  });
});
