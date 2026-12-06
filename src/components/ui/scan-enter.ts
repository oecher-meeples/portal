import type { KeyboardEvent } from "react";
import { flushSync } from "react-dom";

/**
 * Enter in einem Feld, in das auch ein Handscanner tippt: übernimmt den Text
 * und markiert danach den Feldinhalt, damit der nächste Scan ihn ersetzt,
 * statt sich anzuhängen. Verhindert das Absenden eines umgebenden Formulars.
 *
 * Mit `clear: true` (für ungesteuerte Felder in Serienscans) wird der Text
 * getrimmt, eine leere Eingabe ignoriert und das Feld danach geleert.
 */
export function handleScanEnter(
  event: KeyboardEvent<HTMLInputElement>,
  apply: (text: string) => void,
  options: { clear?: boolean } = {},
) {
  if (event.key !== "Enter") return;
  event.preventDefault();
  const input = event.currentTarget;
  if (options.clear) {
    const text = input.value.trim();
    input.value = "";
    if (text) apply(text);
    return;
  }
  flushSync(() => apply(input.value));
  input.select();
}
