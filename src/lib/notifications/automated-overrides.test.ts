import { describe, expect, it } from "vitest";
import {
  applyOverride,
  findUnknownPlaceholders,
  renderMessageTemplate,
} from "./automated-overrides";

const DEFINITION = {
  label: "Standardname",
  description: "Standardbeschreibung",
  defaultMessage: "{event} läuft",
};

describe("applyOverride (#778)", () => {
  it("uses the code defaults without an override", () => {
    expect(applyOverride(DEFINITION, null)).toEqual({
      label: "Standardname",
      description: "Standardbeschreibung",
      messageTemplate: "{event} läuft",
    });
  });

  it("merges only the overridden fields", () => {
    expect(
      applyOverride(DEFINITION, {
        displayName: "Neuer Name",
        description: null,
        message: "Heute: {event}",
      }),
    ).toEqual({
      label: "Neuer Name",
      description: "Standardbeschreibung",
      messageTemplate: "Heute: {event}",
    });
  });
});

describe("placeholders (#778)", () => {
  it("renders known placeholders and leaves unknown ones untouched", () => {
    expect(renderMessageTemplate("{a} und {b}, {x}", { a: "1", b: "2" })).toBe(
      "1 und 2, {x}",
    );
  });

  it("lists each unknown placeholder once", () => {
    expect(
      findUnknownPlaceholders("{event} {anzhal} {anzhal}", ["event"]),
    ).toEqual(["anzhal"]);
    expect(findUnknownPlaceholders("kein Platzhalter", ["event"])).toEqual([]);
  });
});
