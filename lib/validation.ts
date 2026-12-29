/** Validation des entrées des Server Actions : elles sont appelables par n'importe quel client HTTP, types TypeScript ou non. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

/** Étapes maximum d'un carnet (même limite en base : migration 007). */
export const MAX_ITINERARY_PLACES = 200;
export const MAX_TITLE_LENGTH = 120;

/** Liste d'identifiants valides et sans doublon, ou `null` si l'entrée est incorrecte. */
export function parseUuidList(value: unknown, max: number): string[] | null {
  if (!Array.isArray(value) || value.length > max || !value.every(isUuid)) return null;
  return [...new Set(value)];
}

/** Fichier public de notre Supabase Storage : seul hôte accepté par next/image (une autre URL ferait planter la page). */
export function isStorageUrl(value: string, supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL): boolean {
  if (!supabaseUrl) return false;
  try {
    const url = new URL(value);
    return url.origin === new URL(supabaseUrl).origin && url.pathname.startsWith("/storage/v1/object/public/");
  } catch {
    return false;
  }
}
