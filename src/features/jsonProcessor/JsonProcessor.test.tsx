import { describe, expect, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithTheme, screen, waitFor } from "../../test/utils";
import JsonProcessor from "./JsonProcessor";

const outputText = () => screen.getByTestId("output-editor").textContent ?? "";

describe("JsonProcessor (integration)", () => {
  it("loads the sample and deep-parses nested stringified JSON into the output", async () => {
    const user = userEvent.setup();
    renderWithTheme(<JsonProcessor />);

    await user.click(screen.getByRole("button", { name: /load sample/i }));

    // The sample's `customer` field is a stringified object; after deep-parse
    // its contents surface as real JSON in the read-only output.
    await waitFor(() => expect(outputText()).toContain("Ada Lovelace"));
    expect(screen.getByText("Valid JSON")).toBeInTheDocument();
  });

  it("switches to stringify mode and escapes the document", async () => {
    const user = userEvent.setup();
    renderWithTheme(<JsonProcessor />);

    await user.click(screen.getByRole("button", { name: /load sample/i }));
    await user.click(screen.getByRole("button", { name: "Stringify JSON" }));

    // Escaped string form contains backslash-escaped quotes.
    await waitFor(() => expect(outputText()).toContain('\\"'));
  });

  it("narrows the output to a single selected property", async () => {
    const user = userEvent.setup();
    renderWithTheme(<JsonProcessor />);

    await user.click(screen.getByRole("button", { name: /load sample/i }));
    await waitFor(() => expect(outputText()).toContain("order-1024"));

    // The path selector is a searchable combobox; type to filter then pick.
    const combo = screen.getByRole("combobox");
    await user.click(combo);
    await user.type(combo, "customer");
    await user.click(await screen.findByRole("option", { name: "customer" }));

    // Only the customer object should remain; the order id should be gone.
    await waitFor(() => expect(outputText()).not.toContain("order-1024"));
    expect(outputText()).toContain("Ada Lovelace");
  });

  it("clears the workspace", async () => {
    const user = userEvent.setup();
    renderWithTheme(<JsonProcessor />);

    await user.click(screen.getByRole("button", { name: /load sample/i }));
    await waitFor(() => expect(outputText()).toContain("order-1024"));

    await user.click(screen.getByRole("button", { name: /clear/i }));
    // Output empties (the editor falls back to its placeholder text).
    await waitFor(() => expect(outputText()).not.toContain("order-1024"));
  });

  it("collapses the input pane", async () => {
    const user = userEvent.setup();
    renderWithTheme(<JsonProcessor />);

    const collapseBtn = screen.getByRole("button", { name: /collapse input/i });
    expect(collapseBtn).toHaveAttribute("aria-expanded", "true");

    await user.click(collapseBtn);
    expect(
      screen.getByRole("button", { name: /expand input/i }),
    ).toHaveAttribute("aria-expanded", "false");
  });
});

describe("JsonProcessor search", () => {
  // CodeMirror renders highlights as decoration spans with no role or
  // accessible name, so the only way to assert on them is by class. The
  // user-visible contract (the match counter) is asserted alongside.
  /* eslint-disable testing-library/no-node-access */
  const highlights = (pane: "input" | "output") =>
    screen
      .getByTestId(`${pane}-editor`)
      .querySelectorAll(".cm-jsonSearchMatch");
  const activeHighlights = (pane: "input" | "output") =>
    screen
      .getByTestId(`${pane}-editor`)
      .querySelectorAll(".cm-jsonSearchMatch-active");
  const editorContent = (pane: "input" | "output") =>
    screen
      .getByTestId(`${pane}-editor`)
      .querySelector(".cm-content") as HTMLElement | null;
  /* eslint-enable testing-library/no-node-access */

  async function loadSample(user: ReturnType<typeof userEvent.setup>) {
    renderWithTheme(<JsonProcessor />);
    await user.click(screen.getByRole("button", { name: /load sample/i }));
    await waitFor(() => expect(outputText()).toContain("Ada Lovelace"));
  }

  it("offers a search box in both panes once there is content", async () => {
    const user = userEvent.setup();
    renderWithTheme(<JsonProcessor />);

    // Nothing to search in an empty workspace.
    expect(
      screen.getByRole("button", { name: "Find in input" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Find in output" }),
    ).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /load sample/i }));
    await waitFor(() => expect(outputText()).toContain("Ada Lovelace"));

    expect(screen.getByRole("button", { name: "Find in input" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Find in output" }),
    ).toBeEnabled();
  });

  it("highlights every match in the input and reports the count", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    await user.click(screen.getByRole("button", { name: "Find in input" }));
    await user.type(screen.getByLabelText("Search input"), "sku");

    await waitFor(() =>
      expect(screen.getByTestId("search-count-input")).toHaveTextContent(
        "1 of 2",
      ),
    );
    expect(highlights("input")).toHaveLength(2);
    expect(activeHighlights("input")).toHaveLength(1);
  });

  it("steps through input matches and wraps around", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    await user.click(screen.getByRole("button", { name: "Find in input" }));
    await user.type(screen.getByLabelText("Search input"), "sku");
    await waitFor(() =>
      expect(screen.getByTestId("search-count-input")).toHaveTextContent(
        "1 of 2",
      ),
    );

    await user.click(screen.getByLabelText("Next match in input"));
    expect(screen.getByTestId("search-count-input")).toHaveTextContent(
      "2 of 2",
    );

    await user.click(screen.getByLabelText("Next match in input"));
    expect(screen.getByTestId("search-count-input")).toHaveTextContent(
      "1 of 2",
    );

    await user.click(screen.getByLabelText("Previous match in input"));
    expect(screen.getByTestId("search-count-input")).toHaveTextContent(
      "2 of 2",
    );
  });

  it("searches the output independently of the input", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    await user.click(screen.getByRole("button", { name: "Find in output" }));
    await user.type(screen.getByLabelText("Search output"), "qty");

    await waitFor(() =>
      expect(screen.getByTestId("search-count-output")).toHaveTextContent(
        "1 of 2",
      ),
    );
    expect(highlights("output")).toHaveLength(2);
    // The input pane has its own search state and stays unhighlighted.
    expect(screen.queryByLabelText("Search input")).not.toBeInTheDocument();
    expect(highlights("input")).toHaveLength(0);
  });

  it("respects the match-case toggle", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    await user.click(screen.getByRole("button", { name: "Find in input" }));
    await user.type(screen.getByLabelText("Search input"), "ada");
    await waitFor(() =>
      expect(screen.getByTestId("search-count-input")).toHaveTextContent(
        "1 of 2",
      ),
    );

    await user.click(screen.getByLabelText("Match case in input"));
    await waitFor(() =>
      expect(screen.getByTestId("search-count-input")).toHaveTextContent(
        "1 of 1",
      ),
    );
  });

  it("reports a query that matches nothing", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    await user.click(screen.getByRole("button", { name: "Find in input" }));
    await user.type(screen.getByLabelText("Search input"), "no-such-token");

    await waitFor(() =>
      expect(screen.getByTestId("search-count-input")).toHaveTextContent(
        "No matches",
      ),
    );
    expect(highlights("input")).toHaveLength(0);
  });

  it("opens and focuses the input search box from inside the input editor", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    // The shortcut acts on the pane holding focus, so focus must sit inside it.
    editorContent("input")?.focus();
    await user.keyboard("{Control>}f{/Control}");

    const field = await screen.findByRole("textbox", { name: "Search input" });
    expect(field).toHaveFocus();
    // The other pane is left alone.
    expect(
      screen.queryByRole("textbox", { name: "Search output" }),
    ).not.toBeInTheDocument();
  });

  it("opens and focuses the output search box from inside the output editor", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    // The output editor is read-only; it still has to be focusable for the
    // shortcut to reach it.
    editorContent("output")?.focus();
    await user.keyboard("{Meta>}f{/Meta}");

    const field = await screen.findByRole("textbox", { name: "Search output" });
    expect(field).toHaveFocus();
    expect(
      screen.queryByRole("textbox", { name: "Search input" }),
    ).not.toBeInTheDocument();
  });

  it("re-focuses an already-open search box on a repeat shortcut", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    await user.click(screen.getByRole("button", { name: "Find in input" }));
    const field = screen.getByRole("textbox", { name: "Search input" });
    await user.type(field, "sku");

    // Focus moves back into the document, then the user presses find again.
    editorContent("input")?.focus();
    expect(field).not.toHaveFocus();

    await user.keyboard("{Control>}f{/Control}");
    expect(field).toHaveFocus();
    // The query survives, and is selected so it can be replaced outright.
    expect(field).toHaveValue("sku");
    expect(screen.getByTestId("search-count-input")).toHaveTextContent(
      "1 of 2",
    );
  });

  it("targets the focused pane when both search boxes are open", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    await user.click(screen.getByRole("button", { name: "Find in input" }));
    await user.click(screen.getByRole("button", { name: "Find in output" }));

    const inputField = screen.getByRole("textbox", { name: "Search input" });
    const outputField = screen.getByRole("textbox", { name: "Search output" });

    editorContent("input")?.focus();
    await user.keyboard("{Control>}f{/Control}");
    expect(inputField).toHaveFocus();

    editorContent("output")?.focus();
    await user.keyboard("{Control>}f{/Control}");
    expect(outputField).toHaveFocus();
  });

  it("opens the search box from the shortcut pressed outside the editor", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    // Focus on a header control of the input pane still targets that pane.
    screen.getByRole("button", { name: "Copy input" }).focus();
    await user.keyboard("{Control>}f{/Control}");

    expect(
      await screen.findByRole("textbox", { name: "Search input" }),
    ).toHaveFocus();
  });

  it("clears highlights when the search box is closed", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    await user.click(screen.getByRole("button", { name: "Find in input" }));
    await user.type(screen.getByLabelText("Search input"), "sku");
    await waitFor(() => expect(highlights("input")).toHaveLength(2));

    await user.click(screen.getByLabelText("Close input search"));
    expect(screen.queryByLabelText("Search input")).not.toBeInTheDocument();
    await waitFor(() => expect(highlights("input")).toHaveLength(0));
  });

  it("drops highlights for text that no longer exists after an edit", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    await user.click(screen.getByRole("button", { name: "Find in input" }));
    await user.type(screen.getByLabelText("Search input"), "sku");
    await waitFor(() => expect(highlights("input")).toHaveLength(2));

    await user.click(screen.getByRole("button", { name: /clear/i }));
    await waitFor(() => expect(highlights("input")).toHaveLength(0));
    expect(screen.getByTestId("search-count-input")).toHaveTextContent(
      "No matches",
    );
  });

  it("expands a collapsed pane when its search is opened", async () => {
    const user = userEvent.setup();
    await loadSample(user);

    await user.click(screen.getByRole("button", { name: /collapse input/i }));
    expect(
      screen.getByRole("button", { name: /expand input/i }),
    ).toHaveAttribute("aria-expanded", "false");

    await user.click(screen.getByRole("button", { name: "Find in input" }));
    expect(
      screen.getByRole("button", { name: /collapse input/i }),
    ).toHaveAttribute("aria-expanded", "true");
  });
});
