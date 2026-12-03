import { describe, expect, it, vi } from "vitest";
import { mockPermissionKeys, prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const getCurrentUserMock = vi.fn();
vi.mock("@/lib/auth/server", () => ({ getCurrentUser: getCurrentUserMock }));

const setDefaultInviteDaysMock = vi.fn();
vi.mock("@/lib/members/invite-settings", () => ({
  setDefaultInviteDays: (...args: unknown[]) =>
    setDefaultInviteDaysMock(...args),
}));
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).currentUserGuards(),
);

const setShiftSizeMinutesMock = vi.fn();
vi.mock("@/lib/events/shift-size", () => ({
  setShiftSizeMinutes: (...args: unknown[]) => setShiftSizeMinutesMock(...args),
}));

const setNewsUpcomingCountMock = vi.fn();
vi.mock("@/lib/content/news-settings", () => ({
  setNewsUpcomingCount: (...args: unknown[]) =>
    setNewsUpcomingCountMock(...args),
}));

const setClubBankAccountMock = vi.fn();
vi.mock("@/lib/donations/club-bank-account", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/donations/club-bank-account")
  >()),
  setClubBankAccount: (...args: unknown[]) => setClubBankAccountMock(...args),
}));

const {
  disconnectInstagram,
  updateClubBankAccount,
  updateDefaultInviteDays,
  updateNewsUpcomingCount,
  updateShiftSizeMinutes,
} = await import("./actions");

describe("updateShiftSizeMinutes (#768)", () => {
  it("rejects without events:manage", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys([]);

    expect(await updateShiftSizeMinutes(120)).toEqual({
      error: "Keine Berechtigung.",
    });
    expect(setShiftSizeMinutesMock).not.toHaveBeenCalled();
  });

  it("rejects a size that is not offered", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");

    expect(await updateShiftSizeMinutes(45)).toEqual({
      error: "Ungültige Schichtgröße.",
    });
    expect(setShiftSizeMinutesMock).not.toHaveBeenCalled();
  });

  it("saves an offered size", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");

    expect(await updateShiftSizeMinutes(180)).toEqual({ success: true });
    expect(setShiftSizeMinutesMock).toHaveBeenCalledWith(180);
  });
});

describe("updateNewsUpcomingCount (#979)", () => {
  it("rejects without events:manage", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys([]);

    expect(await updateNewsUpcomingCount(5)).toEqual({
      error: "Keine Berechtigung.",
    });
    expect(setNewsUpcomingCountMock).not.toHaveBeenCalled();
  });

  it("rejects values outside 1 to 10 and non-integers", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");

    for (const value of [0, 11, 2.5, Number.NaN]) {
      expect(await updateNewsUpcomingCount(value)).toHaveProperty("error");
    }
    expect(setNewsUpcomingCountMock).not.toHaveBeenCalled();
  });

  it("saves a valid count", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");

    expect(await updateNewsUpcomingCount(5)).toEqual({ success: true });
    expect(setNewsUpcomingCountMock).toHaveBeenCalledWith(5);
  });
});

describe("disconnectInstagram", () => {
  it("rejects when the user lacks the instagram:connect permission", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys([]);

    const result = await disconnectInstagram();

    expect(result).toEqual({ error: "Keine Berechtigung." });
    expect(prismaMock.instagramConnection.deleteMany).not.toHaveBeenCalled();
  });

  it("deletes the active instagram connection when authorized", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");

    const result = await disconnectInstagram();

    expect(result).toEqual({ success: true });
    expect(prismaMock.instagramConnection.deleteMany).toHaveBeenCalledTimes(1);
  });
});

describe("updateDefaultInviteDays", () => {
  it("rejects a value outside the valid range", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "admin-1" });
    mockPermissionKeys("all");

    const result = await updateDefaultInviteDays(200);

    expect(result?.error).toMatch(/zwischen/);
    expect(setDefaultInviteDaysMock).not.toHaveBeenCalled();
  });

  it("stores a valid value", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "admin-1" });
    mockPermissionKeys("all");

    const result = await updateDefaultInviteDays(10);

    expect(result).toEqual({ success: true });
    expect(setDefaultInviteDaysMock).toHaveBeenCalledWith(10);
  });
});

describe("updateClubBankAccount (#784)", () => {
  const INPUT = {
    accountHolder: "",
    iban: "DE89 3704 0044 0532 0130 00",
    bic: "",
  };

  it("lehnt ohne bank:write ab, auch mit bank:read", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys(["bank:read"]);

    expect(await updateClubBankAccount(INPUT)).toEqual({
      error: "Keine Berechtigung.",
    });
    expect(setClubBankAccountMock).not.toHaveBeenCalled();
  });

  it("lehnt eine IBAN mit falscher Prüfsumme ab", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys(["bank:write"]);

    const result = await updateClubBankAccount({
      ...INPUT,
      iban: "DE89 3704 0044 0532 0130 01",
    });

    expect(result).toHaveProperty("error");
    expect(setClubBankAccountMock).not.toHaveBeenCalled();
  });

  it("speichert die normalisierte Bankverbindung mit bank:write", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys(["bank:write"]);

    expect(await updateClubBankAccount(INPUT)).toEqual({ success: true });
    expect(setClubBankAccountMock).toHaveBeenCalledWith({
      accountHolder: "Oecher Meeples e. V.",
      iban: "DE89370400440532013000",
      bic: null,
    });
  });
});
