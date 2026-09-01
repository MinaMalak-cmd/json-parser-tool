import { describe, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithTheme, screen, waitFor } from "../../test/utils";
import JsonProcessor from "./JsonProcessor";

const content = (pane: string) =>
  screen.getByTestId(`${pane}-editor`).querySelector(".cm-content") as HTMLElement;

describe("probe", () => {
  it("focuses the right pane box", async () => {
    const user = userEvent.setup();
    renderWithTheme(<JsonProcessor />);
    await user.click(screen.getByRole("button", { name: /load sample/i }));
    await waitFor(() =>
      expect(screen.getByTestId("output-editor").textContent).toContain("Ada"),
    );

    console.log("output content tabindex:", content("output").getAttribute("tabindex"));

    // --- output pane ---
    content("output").focus();
    console.log("output focused:", document.activeElement === content("output"));
    await user.keyboard("{Meta>}f{/Meta}");
    const outField = screen.queryByRole("textbox", { name: "Search output" });
    console.log("output box open:", !!outField, "focused:", document.activeElement === outField);
    console.log("input box open:", !!screen.queryByRole("textbox", { name: "Search input" }));

    // --- input pane ---
    content("input").focus();
    await user.keyboard("{Meta>}f{/Meta}");
    const inField = screen.queryByRole("textbox", { name: "Search input" });
    console.log("input box open:", !!inField, "focused:", document.activeElement === inField);

    // --- repeat press while already open, from the editor ---
    await user.type(inField!, "sku");
    content("input").focus();
    console.log("moved focus away:", document.activeElement !== inField);
    await user.keyboard("{Meta>}f{/Meta}");
    console.log("refocused:", document.activeElement === inField, "value kept:", (inField as HTMLInputElement).value);
  });
});
