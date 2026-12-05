import type { lookup } from "node:dns";
import { describe, expect, it } from "vitest";
import { createPublicLookup, isPublicAddress } from "./public-address";

describe("isPublicAddress (#1061)", () => {
  it.each(["93.184.216.34", "151.101.1.140", "2606:4700::6810:84e5"])(
    "allows %s",
    (address) => {
      expect(isPublicAddress(address)).toBe(true);
    },
  );

  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.20.0.5",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "255.255.255.255",
    "::1",
    "::",
    "fe80::1",
    "fd00::1",
    "::ffff:127.0.0.1",
    "2002:7f00:1::",
    "not-an-ip",
  ])("blocks %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });
});

describe("createPublicLookup", () => {
  function run(addresses: { address: string; family: number }[], all: boolean) {
    const resolve = ((
      _host: string,
      _options: unknown,
      callback: (error: null, result: unknown) => void,
    ) => callback(null, addresses)) as unknown as typeof lookup;
    return new Promise<unknown[]>((done) => {
      createPublicLookup(resolve)("example.org", { all }, (...args) =>
        done(args),
      );
    });
  }

  const PUBLIC = { address: "93.184.216.34", family: 4 };
  const INTERNAL = { address: "10.0.0.7", family: 4 };

  it("passes public addresses on in the requested shape", async () => {
    expect(await run([PUBLIC], false)).toEqual([null, PUBLIC.address, 4]);
    expect(await run([PUBLIC], true)).toEqual([null, [PUBLIC]]);
  });

  it("refuses a host as soon as one address is private", async () => {
    const [error] = await run([PUBLIC, INTERNAL], true);
    expect(error).toBeInstanceOf(Error);
  });

  it("refuses a host without any address", async () => {
    const [error] = await run([], false);
    expect(error).toBeInstanceOf(Error);
  });
});
