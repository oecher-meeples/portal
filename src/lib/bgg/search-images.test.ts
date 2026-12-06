import { afterEach, describe, expect, it, vi } from "vitest";
import { BGG_IMAGE_BATCH_SIZE, fetchBggImages } from "./search-images";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function stubBgg(xml: string) {
  vi.stubEnv("BGG_BEARER_TOKEN", "token");
  const fetchMock = vi.fn().mockResolvedValue(new Response(xml));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("fetchBggImages (#1067)", () => {
  it("maps ids to the image, falling back to the thumbnail", async () => {
    const fetchMock = stubBgg(
      `<items>
        <item id="1"><thumbnail>https://x/t1.jpg</thumbnail><image>https://x/1.jpg</image></item>
        <item id="2"><thumbnail>https://x/t2.jpg</thumbnail></item>
        <item id="3"></item>
      </items>`,
    );

    expect(await fetchBggImages([1, 2, 3])).toEqual({
      1: "https://x/1.jpg",
      2: "https://x/t2.jpg",
    });
    expect(fetchMock.mock.calls[0][0]).toContain("/thing?id=1,2,3");
  });

  it("asks for at most one batch and for nothing without ids", async () => {
    const fetchMock = stubBgg("<items/>");

    await fetchBggImages([]);
    expect(fetchMock).not.toHaveBeenCalled();

    await fetchBggImages(Array.from({ length: 30 }, (_, index) => index + 1));
    expect(fetchMock.mock.calls[0][0]).toContain(`,${BGG_IMAGE_BATCH_SIZE}`);
    expect(fetchMock.mock.calls[0][0]).not.toContain(",21");
  });
});
