import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "https://*.supabase.co";
/** Fonds de carte CARTO (styles, tuiles, polices, icônes) : voir components/map/map-styles.ts. */
const MAP_HOSTS = "https://*.cartocdn.com";

/**
 * Liste blanche de ce que les pages peuvent charger. Un nouveau service externe (analytics, police, carte…)
 * doit être ajouté ici, sinon le navigateur le bloque. `connect-src` couvre aussi les photos et tuiles
 * rechargées par le service worker. 'unsafe-inline' : scripts d'hydratation de Next et du thème, sans nonce.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabaseOrigin} ${MAP_HOSTS}`,
  `media-src 'self' blob: ${supabaseOrigin}`,
  `connect-src 'self' ${supabaseOrigin} ${MAP_HOSTS}${isDev ? " ws:" : ""}`,
  "font-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Géolocalisation réservée au guide (« Autour de moi ») ; caméra, micro et paiement jamais utilisés.
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" }],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Service worker : toujours revalidé, pour que les mises à jour du cache hors ligne arrivent vite.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      // Vidéos du hero : cache CDN + navigateur (noms non versionnés → 7 jours, revalidation en arrière-plan).
      {
        source: "/videos/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
    ];
  },
  async redirects() {
    return [{ source: "/places/:slug", destination: "/lieux/:slug", permanent: true }];
  },
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
