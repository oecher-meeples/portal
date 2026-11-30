import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  OwnerOnly,
  ProfilePreviewProvider,
  ProfilePreviewSwitcher,
} from "@/components/feature/mitglied-profil/profile-preview";

afterEach(cleanup);

function renderPreview() {
  return render(
    <ProfilePreviewProvider>
      <ProfilePreviewSwitcher />
      <OwnerOnly>
        <p>Stammdaten</p>
      </OwnerOnly>
    </ProfilePreviewProvider>,
  );
}

describe("Profil-Vorschau (#514)", () => {
  it("startet auf „Meine“ und zeigt Privatbereiche", () => {
    renderPreview();

    expect(screen.getByText("Gast")).toBeInTheDocument();
    expect(screen.getByText("Event-Gast")).toBeInTheDocument();
    expect(screen.getByText("Meeple")).toBeInTheDocument();
    expect(screen.getByText("Stammdaten")).toBeInTheDocument();
  });

  it.each(["Gast", "Event-Gast", "Meeple"])(
    "blendet Privatbereiche in der Stufe %s aus",
    (label) => {
      renderPreview();

      fireEvent.click(screen.getByText(label));

      expect(screen.queryByText("Stammdaten")).not.toBeInTheDocument();
    },
  );

  it("zeigt sie bei „Meine“ wieder", () => {
    renderPreview();

    fireEvent.click(screen.getByText("Gast"));
    fireEvent.click(screen.getByText("Meine"));

    expect(screen.getByText("Stammdaten")).toBeInTheDocument();
  });

  it("ohne Provider (fremdes Profil) wird nichts ausgeblendet", () => {
    render(
      <OwnerOnly>
        <p>Stammdaten</p>
      </OwnerOnly>,
    );

    expect(screen.getByText("Stammdaten")).toBeInTheDocument();
  });
});
