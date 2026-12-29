"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import type { BestTime } from "@/lib/types";
import { slugify } from "@/lib/utils";
import { isStorageUrl, isUuid } from "@/lib/validation";

export interface FormState {
  error?: string;
  /** Horodatage du dernier enregistrement réussi (confirmation affichée). */
  savedAt?: number;
}

const NOT_STORAGE = "Seuls les fichiers de Supabase Storage sont acceptés";
const INVALID_ID: FormState = { error: "Identifiant invalide." };

const BEST_TIMES: BestTime[] = ["SUNSET", "MORNING", "AFTERNOON", "NIGHT", "ANYTIME"];

const text = (fd: FormData, key: string) => {
  const value = String(fd.get(key) ?? "").trim();
  return value || null;
};

const jsonArray = (fd: FormData, key: string): string[] => {
  try {
    const parsed = JSON.parse(String(fd.get(key) ?? "[]"));
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string" && v.length > 0) : [];
  } catch {
    return [];
  }
};

export async function savePlace(_: FormState, fd: FormData): Promise<FormState> {
  const supabase = await requireAdmin();
  const id = text(fd, "id");
  const title = text(fd, "title");
  const lat = Number(fd.get("lat"));
  const lng = Number(fd.get("lng"));
  const priceLevel = Number(fd.get("price_level"));
  const bestTime = String(fd.get("best_time_to_visit")) as BestTime;

  if (!title) return { error: "Le titre est obligatoire." };
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { error: "Cliquez sur la carte pour placer le spot." };
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return { error: "Latitude ou longitude hors limites." };
  if (!Number.isInteger(priceLevel) || priceLevel < 0 || priceLevel > 4) return { error: "Niveau de prix invalide." };
  if (id && !isUuid(id)) return INVALID_ID;
  const slug = slugify(text(fd, "slug") ?? title);
  if (!slug) return { error: "Le slug doit contenir au moins une lettre ou un chiffre." };
  const images = jsonArray(fd, "images");
  const audioUrl = text(fd, "audio_tip_url");
  const gpxUrl = text(fd, "gpx_url");
  if (![...images, audioUrl, gpxUrl].every((url) => !url || isStorageUrl(url))) return { error: `${NOT_STORAGE} (photos, audio, GPX).` };

  const payload = {
    title,
    slug,
    description: text(fd, "description"),
    title_en: text(fd, "title_en"),
    description_en: text(fd, "description_en"),
    local_tip_en: text(fd, "local_tip_en"),
    chapter_id: text(fd, "chapter_id"),
    category_id: text(fd, "category_id"),
    address: text(fd, "address"),
    city: text(fd, "city") ?? "Nice",
    lat,
    lng,
    price_level: priceLevel,
    local_tip: text(fd, "local_tip"),
    audio_tip_url: audioUrl,
    gpx_url: gpxUrl,
    images,
    tags: jsonArray(fd, "tags"),
    best_time_to_visit: BEST_TIMES.includes(bestTime) ? bestTime : "ANYTIME",
    is_featured: fd.get("is_featured") === "on",
  };

  const { error } = id
    ? await supabase.from("places").update(payload).eq("id", id)
    : await supabase.from("places").insert(payload);

  if (error) {
    if (error.code === "23505") return { error: "Ce slug est déjà utilisé par un autre spot." };
    if (error.code === "PGRST204" || error.code === "42703") return { error: "Colonnes anglaises absentes : exécutez supabase/migrations/004_english.sql." };
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  redirect("/admin");
}

export async function deletePlace(id: string): Promise<FormState> {
  const supabase = await requireAdmin();
  if (!isUuid(id)) return INVALID_ID;
  const { error } = await supabase.from("places").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return {};
}

export async function saveChapter(_: FormState, fd: FormData): Promise<FormState> {
  const supabase = await requireAdmin();
  const id = text(fd, "id");
  const title = text(fd, "title");
  if (!title) return { error: "Le titre est obligatoire." };
  if (id && !isUuid(id)) return INVALID_ID;
  const slug = slugify(text(fd, "slug") ?? title);
  if (!slug) return { error: "Le slug doit contenir au moins une lettre ou un chiffre." };
  // Une image d'un autre site ferait planter la page du chapitre (hôte refusé par next/image).
  const coverImage = text(fd, "cover_image");
  if (coverImage && !isStorageUrl(coverImage)) return { error: `${NOT_STORAGE} (image de couverture).` };

  const payload = {
    title,
    slug,
    description: text(fd, "description"),
    title_en: text(fd, "title_en"),
    description_en: text(fd, "description_en"),
    cover_image: coverImage,
    order_index: Number(fd.get("order_index")) || 0,
  };

  const { error } = id
    ? await supabase.from("chapters").update(payload).eq("id", id)
    : await supabase.from("chapters").insert(payload);
  if (error) return { error: error.code === "23505" ? "Ce slug est déjà utilisé par un autre chapitre." : error.message };
  revalidatePath("/", "layout");
  return { savedAt: Date.now() };
}

export async function deleteChapter(id: string): Promise<FormState> {
  const supabase = await requireAdmin();
  if (!isUuid(id)) return INVALID_ID;
  const { error } = await supabase.from("chapters").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return {};
}

/** Enregistre l'ordre d'une liste de spots (index × 10 : laisse de la place pour des insertions). */
export async function reorderPlaces(orderedIds: string[]): Promise<FormState> {
  const supabase = await requireAdmin();
  if (!Array.isArray(orderedIds) || !orderedIds.every(isUuid)) return INVALID_ID;
  const results = await Promise.all(
    orderedIds.map((id, index) => supabase.from("places").update({ sort_order: (index + 1) * 10 }).eq("id", id)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) {
    return {
      error:
        failed.error.code === "42703" || failed.error.code === "PGRST204"
          ? "Colonne sort_order absente : exécutez supabase/migrations/003_ordre_et_nouvelles_adresses.sql."
          : failed.error.message,
    };
  }
  revalidatePath("/", "layout");
  return {};
}

export async function setPlaceFeatured(id: string, featured: boolean): Promise<FormState> {
  const supabase = await requireAdmin();
  if (!isUuid(id)) return INVALID_ID;
  const { error } = await supabase.from("places").update({ is_featured: featured === true }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return {};
}
