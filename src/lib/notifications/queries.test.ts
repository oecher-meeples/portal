import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const isTriggeredMock = vi.fn();
const valuesMock = vi.fn();
vi.mock("@/lib/notifications/registry", () => ({
  AUTOMATED_NOTIFICATIONS: [
    {
      name: "db-fill-level",
      type: "danger" as const,
      audiencePermissionKey: "admin:access",
      closeable: "no" as const,
      isTriggered: (...args: unknown[]) => isTriggeredMock(...args),
      label: "DB-Füllstand",
      description: "Beschreibung",
      defaultMessage: "{text}",
      placeholders: { text: "Text" },
      placeholderValues: (...args: unknown[]) => valuesMock(...args),
    },
  ],
}));

const { listActiveNotificationsForViewer } = await import("./queries");

function makeManualRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "notif-1",
    name: "Wartung",
    type: "INFO" as const,
    audienceRoleIds: [] as string[],
    closeable: "YES" as const,
    message: "Geplante Wartung am Wochenende.",
    isActive: true,
    createdAt: new Date("2026-01-01"),
    ...overrides,
  };
}

describe("listActiveNotificationsForViewer (#339)", () => {
  beforeEach(() => {
    isTriggeredMock.mockReset();
    valuesMock.mockReset();
    prismaMock.automatedNotificationOverride.findMany.mockResolvedValue([]);
  });

  it("includes a manual notification with no audience restriction for a guest (no permissions)", async () => {
    prismaMock.systemNotification.findMany.mockResolvedValue([makeManualRow()]);
    prismaMock.automatedNotificationDisable.findMany.mockResolvedValue([]);
    isTriggeredMock.mockResolvedValue(false);

    const result = await listActiveNotificationsForViewer([]);

    expect(result).toEqual([
      {
        id: "manual:notif-1",
        type: "info",
        closeable: "yes",
        message: "Geplante Wartung am Wochenende.",
      },
    ]);
  });

  it("hides a manual notification whose audience role the viewer lacks", async () => {
    prismaMock.systemNotification.findMany.mockResolvedValue([
      makeManualRow({ audienceRoleIds: ["role-vorstand"] }),
    ]);
    prismaMock.automatedNotificationDisable.findMany.mockResolvedValue([]);

    const result = await listActiveNotificationsForViewer(
      ["events:manage"],
      null,
      ["role-other"],
    );

    expect(result).toEqual([]);
  });

  it("shows a manual notification once the viewer holds a target role", async () => {
    prismaMock.systemNotification.findMany.mockResolvedValue([
      makeManualRow({ audienceRoleIds: ["role-vorstand"] }),
    ]);
    prismaMock.automatedNotificationDisable.findMany.mockResolvedValue([]);

    const result = await listActiveNotificationsForViewer(["bank:read"], null, [
      "role-vorstand",
    ]);

    expect(result).toHaveLength(1);
  });

  it("only queries active manual notifications", async () => {
    prismaMock.systemNotification.findMany.mockResolvedValue([]);
    prismaMock.automatedNotificationDisable.findMany.mockResolvedValue([]);

    await listActiveNotificationsForViewer([]);

    expect(prismaMock.systemNotification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isActive: true } }),
    );
  });

  it("includes a triggered, non-disabled automated notification for an eligible viewer", async () => {
    prismaMock.systemNotification.findMany.mockResolvedValue([]);
    prismaMock.automatedNotificationDisable.findMany.mockResolvedValue([]);
    isTriggeredMock.mockResolvedValue(true);
    valuesMock.mockResolvedValue({ text: "DB-Füllstand kritisch: 92%" });

    const result = await listActiveNotificationsForViewer(["admin:access"]);

    expect(result).toEqual([
      {
        id: "automated:db-fill-level",
        type: "danger",
        closeable: "no",
        message: "DB-Füllstand kritisch: 92%",
      },
    ]);
  });

  it("excludes an automated notification the viewer isn't in the audience for", async () => {
    prismaMock.systemNotification.findMany.mockResolvedValue([]);
    isTriggeredMock.mockResolvedValue(true);

    const result = await listActiveNotificationsForViewer([]);

    expect(result).toEqual([]);
    expect(isTriggeredMock).not.toHaveBeenCalled();
  });

  it("excludes an automated notification that is disabled, even if triggered", async () => {
    prismaMock.systemNotification.findMany.mockResolvedValue([]);
    prismaMock.automatedNotificationDisable.findMany.mockResolvedValue([
      { name: "db-fill-level", disabledAt: new Date("2026-01-01") },
    ]);
    isTriggeredMock.mockResolvedValue(true);

    const result = await listActiveNotificationsForViewer(["admin:access"]);

    expect(result).toEqual([]);
    expect(isTriggeredMock).not.toHaveBeenCalled();
  });

  it("passes the viewer (permissions + meepleId) to trigger and message (#338)", async () => {
    prismaMock.systemNotification.findMany.mockResolvedValue([]);
    prismaMock.automatedNotificationDisable.findMany.mockResolvedValue([]);
    isTriggeredMock.mockResolvedValue(true);
    valuesMock.mockResolvedValue({ text: "Hallo" });

    await listActiveNotificationsForViewer(["admin:access"], "meeple-1");

    const expectedViewer = {
      permissionKeys: ["admin:access"],
      meepleId: "meeple-1",
    };
    expect(isTriggeredMock).toHaveBeenCalledWith(expectedViewer);
    expect(valuesMock).toHaveBeenCalledWith(expectedViewer);
  });

  it("excludes an automated notification whose condition isn't triggered", async () => {
    prismaMock.systemNotification.findMany.mockResolvedValue([]);
    prismaMock.automatedNotificationDisable.findMany.mockResolvedValue([]);
    isTriggeredMock.mockResolvedValue(false);

    const result = await listActiveNotificationsForViewer(["admin:access"]);

    expect(result).toEqual([]);
  });
});

describe("automatisierte Notifications mit Überschreibung (#778)", () => {
  function override(overrides: Partial<Record<string, unknown>> = {}) {
    return {
      name: "db-fill-level",
      displayName: null,
      description: null,
      message: null,
      audienceOverridden: false,
      audienceRoleIds: [] as string[],
      updatedAt: new Date("2026-01-01"),
      ...overrides,
    };
  }

  beforeEach(() => {
    prismaMock.systemNotification.findMany.mockResolvedValue([]);
    prismaMock.automatedNotificationDisable.findMany.mockResolvedValue([]);
    isTriggeredMock.mockResolvedValue(true);
    valuesMock.mockResolvedValue({ text: "92%" });
  });

  it("renders the overridden text with the placeholder values", async () => {
    prismaMock.automatedNotificationOverride.findMany.mockResolvedValue([
      override({ message: "Füllstand jetzt bei {text}!" }),
    ]);

    const result = await listActiveNotificationsForViewer(["admin:access"]);

    expect(result[0]?.message).toBe("Füllstand jetzt bei 92%!");
  });

  it("replaces the code audience by the overridden roles", async () => {
    prismaMock.automatedNotificationOverride.findMany.mockResolvedValue([
      override({ audienceOverridden: true, audienceRoleIds: ["role-a"] }),
    ]);

    // Code-Zielgruppe (admin:access) gilt nicht mehr, nur noch die Rolle.
    expect(
      await listActiveNotificationsForViewer(["admin:access"], null, [
        "role-b",
      ]),
    ).toEqual([]);
    expect(
      await listActiveNotificationsForViewer([], null, ["role-a"]),
    ).toHaveLength(1);
  });

  it("an empty overridden audience means everyone", async () => {
    prismaMock.automatedNotificationOverride.findMany.mockResolvedValue([
      override({ audienceOverridden: true, audienceRoleIds: [] }),
    ]);

    expect(await listActiveNotificationsForViewer([])).toHaveLength(1);
  });
});
