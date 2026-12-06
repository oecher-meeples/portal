import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === "UnrecognizedActionError",
}));

const { StaleDeploymentNotice } = await import("./stale-deployment-notice");
const { caughtActionErrorText, STALE_DEPLOYMENT_MESSAGE } =
  await import("./stale-deployment");

function staleError() {
  const error = new Error('Server Action "abc" was not found on the server.');
  error.name = "UnrecognizedActionError";
  return error;
}

afterEach(cleanup);

describe("caughtActionErrorText (#1104)", () => {
  it("maps a stale deployment to the update message", () => {
    expect(caughtActionErrorText(staleError())).toBe(STALE_DEPLOYMENT_MESSAGE);
  });

  it("keeps other errors and the fallback unchanged", () => {
    expect(caughtActionErrorText(new Error("Kaputt"))).toBe("Kaputt");
    expect(caughtActionErrorText("x", "Fallback")).toBe("Fallback");
  });
});

describe("StaleDeploymentNotice (#1104)", () => {
  it("stays hidden until a stale deployment is reported", () => {
    render(<StaleDeploymentNotice />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    act(() => {
      caughtActionErrorText(staleError());
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Webseiten-Update erforderlich.",
    );
    expect(
      screen.getByRole("button", { name: /Seite aktualisieren/ }),
    ).toBeInTheDocument();
  });

  it("ignores other errors", () => {
    render(<StaleDeploymentNotice />);
    act(() => {
      caughtActionErrorText(new Error("Kaputt"));
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
