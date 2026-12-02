import { Fragment } from "react";
import { splitLinks } from "@/lib/utils/linkify";

/** Reiner Text, in dem `http`/`https`-Adressen anklickbar sind (#1007).
 * Links öffnen in neuem Tab. `relative z-10` plus `pointer-events-auto`: in
 * Karten liegt oft ein Link über der ganzen Karte bzw. ist der Textbereich
 * nicht klickbar. */
export function LinkifiedText({ text }: { text: string }) {
  return splitLinks(text).map((part, index) =>
    part.type === "link" ? (
      <a
        key={index}
        href={part.value}
        target="_blank"
        rel="noopener noreferrer"
        className="link-brand pointer-events-auto relative z-10 break-all"
      >
        {part.value}
      </a>
    ) : (
      <Fragment key={index}>{part.value}</Fragment>
    ),
  );
}
