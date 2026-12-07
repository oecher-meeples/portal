import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  extractPatchnotes,
  loadSystemUpdates,
  PATCHNOTES_END,
  PATCHNOTES_START,
  toSystemUpdates,
} from "./releases";

const release = (overrides: Record<string, unknown> = {}) => ({
  tag_name: "v1.0.0",
  published_at: "2026-12-01T10:00:00Z",
  body: `${PATCHNOTES_START}\n- Neu\n${PATCHNOTES_END}\n## What's Changed`,
  draft: false,
  prerelease: false,
  ...overrides,
});

describe("extractPatchnotes", () => {
  it("liefert nur den markierten Abschnitt", () => {
    expect(
      extractPatchnotes(`${PATCHNOTES_START}\n- A\n${PATCHNOTES_END}\nRest`),
    ).toBe("- A");
  });

  it("liest bis zum Ende, wenn die Endmarkierung fehlt", () => {
    expect(extractPatchnotes(`x${PATCHNOTES_START} - B `)).toBe("- B");
  });

  it.each([
    null,
    "",
    "nur technisch",
    `${PATCHNOTES_START}  ${PATCHNOTES_END}`,
  ])("liefert null ohne Patchnotes (%s)", (body) =>
    expect(extractPatchnotes(body)).toBeNull(),
  );
});

describe("toSystemUpdates", () => {
  it("filtert Entwürfe und Vorabversionen und sortiert neueste zuerst", () => {
    const updates = toSystemUpdates([
      release({ tag_name: "v1.0.0" }),
      release({ tag_name: "v1.1.0", published_at: "2026-12-05T10:00:00Z" }),
      release({ tag_name: "v2.0.0-rc", prerelease: true }),
      release({ tag_name: "v9", draft: true }),
      release({ tag_name: "v0", published_at: null }),
    ]);
    expect(updates.map((u) => u.version)).toEqual(["v1.1.0", "v1.0.0"]);
    expect(updates[0].patchnotes).toBe("- Neu");
  });
});

describe("loadSystemUpdates", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("lädt die Releases von GitHub", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => [release()] }),
    );
    expect(await loadSystemUpdates()).toHaveLength(1);
  });

  it("liefert null bei Fehlerstatus", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    expect(await loadSystemUpdates()).toBeNull();
  });

  it("liefert null, wenn GitHub nicht erreichbar ist", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await loadSystemUpdates()).toBeNull();
  });
});
