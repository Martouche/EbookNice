import "server-only";
import { cache } from "react";
import { localizeCategory, localizeChapter, localizePlace } from "@/lib/i18n/content";
import { getLocale } from "@/lib/i18n/server";
import { createClient, getUserClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";
import type { Category, Chapter, CustomItinerary, PlaceWithRelations, Profile } from "@/lib/types";

// chapters(*) plutôt qu'une liste de colonnes : title_en n'existe qu'après la migration 004.
const PLACE_SELECT = "*, category:categories(*), chapter:chapters(*)";

// Listes : vides si la base ne répond pas (le guide reste navigable), mais l'erreur est tracée dans les journaux.
function logged(context: string, error: { message: string } | null) {
  if (error) console.error(`[data] ${context} :`, error.message);
}

// Fiche unique : une panne affiche app/error.tsx, jamais « introuvable » (balise noindex : Google retirerait la page).
function assertOk(context: string, error: { message: string } | null) {
  if (error) throw new Error(`[data] ${context} : ${error.message}`);
}

// Contenu localisé selon la langue du visiteur ; { raw: true } pour l'admin (données d'origine).
interface ReadOptions {
  raw?: boolean;
}

export async function getChapters(options: ReadOptions = {}): Promise<Chapter[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("chapters").select("*").order("order_index");
  logged("chapitres", error);
  const chapters = (data as Chapter[] | null) ?? [];
  if (options.raw) return chapters;
  const locale = await getLocale();
  return chapters.map((c) => localizeChapter(c, locale));
}

// cache() : dédoublonne l'appel entre generateMetadata, opengraph-image et la page.
export const getChapterBySlug = cache(async (slug: string): Promise<Chapter | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("chapters").select("*").eq("slug", slug).maybeSingle();
  assertOk(`chapitre ${slug}`, error);
  return data ? localizeChapter(data as Chapter, await getLocale()) : null;
});

export async function getCategories(options: ReadOptions = {}): Promise<Category[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("categories").select("*").order("name");
  logged("catégories", error);
  const categories = (data as Category[] | null) ?? [];
  if (options.raw) return categories;
  const locale = await getLocale();
  return categories
    .map((c) => localizeCategory(c, locale))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}

export async function getPlaces(
  filter?: { chapterId?: string; ids?: string[] },
  options: ReadOptions = {},
): Promise<PlaceWithRelations[]> {
  const supabase = await createClient();
  if (filter?.ids?.length === 0) return [];
  const run = (orderColumn: "sort_order" | "is_featured") => {
    let query = supabase
      .from("places")
      .select(PLACE_SELECT)
      .order(orderColumn, { ascending: orderColumn === "sort_order" })
      .order("title");
    if (filter?.chapterId) query = query.eq("chapter_id", filter.chapterId);
    if (filter?.ids) query = query.in("id", filter.ids);
    return query;
  };
  // Ordre éditorial (/admin/ordre) ; repli sur « coups de cœur d'abord » tant que la migration 003 n'est pas passée.
  let { data, error } = await run("sort_order");
  if (error?.code === "42703") ({ data, error } = await run("is_featured"));
  logged("lieux", error);
  const places = (data as PlaceWithRelations[] | null) ?? [];
  if (options.raw) return places;
  const locale = await getLocale();
  return places.map((p) => localizePlace(p, locale));
}

export const getPlaceBySlug = cache(async (slug: string): Promise<PlaceWithRelations | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("places").select(PLACE_SELECT).eq("slug", slug).maybeSingle();
  assertOk(`lieu ${slug}`, error);
  return data ? localizePlace(data as PlaceWithRelations, await getLocale()) : null;
});

/** Admin : données d'origine (françaises + champs *_en), jamais localisées. */
export async function getPlaceById(id: string): Promise<PlaceWithRelations | null> {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("places").select(PLACE_SELECT).eq("id", id).maybeSingle();
  assertOk(`lieu ${id}`, error);
  return data as PlaceWithRelations | null;
}

export const getSession = cache(async (): Promise<{ user: { id: string; email?: string } | null; profile: Profile | null }> => {
  const { supabase, user } = await getUserClient();
  if (!user) return { user: null, profile: null };
  const { data: profile, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  logged("profil", error);
  return { user: { id: user.id, email: user.email }, profile: profile as Profile | null };
});

export const getFavoriteIds = cache(async (): Promise<string[]> => {
  const { supabase, user } = await getUserClient();
  if (!user) return [];
  const { data, error } = await supabase.from("favorites").select("place_id").eq("user_id", user.id).order("created_at");
  logged("favoris", error);
  return (data ?? []).map((f: { place_id: string }) => f.place_id);
});

export const getItinerary = cache(async (id: string): Promise<CustomItinerary | null> => {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("custom_itineraries").select("*").eq("id", id).maybeSingle();
  assertOk(`carnet ${id}`, error);
  return data as CustomItinerary | null;
});

export async function getMyItineraries(): Promise<CustomItinerary[]> {
  const { supabase, user } = await getUserClient();
  if (!user) return [];
  const { data, error } = await supabase
    .from("custom_itineraries")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  logged("carnets", error);
  return (data as CustomItinerary[] | null) ?? [];
}

/** Lieux dans l'ordre exact des identifiants fournis (favoris, étapes d'itinéraire). */
export async function getPlacesInOrder(ids: string[]): Promise<PlaceWithRelations[]> {
  const places = await getPlaces({ ids });
  const byId = new Map(places.map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id)).filter((p): p is PlaceWithRelations => !!p);
}
