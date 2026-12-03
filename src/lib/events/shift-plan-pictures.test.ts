import { afterEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";

vi.mock("server-only", () => ({}));
const { loadRoundAvatars, toRoundAvatarPng } =
  await import("./shift-plan-pictures");

const square = () =>
  sharp({
    create: { width: 200, height: 120, channels: 3, background: "#c00" },
  })
    .png()
    .toBuffer();

afterEach(() => vi.unstubAllGlobals());

describe("toRoundAvatarPng (#825)", () => {
  it("makes a square PNG with transparent corners", async () => {
    const png = await toRoundAvatarPng(await square());
    const { data, info } = await sharp(png)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([96, 96]);
    expect(data[3]).toBe(0); // linke obere Ecke
    const center = (48 * 96 + 48) * 4;
    expect(data[center + 3]).toBe(255);
  });
});

describe("loadRoundAvatars (#825)", () => {
  it("skips pictures that cannot be loaded", async () => {
    const image = await square();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("ok")
          ? new Response(new Uint8Array(image))
          : new Response("nope", { status: 404 }),
      ),
    );

    const result = await loadRoundAvatars([
      { helperId: "a", url: "https://x.test/ok.png" },
      { helperId: "b", url: "https://x.test/missing.png" },
    ]);

    expect([...result.keys()]).toEqual(["a"]);
  });

  it("skips pictures that are not valid images", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("not an image")),
    );
    expect(
      (await loadRoundAvatars([{ helperId: "a", url: "https://x.test/a" }]))
        .size,
    ).toBe(0);
  });
});
