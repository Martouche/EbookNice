"use server";

import { revalidatePath } from "next/cache";
import { getUserClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export async function toggleFavorite(placeId: string, favorite: boolean) {
  if (!isUuid(placeId)) return { error: "INVALID_INPUT" as const };
  const { supabase, user } = await getUserClient();
  if (!user) return { error: "AUTH_REQUIRED" as const };

  const { error } = favorite
    ? await supabase.from("favorites").upsert({ user_id: user.id, place_id: placeId })
    : await supabase.from("favorites").delete().eq("user_id", user.id).eq("place_id", placeId);

  if (error) {
    console.error("[favoris] enregistrement :", error.message);
    return { error: "SAVE_FAILED" as const };
  }
  revalidatePath("/favoris");
  return { ok: true as const };
}
