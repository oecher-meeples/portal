import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EanSerialScanDialog } from "./ean-serial-scan-dialog";

let detect: (text: string) => void;
vi.mock("@/components/ui/code-scanner", () => ({
  CodeScanner: ({ onDetected }: { onDetected: (text: string) => void }) => {
    detect = onDetected;
    return <div>kamera</div>;
  },
}));
vi.mock("@/components/feature/admin-bestand/title-collision-dialog", () => ({
  TitleCollisionDialog: ({
    onClose,
  }: {
    onClose: (merged: boolean) => void;
  }) => <button onClick={() => onClose(false)}>Verwerfen</button>,
}));

const resolveMock = vi.fn();
const changeMock = vi.fn();
vi.mock("@/lib/ludothek/title-correction-actions", () => ({
  resolveCopyForEanScan: (...args: unknown[]) => resolveMock(...args),
  changeTitleEans: (...args: unknown[]) => changeMock(...args),
}));

const EAN = "4002051694104";

beforeEach(() => {
  resolveMock.mockResolvedValue({
    success: true,
    copy: { inventoryNumber: 7, boardGameId: "t", title: "Azul" },
  });
  changeMock.mockResolvedValue({ success: true, added: [EAN], conflicts: [] });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function openScanner() {
  const user = userEvent.setup();
  render(<EanSerialScanDialog />);
  await user.click(screen.getByRole("button", { name: "EAN-Serienscan" }));
  return user;
}

const scan = (text: string) => act(async () => detect(text));

describe("EanSerialScanDialog (#1011)", () => {
  it("verlangt zuerst den QR-Code des Exemplars", async () => {
    await openScanner();

    await scan(EAN);

    expect(screen.getByText(/Zuerst den QR-Code/)).toBeInTheDocument();
    expect(changeMock).not.toHaveBeenCalled();
  });

  it("speichert die EAN am Titel und wartet auf das nächste Exemplar", async () => {
    await openScanner();

    await scan("inv-7");
    expect(screen.getByText(/EAN scannen für „Azul“/)).toBeInTheDocument();
    await scan("inv-7");
    await scan(EAN);

    expect(resolveMock).toHaveBeenCalledTimes(1);
    expect(changeMock).toHaveBeenCalledWith("t", { add: [EAN] });
    expect(screen.getByText(`Azul: EAN ${EAN} hinzugefügt.`)).toBeVisible();
    expect(screen.getByText(/QR-Code eines Exemplars scannen/)).toBeVisible();
  });

  it("weist auf eine schon vorhandene EAN hin und läuft weiter", async () => {
    changeMock.mockResolvedValue({ success: true, added: [], conflicts: [] });
    await openScanner();

    await scan("inv-7");
    await scan(EAN);

    expect(screen.getByText(/schon vorhanden — weiter/)).toBeVisible();
  });

  it("pausiert bei einer Kollision und läuft nach „Verwerfen“ weiter", async () => {
    changeMock.mockResolvedValue({
      success: true,
      added: [],
      conflicts: [{ value: EAN, current: { title: "Azul" } }],
    });
    const user = await openScanner();

    await scan("inv-7");
    await scan(EAN);
    await scan("inv-8");
    expect(resolveMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Verwerfen" }));
    expect(screen.getByText(`Azul: EAN ${EAN} verworfen.`)).toBeVisible();
    await scan("inv-8");
    expect(resolveMock).toHaveBeenCalledTimes(2);
  });

  it("zeigt den Fehler zu einem unbekannten Exemplar", async () => {
    resolveMock.mockResolvedValue({
      error: "Kein Exemplar mit Inventarnummer 99.",
    });
    await openScanner();

    await scan("inv-99");

    expect(
      screen.getByText("Kein Exemplar mit Inventarnummer 99."),
    ).toBeVisible();
  });
});
