"use server";

import type { ExplainerExperienceLevel } from "@prisma/client";
import {
  getAttendingHelperGuests,
  type AttendingHelperGuest,
} from "@/lib/events/guest-area-helpers";
import { prisma } from "@/lib/utils/prisma";
import { resolveScannedCode } from "@/lib/ludothek/holdings";
import {
  getAttendingExplainers,
  isGameInEventRoom,
} from "@/lib/events/guest-area";
import { isEventCurrentlyRunning } from "@/lib/events/upcoming";
import type { ContactLinks } from "@/lib/members/contact";

export type GuestGameMatch = {
  id: string;
  slug: string;
  title: string;
  imageUrl: string | null;
};

export type GuestGameLookupResult =
  { kind: "games"; games: GuestGameMatch[] } | { kind: "unknown" };

/**
 * Unauthenticated EAN lookup for the guest area (ADR 0005) — reuses the same
 * scan resolution as the internal scan, but only ever surfaces game matches,
 * never storage-unit contents (that's an internal concept guests don't see).
 */
export async function lookupGuestGame(
  raw: string,
): Promise<GuestGameLookupResult> {
  const resolved = await resolveScannedCode(raw);

  if (resolved.kind !== "games") {
    return { kind: "unknown" };
  }

  return {
    kind: "games",
    games: resolved.games.map((game) => ({
      id: game.id,
      slug: game.slug,
      title: game.boardGame.title,
      imageUrl: game.boardGame.imageUrl,
    })),
  };
}

export type GuestGameDetail = {
  id: string;
  title: string;
  imageUrl: string | null;
  description: string | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  playTimeMinutes: number | null;
  explainerVideoUrl: string | null;
  isInRoom: boolean;
  /** Helfer-Gäste als Ansprechpartner bei „Erklärer gesucht“ (#822). */
  helperGuests: AttendingHelperGuest[];
  attendingExplainers: {
    meepleId: string;
    displayName: string;
    level: ExplainerExperienceLevel;
    profilePictureUrl: string | null;
    contact: ContactLinks;
    profileHref: string | null;
  }[];
};

export async function getGuestGameDetail(
  eventId: string,
  gameCopyId: string,
): Promise<GuestGameDetail | null> {
  if (!(await isEventCurrentlyRunning(eventId))) return null;

  const copy = await prisma.gameCopy.findUnique({
    where: { id: gameCopyId },
    include: { boardGame: true },
  });
  if (!copy) return null;

  const [isInRoom, attendingExplainers, helperGuests] = await Promise.all([
    isGameInEventRoom(copy.id, eventId),
    getAttendingExplainers(copy.boardGameId, eventId),
    getAttendingHelperGuests(copy.boardGameId, eventId),
  ]);

  return {
    id: copy.id,
    title: copy.boardGame.title,
    imageUrl: copy.boardGame.imageUrl,
    description: copy.boardGame.description,
    minPlayers: copy.boardGame.minPlayers,
    maxPlayers: copy.boardGame.maxPlayers,
    playTimeMinutes: copy.boardGame.playTimeMinutes,
    explainerVideoUrl: copy.boardGame.explainerVideoUrl,
    isInRoom,
    attendingExplainers,
    helperGuests,
  };
}
