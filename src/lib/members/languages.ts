import { prisma } from "@/lib/utils/prisma";

import {
  MAX_LANGUAGE_NAME_LENGTH,
  normalizeLanguageName,
} from "@/lib/members/language-name";

export type LanguageRow = { id: string; name: string; meepleCount: number };

function validateName(name: string): string | null {
  if (!name) return "Der Name darf nicht leer sein.";
  if (name.length > MAX_LANGUAGE_NAME_LENGTH) {
    return `Der Name darf höchstens ${MAX_LANGUAGE_NAME_LENGTH} Zeichen lang sein.`;
  }
  return null;
}

/** Alle Sprachen alphabetisch — Auswahlliste im Profil. */
export async function listLanguageNames(): Promise<string[]> {
  const rows = await prisma.language.findMany({
    orderBy: { name: "asc" },
    select: { name: true },
  });
  return rows.map((row) => row.name);
}

/** Admin-Liste inkl. Zahl der Meeple, die die Sprache angegeben haben. */
export async function listLanguages(): Promise<LanguageRow[]> {
  const rows = await prisma.language.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, _count: { select: { meeples: true } } },
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    meepleCount: row._count.meeples,
  }));
}

export async function getMeepleLanguageNames(
  meepleId: string,
): Promise<string[]> {
  const rows = await prisma.meepleLanguage.findMany({
    where: { meepleId },
    orderBy: { language: { name: "asc" } },
    select: { language: { select: { name: true } } },
  });
  return rows.map((row) => row.language.name);
}

async function findByName(name: string) {
  return prisma.language.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
    select: { id: true, name: true },
  });
}

export async function createLanguage(
  rawName: string,
): Promise<{ error: string } | { success: true; id: string }> {
  const name = normalizeLanguageName(rawName);
  const invalid = validateName(name);
  if (invalid) return { error: invalid };
  if (await findByName(name)) {
    return { error: `„${name}“ gibt es bereits.` };
  }
  const created = await prisma.language.create({ data: { name } });
  return { success: true, id: created.id };
}

export async function renameLanguage(
  id: string,
  rawName: string,
): Promise<{ error: string } | { success: true }> {
  const name = normalizeLanguageName(rawName);
  const invalid = validateName(name);
  if (invalid) return { error: invalid };
  const existing = await findByName(name);
  if (existing && existing.id !== id) {
    return { error: `„${name}“ gibt es bereits.` };
  }
  await prisma.language.update({ where: { id }, data: { name } });
  return { success: true };
}

/** Löscht die Sprache; `MeepleLanguage` fällt per Cascade mit weg. */
export async function deleteLanguage(id: string): Promise<void> {
  await prisma.language.deleteMany({ where: { id } });
}

/**
 * Setzt die gesprochenen Sprachen eines Meeples: bekannte Namen
 * (case-insensitiv) werden wiederverwendet, unbekannte als neue Sprache
 * angelegt und stehen danach allen zur Auswahl.
 */
export async function setMeepleLanguages(
  meepleId: string,
  rawNames: string[],
): Promise<{ error: string } | { success: true }> {
  const names: string[] = [];
  for (const raw of rawNames) {
    const name = normalizeLanguageName(raw);
    if (!name) continue;
    const invalid = validateName(name);
    if (invalid) return { error: invalid };
    if (!names.some((known) => known.toLowerCase() === name.toLowerCase())) {
      names.push(name);
    }
  }

  const languageIds: string[] = [];
  for (const name of names) {
    const existing = await findByName(name);
    languageIds.push(
      existing?.id ?? (await prisma.language.create({ data: { name } })).id,
    );
  }

  await prisma.$transaction([
    prisma.meepleLanguage.deleteMany({
      where: { meepleId, languageId: { notIn: languageIds } },
    }),
    prisma.meepleLanguage.createMany({
      data: languageIds.map((languageId) => ({ meepleId, languageId })),
      skipDuplicates: true,
    }),
  ]);
  return { success: true };
}
