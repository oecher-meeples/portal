"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { MeepleAvatar } from "@/components/entities/meeple-avatar";
import { PillToggle } from "@/components/ui/pill-toggle";
import {
  DEFAULT_PROFILE_PREVIEW_TIER,
  PROFILE_PREVIEW_TIER_LABELS,
  isProfilePreview,
  isVisibleInPreview,
  type ProfilePreviewTier,
} from "@/lib/members/profile-preview";

const ProfilePreviewContext = createContext<{
  tier: ProfilePreviewTier;
  setTier: (tier: ProfilePreviewTier) => void;
}>({ tier: DEFAULT_PROFILE_PREVIEW_TIER, setTier: () => {} });

/** Reiner Client-State der Profil-Vorschau (#514): kein Cookie, kein
 * Server-Request, beim Neuladen zurück auf „Meine". Ohne Provider (fremde
 * Profile) liefert der Hook dauerhaft „Meine", also keine Filterung. */
export function ProfilePreviewProvider({ children }: { children: ReactNode }) {
  const [tier, setTier] = useState<ProfilePreviewTier>(
    DEFAULT_PROFILE_PREVIEW_TIER,
  );
  return (
    <ProfilePreviewContext value={{ tier, setTier }}>
      {children}
    </ProfilePreviewContext>
  );
}

export function useProfilePreview() {
  const { tier } = useContext(ProfilePreviewContext);
  return { tier, isPreview: isProfilePreview(tier) };
}

const OPTIONS = (
  Object.entries(PROFILE_PREVIEW_TIER_LABELS) as [ProfilePreviewTier, string][]
).map(([value, label]) => ({ value, label }));

export function ProfilePreviewSwitcher() {
  const { tier, setTier } = useContext(ProfilePreviewContext);
  return (
    <PillToggle
      compact
      ariaLabel="Profil-Vorschau: Ansicht wählen"
      options={OPTIONS}
      value={tier}
      onChange={setTier}
    />
  );
}

/** Blendet Bereiche aus, die nur die Inhaber:in sieht (Stammdaten, Bank,
 * Aktions-Panels, …) — in jeder Vorschau-Stufe außer „Meine". */
export function OwnerOnly({ children }: { children: ReactNode }) {
  const { isPreview } = useProfilePreview();
  return isPreview ? null : children;
}

/** Profilbild der Kopfzeile mit der Sichtbarkeit der gewählten Stufe. */
export function PreviewMeepleAvatar(
  props: React.ComponentProps<typeof MeepleAvatar> & {
    profilePictureVisibility: NonNullable<
      React.ComponentProps<typeof MeepleAvatar>["profilePictureVisibility"]
    >;
  },
) {
  const { tier } = useProfilePreview();
  return (
    <MeepleAvatar
      {...props}
      profilePictureUrl={
        isVisibleInPreview(tier, props.profilePictureVisibility)
          ? props.profilePictureUrl
          : null
      }
    />
  );
}
