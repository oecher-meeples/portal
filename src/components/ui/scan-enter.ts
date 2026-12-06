import type { KeyboardEvent } from "react";
import { flushSync } from "react-dom";

/**
 * Enter in einem Feld, in das auch ein Handscanner tippt: übernimmt den Text
 * und markiert danach den Feldinhalt, damit der nächste Scan ihn ersetzt,
 * statt sich anzuhängen. Verhindert das Absenden eines umgebenden Formulars.
 */
export function handleScanEnter(
  event: KeyboardEvent<HTMLInputElement>,
  apply: (text: string) => void,
) {
  if (event.key !== "Enter") return;
  event.preventDefault();
  const input = event.currentTarget;
  flushSync(() => apply(input.value));
  input.select();
}
