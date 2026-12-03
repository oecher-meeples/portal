"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { getYoutubeEmbedUrl } from "@/lib/utils/youtube";
import {
  useYoutubeConsent,
  writeYoutubeConsent,
} from "@/lib/utils/youtube-consent";

/** Renders the game's Erklärvideo as an embedded YouTube player, falling back
 * to a link. Der Player lädt erst nach Einwilligung (#568). */
export function ExplainerVideo({ url }: { url: string }) {
  const embedUrl = getYoutubeEmbedUrl(url);

  if (!embedUrl) {
    return <VideoLink url={url}>Erklärvideo ansehen</VideoLink>;
  }

  // `key`: der Klick gilt für genau dieses Video, nicht für das nächste, das
  // an derselben Stelle gerendert wird.
  return <ConsentedPlayer key={embedUrl} url={url} embedUrl={embedUrl} />;
}

function ConsentedPlayer({ url, embedUrl }: { url: string; embedUrl: string }) {
  const stored = useYoutubeConsent();
  const [clicked, setClicked] = useState(false);
  const [remember, setRemember] = useState(false);

  if (!clicked && !stored) {
    return (
      <div className="bg-muted flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-lg border p-4 text-center text-sm">
        <p>Beim Abspielen werden Daten an YouTube (Google) übertragen.</p>
        <Button
          onClick={() => {
            if (remember) writeYoutubeConsent(true);
            setClicked(true);
          }}
        >
          YouTube laden
        </Button>
        <ConsentCheckbox checked={remember} onChange={setRemember}>
          Entscheidung merken
        </ConsentCheckbox>
        <VideoLink url={url}>Video auf YouTube ansehen</VideoLink>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="aspect-video w-full overflow-hidden rounded-lg border">
        <iframe
          src={embedUrl}
          title="Erklärvideo"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="h-full w-full"
        />
      </div>
      <ConsentCheckbox
        checked={stored}
        onChange={(checked) => {
          // Widerruf wirkt ab dem nächsten Aufruf: das laufende Video bleibt.
          setClicked(true);
          writeYoutubeConsent(checked);
        }}
      >
        YouTube immer laden
      </ConsentCheckbox>
    </div>
  );
}

function ConsentCheckbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="size-4 shrink-0"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {children}
    </label>
  );
}

function VideoLink({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="link-brand text-sm"
    >
      {children}
    </a>
  );
}
