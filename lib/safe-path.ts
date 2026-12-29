/** Origine fictive : sert uniquement à résoudre un chemin comme le ferait un navigateur. */
const BASE = "http://internal.invalid";

/**
 * Chemin de redirection interne, ou `fallback` si la valeur peut mener hors du site.
 * On résout l'URL comme le navigateur au lieu de tester des préfixes : « /\evil.com » ou « /<tab>/evil.com »
 * commencent bien par un seul « / », mais ouvrent evil.com.
 */
export function safeInternalPath(value: unknown, fallback = "/compte"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return fallback;
  }
  // « /a/..//evil.com » reste sur la même origine, mais se normalise en « //evil.com ».
  if (url.origin !== BASE || url.pathname.startsWith("//")) return fallback;
  return url.pathname + url.search + url.hash;
}
