"use server";

import { revalidatePath } from "next/cache";
import { FAVORITES_TITLE } from "@/lib/constants";
import { getUserClient } from "@/lib/supabase/server";
import { MAX_ITINERARY_PLACES, MAX_TITLE_LENGTH, isUuid, parseUuidList } from "@/lib/validation";

/** Le détail technique reste dans les journaux ; le client ne reçoit qu'un code. */
function failure(context: string, error: { message: string }) {
  console.error(`[carnets] ${context} :`, error.message);
  return { error: "SAVE_FAILED" as const };
}

export async function createItinerary(input: { title: string; placeIds: string[]; isPublic: boolean }) {
  const placeIds = parseUuidList(input?.placeIds, MAX_ITINERARY_PLACES);
  if (!placeIds?.length || typeof input.title !== "string") return { error: "INVALID_INPUT" as const };

  const { supabase, user } = await getUserClient();
  if (!user) return { error: "AUTH_REQUIRED" as const };

  const title = input.title.trim().slice(0, MAX_TITLE_LENGTH) || "Mon itinéraire";
  const { data, error } = await supabase
    .from("custom_itineraries")
    .insert({ user_id: user.id, title, place_ids: placeIds, is_public: input.isPublic === true })
    .select("id")
    .single();

  if (error) return failure("création", error);
  revalidatePath("/compte");
  return { id: data.id as string };
}

/** Publie (ou met à jour) le carnet de favoris sous forme d'itinéraire public partageable. */
export async function shareFavorites() {
  const { supabase, user } = await getUserClient();
  if (!user) return { error: "AUTH_REQUIRED" as const };

  const { data: favorites, error: readError } = await supabase
    .from("favorites")
    .select("place_id")
    .eq("user_id", user.id)
    .order("created_at")
    .limit(MAX_ITINERARY_PLACES);
  // Sans cet arrêt, une lecture en échec remplacerait le carnet déjà partagé par une liste vide.
  if (readError) return failure("lecture des favoris", readError);
  const placeIds = favorites.map((f: { place_id: string }) => f.place_id);

  // Le plus ancien : c'est son lien qui a été partagé (`maybeSingle` seul échoue s'il existe un doublon).
  const { data: existing, error: findError } = await supabase
    .from("custom_itineraries")
    .select("id")
    .eq("user_id", user.id)
    .eq("title", FAVORITES_TITLE)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (findError) return failure("recherche du carnet partagé", findError);

  const table = supabase.from("custom_itineraries");
  const { data, error } = await (existing
    ? table.update({ place_ids: placeIds, is_public: true }).eq("id", existing.id)
    : table.insert({ user_id: user.id, title: FAVORITES_TITLE, place_ids: placeIds, is_public: true })
  )
    .select("id")
    .single();

  if (error) return failure("publication", error);
  revalidatePath("/compte");
  return { id: data.id as string };
}

/** Actions de formulaire (/compte) : un échec est levé, et affiché par app/error.tsx, plutôt que passé sous silence. */
export async function setItineraryVisibility(id: string, isPublic: boolean) {
  const { supabase, user } = await getUserClient();
  if (!user || !isUuid(id)) return;
  const { error } = await supabase
    .from("custom_itineraries")
    .update({ is_public: isPublic === true })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) throw new Error(`Visibilité du carnet : ${error.message}`);
  revalidatePath("/compte");
  revalidatePath(`/carnet/${id}`);
}

export async function deleteItinerary(id: string) {
  const { supabase, user } = await getUserClient();
  if (!user || !isUuid(id)) return;
  const { error } = await supabase.from("custom_itineraries").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(`Suppression du carnet : ${error.message}`);
  revalidatePath("/compte");
}
