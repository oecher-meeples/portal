import { afterEach, describe, expect, it, vi } from "vitest";

const execFile = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", () => ({ execFile, default: { execFile } }));
vi.mock("server-only", () => ({}));

import { getAppVersion } from "./app-version";

const COMMIT = "abc1234def5678abc1234def5678abc1234def56";

function stubEnv(tag: string, branch: string, commit: string) {
  vi.stubEnv("APP_VERSION_TAG", tag);
  vi.stubEnv("APP_BRANCH", branch);
  vi.stubEnv("APP_COMMIT", commit);
}

function stubGit(output: Record<string, string>) {
  execFile.mockImplementation(
    (
      _file: string,
      args: string[],
      done: (error: Error | null, result?: { stdout: string }) => void,
    ) => {
      const stdout = output[args[0]];
      if (stdout === undefined) done(new Error("git fehlt"));
      else done(null, { stdout });
    },
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
  execFile.mockReset();
});

describe("getAppVersion", () => {
  it("bevorzugt den Release-Tag vor dem Branch", async () => {
    stubEnv("v1.4.0", "release", COMMIT);

    expect(await getAppVersion()).toEqual({
      name: "v1.4.0",
      shortCommit: "abc1234",
      commitUrl: `https://github.com/oecher-meeples/portal/commit/${COMMIT}`,
    });
  });

  it("zeigt ohne Tag den Branch", async () => {
    stubEnv("", "preview", COMMIT);

    expect((await getAppVersion())?.name).toBe("preview");
  });

  it("liefert ohne Build-Angaben außerhalb der Entwicklung nichts", async () => {
    stubEnv("", "", "");
    vi.stubEnv("NODE_ENV", "production");

    expect(await getAppVersion()).toBeNull();
    expect(execFile).not.toHaveBeenCalled();
  });

  it("liest in der Entwicklung aus git", async () => {
    stubEnv("", "", "");
    vi.stubEnv("NODE_ENV", "development");
    stubGit({ tag: "\n", branch: "feature/x\n", "rev-parse": `${COMMIT}\n` });

    expect(await getAppVersion()).toMatchObject({
      name: "feature/x",
      shortCommit: "abc1234",
    });
  });

  it("liefert nichts, wenn git nicht verfügbar ist", async () => {
    stubEnv("", "", "");
    vi.stubEnv("NODE_ENV", "development");
    stubGit({});

    expect(await getAppVersion()).toBeNull();
  });
});
