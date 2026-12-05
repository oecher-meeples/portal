import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoverField } from "./cover-field";

const discardMock = vi.fn();
vi.mock("@/lib/ludothek/board-game-cover-upload", () => ({
  getBoardGameCoverUploadToken: vi.fn(),
  discardBoardGameCover: (...args: unknown[]) => discardMock(...args),
}));
const uploadMock = vi.fn();
vi.mock("@/lib/utils/use-blob-upload", () => ({
  useBlobUpload: () => ({
    uploadFiles: uploadMock,
    isUploading: false,
    error: null,
  }),
}));
vi.mock("@/lib/utils/compress-image", () => ({
  compressImage: async (file: File) => file,
}));
vi.mock("@/components/ui/image-crop-dialog", () => ({
  ImageCropDialog: ({
    file,
    onCropped,
  }: {
    file: File | null;
    onCropped: (file: File) => void;
  }) =>
    file ? (
      <button type="button" onClick={() => onCropped(file)}>
        Übernehmen
      </button>
    ) : null,
}));

function Harness({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return <CoverField idPrefix="t" value={value} onChange={setValue} />;
}

const urlInput = () => screen.getByLabelText("Bild-URL") as HTMLInputElement;

async function upload(url: string) {
  uploadMock.mockResolvedValueOnce([url]);
  await userEvent.upload(
    document.querySelector('input[type="file"]') as HTMLInputElement,
    new File(["x"], "cover.png", { type: "image/png" }),
  );
  await userEvent.click(screen.getByRole("button", { name: "Übernehmen" }));
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("CoverField (#1070)", () => {
  it("puts the cropped upload into the cover value", async () => {
    render(<Harness initial="" />);

    await upload("https://files.example/a.png");

    expect(urlInput().value).toBe("https://files.example/a.png");
    expect(discardMock).not.toHaveBeenCalled();
  });

  it("discards an unsaved upload when it is replaced or removed", async () => {
    render(<Harness initial="" />);

    await upload("https://files.example/a.png");
    await upload("https://files.example/b.png");
    expect(discardMock).toHaveBeenLastCalledWith("https://files.example/a.png");

    await userEvent.click(
      screen.getByRole("button", { name: "Bild entfernen" }),
    );
    expect(discardMock).toHaveBeenLastCalledWith("https://files.example/b.png");
    expect(urlInput().value).toBe("");
  });

  it("leaves a saved cover to the save action", async () => {
    render(<Harness initial="https://files.example/saved.png" />);

    await userEvent.click(
      screen.getByRole("button", { name: "Bild entfernen" }),
    );

    expect(urlInput().value).toBe("");
    expect(discardMock).not.toHaveBeenCalled();
  });
});
