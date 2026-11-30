import type { ProfilePictureVisibility } from "@prisma/client";
import {
  isProfilePictureVisible,
  type ProfilePictureViewer,
} from "@/lib/members/profile-picture-visibility";

/** Perspektive der Profil-Vorschau auf der eigenen Profilseite (#514). */
export type ProfilePreviewTier = "gast" | "event-gast" | "meeple" | "meine";

export const PROFILE_PREVIEW_TIER_LABELS: Record<ProfilePreviewTier, string> = {
  gast: "Gast",
  "event-gast": "Event-Gast",
  meeple: "Meeple",
  meine: "Meine",
};

export const DEFAULT_PROFILE_PREVIEW_TIER: ProfilePreviewTier = "meine";

/** Nur „Meine" ist die echte Eigentümer:innen-Ansicht; alles andere ist eine
 * Vorschau ohne Bearbeiten-Buttons, Aktions-Panels und Privatbereiche. */
export function isProfilePreview(tier: ProfilePreviewTier): boolean {
  return tier !== "meine";
}

/** Betrachter-Kontext der Stufe für die bestehende Sichtbarkeitsregel:
 * „Event-Gast" ist ein Gast bei laufendem Event (sieht `EVENTS`). */
function previewViewer(tier: ProfilePreviewTier): ProfilePictureViewer {
  if (tier === "gast") {
    return { kind: "guest", isAttendingExplainerNow: false };
  }
  if (tier === "event-gast") {
    return { kind: "guest", isAttendingExplainerNow: true };
  }
  return { kind: "meeple" };
}

/** Sieht diese Stufe Inhalte mit der gegebenen Sichtbarkeit? Gast: nur
 * `IMMER`; Event-Gast: `IMMER` + `EVENTS`; Meeple/Meine: alles. */
export function isVisibleInPreview(
  tier: ProfilePreviewTier,
  visibility: ProfilePictureVisibility,
): boolean {
  return isProfilePictureVisible(visibility, previewViewer(tier));
}
