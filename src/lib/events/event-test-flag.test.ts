// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  EVENT_TEST_COOKIE,
  EVENT_TEST_STORAGE_KEY,
  restoreEventTestCookie,
  writeEventTestFlag,
} from "./event-test-flag";

function cookieValue() {
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${EVENT_TEST_COOKIE}=`))
    ?.split("=")[1];
}

afterEach(() => {
  writeEventTestFlag(null);
  localStorage.clear();
});

describe("event test flag (#742)", () => {
  it("mirrors the event id into cookie and localStorage", () => {
    writeEventTestFlag("e1");
    expect(cookieValue()).toBe("e1");
    expect(localStorage.getItem(EVENT_TEST_STORAGE_KEY)).toBe("e1");
  });

  it("removes cookie and localStorage entry when switched off", () => {
    writeEventTestFlag("e1");
    writeEventTestFlag(null);
    expect(cookieValue()).toBeUndefined();
    expect(localStorage.getItem(EVENT_TEST_STORAGE_KEY)).toBeNull();
  });

  it("restores a lost cookie from localStorage (survives logout)", () => {
    localStorage.setItem(EVENT_TEST_STORAGE_KEY, "e1");
    expect(restoreEventTestCookie()).toBe(true);
    expect(cookieValue()).toBe("e1");
  });

  it("does nothing when the cookie is present or nothing is stored", () => {
    expect(restoreEventTestCookie()).toBe(false);
    writeEventTestFlag("e1");
    expect(restoreEventTestCookie()).toBe(false);
  });
});
