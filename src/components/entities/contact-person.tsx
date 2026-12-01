import { ContactDialog } from "@/components/entities/contact-dialog";
import type { ContactPerson } from "@/lib/members/recorded-by";

/** Beschrifteter Name, der den Kontaktdialog öffnet — ohne Kontaktdaten
 * reiner Text (#854, #859). */
export function ContactPersonLine({
  label,
  person,
}: {
  label: string;
  person: ContactPerson;
}) {
  return (
    <span className="text-muted-foreground text-xs">
      {label}{" "}
      {person.contact ? (
        <ContactDialog name={person.name} meeple={person.contact} />
      ) : (
        person.name
      )}
    </span>
  );
}
