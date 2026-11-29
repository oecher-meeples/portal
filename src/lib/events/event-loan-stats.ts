/**
 * Grenze der 3-Minuten-Regel (#722/#723/#724): kürzere Ausleihen sind
 * Korrekturbuchungen, genau diese Dauer ist ein Erfassungsfehler.
 */
export const EVENT_LOAN_CORRECTION_THRESHOLD_MS = 3 * 60_000;
