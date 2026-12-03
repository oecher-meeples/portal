"use server";

import { revalidatePath } from "next/cache";
import { requireActionPermission } from "@/lib/auth/action-guards";
import {
  createLanguage as createLanguageRecord,
  deleteLanguage as deleteLanguageRecord,
  listLanguages,
  renameLanguage as renameLanguageRecord,
} from "@/lib/members/languages";

function revalidateLanguagePaths() {
  // Auswahl im Profil + Anzeige bei den Erklärbären.
  revalidatePath("/admin/einstellungen");
  revalidatePath("/profil");
  revalidatePath("/erklaerbaeren");
}

export async function loadLanguages() {
  await requireActionPermission("members:manage");
  return listLanguages();
}

export async function createLanguage(name: string) {
  await requireActionPermission("members:manage");

  const result = await createLanguageRecord(name);
  if ("error" in result) return result;

  revalidateLanguagePaths();
  return { success: true as const };
}

export async function renameLanguage(id: string, name: string) {
  await requireActionPermission("members:manage");

  const result = await renameLanguageRecord(id, name);
  if ("error" in result) return result;

  revalidateLanguagePaths();
  return { success: true as const };
}

export async function deleteLanguage(id: string) {
  await requireActionPermission("members:manage");

  await deleteLanguageRecord(id);
  revalidateLanguagePaths();
  return { success: true as const };
}
