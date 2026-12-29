# PROJECT_DOCS : Nice & Côte d'Azur, Le Guide des Locaux

Référence technique du projet, pour un développeur ou une IA qui le découvre. Dernière mise à jour : 29/12/2026.

## 1. Vue d'ensemble

**But.** Guide interactif bilingue (français / anglais) des lieux de Nice et de la Côte d'Azur : fiches illustrées, carte,
filtres, itinéraire express, carnet de favoris partageable et back-office. Production : <https://nice-guide.app>.

| Domaine | Technologie (version installée) |
| --- | --- |
| Framework | Next.js 15.5.31 (App Router, Server Actions), React 19.3, TypeScript 5.9 `strict` |
| Données | Supabase : Postgres + RLS, Auth (mot de passe, lien magique, Google), Storage |
| Interface | Tailwind CSS 4.3, motion 14, vaul (drawer), embla (carrousels), lucide (icônes), next-themes |
| Carte | MapLibre GL 6.11, supercluster 8, fonds CARTO sans clé |
| Images | next/image, sharp 0.35 (images de partage et scripts) |
| Hébergement | Vercel (déploiement à chaque push sur `main`), Vercel Web Analytics |

**Prérequis.** Node.js 20.12 ou plus (développé sous 24), npm, un projet Supabase.

**Variables d'environnement** (`.env.local`, modèle dans `.env.example`)

| Variable | Où | Rôle |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | local + Vercel | URL du projet ; sert aussi à construire la CSP |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | local + Vercel | Clé publique : la sécurité repose sur la RLS |
| `NEXT_PUBLIC_SITE_URL` | local + Vercel | Domaine : liens canoniques, sitemap, emails. Lue au build : redéployer après changement |
| `SUPABASE_SERVICE_ROLE_KEY` | **local uniquement** | Scripts photos. Contourne la RLS : jamais sur Vercel, ni commitée, ni en `NEXT_PUBLIC_` |

## 2. Arborescence

```text
app/                         Pages (routes) et Server Actions
  layout.tsx                 Cadre commun : langue, thème, favoris, navigation, service worker, statistiques
  page.tsx                   Accueil : vidéo, météo, envies par catégorie, itinéraire express, coups de cœur
  error.tsx, not-found.tsx   Panne passagère / page introuvable
  explorer/                  Recherche, filtres (état dans l'URL), vue liste ou carte
  lieux/[slug]/              Fiche d'un lieu + opengraph-image.tsx (image de partage JPEG)
  chapitres/[slug]/          Chapitre éditorial
  favoris/, compte/          Pages personnelles (connexion requise)
  carnet/[id]/               Itinéraire partagé (public ou auteur, via RLS ; non indexé)
  connexion/, mot-de-passe-oublie/, nouveau-mot-de-passe/   Authentification
  auth/callback/route.ts     Retour des emails et de Google : ouvre la session
  admin/                     Back-office (rôle ADMIN) : lieux, ordre, chapitres
  confidentialite/           Politique de confidentialité FR / EN
  actions/                   Server Actions : admin, auth, favorites, itineraries
  sitemap.ts, robots.ts, manifest.ts, globals.css
components/                  Composants React
  ui/                        Briques de base (bouton, champ, badge, drawer…)
  admin/, auth/, carnet/, explorer/, home/, map/, place/   Un dossier par domaine
  link.tsx                   Lien interne qui ajoute la langue : à utiliser à la place de next/link
  favorites-provider.tsx     État des favoris (mise à jour optimiste)
lib/                         Logique sans interface
  data.ts                    Toutes les lectures en base (serveur), traduites selon la langue
  admin-auth.ts              requireAdmin() : obligatoire en tête de chaque action admin
  safe-path.ts               safeInternalPath() : redirections internes uniquement
  validation.ts              Validation des entrées (UUID, listes, URL du Storage)
  use-form-action.ts         Formulaire qui garde la saisie en cas d'erreur
  images-server.ts           Conversions d'images côté serveur (sharp)
  supabase/                  Clients navigateur, serveur, middleware
  i18n/                      Langues : config, dictionnaires, contenu
  storage.ts                 Envoi de fichiers depuis l'admin
  constants, filters, geo, gpx, itinerary, motion-tokens, site, types, utils, weather…
middleware.ts                Langue de l'URL, session, protection des pages privées
next.config.ts               En-têtes de sécurité (dont CSP), images autorisées, redirections
public/                      sw.js (hors ligne), offline.html, icônes, vidéos ; maplibre/ est généré
scripts/                     copy-maplibre-worker (postinstall), optimize-photos, restore-photos
supabase/
  schema.sql                 Schéma pour une nouvelle base
  migrations/                002 à 007 : à exécuter à la main, dans l'ordre
  email-templates/           6 modèles à coller dans Supabase Auth
  photo-snapshots/           Sauvegardes utilisées par restore-photos : ne pas supprimer
tests/                       Tests unitaires (node:test)
backups/                     Photos locales, hors git
```

## 3. Architecture et flux de données

```text
Navigateur ─► middleware ─► Server Component ─► lib/data.ts ─► Supabase (RLS)
    │         langue + session                                     ▲
    ├─► Server Action (validation, droits) ────────────────────────┤
    └─► Supabase direct : connexion Google / lien magique, envoi de fichiers admin
```

- **Lecture.** Les pages appellent `lib/data.ts`. Une liste en échec est vide et tracée (`[data] …`) ; une fiche unique en échec
  lève une erreur affichée par `app/error.tsx`. `getUserClient()` est mémorisé : une seule vérification de session par rendu.
- **Écriture.** Uniquement par `app/actions/*`. Chaque action valide ses entrées, vérifie l'utilisateur, renvoie `{ error }` ou
  lève une erreur, puis appelle `revalidatePath`.
- **Langue.** `/en/…` est réécrit vers la même page avec l'en-tête `x-locale: en`. Champs `*_en` vides : repli sur le français.
- **Cache.** Pages dynamiques, sans cache serveur. Le service worker garde pages, fichiers et photos pour le hors-ligne, jamais
  `/admin` ni `/auth`.

**Tables du guide**

| Table | Contenu | Accès |
| --- | --- | --- |
| `profiles` | Compte et rôle `USER` / `ADMIN` | Soi-même, admin ; le rôle n'est pas modifiable par l'API |
| `places`, `chapters`, `categories` | Contenu éditorial | Lecture publique, écriture admin |
| `favorites` | Favoris | Strictement privé |
| `custom_itineraries` | Carnets | Auteur ; lecture publique si `is_public` |

Buckets publics `places-images` et `gpx-tracks` : lecture par URL, écriture et listage réservés à l'admin (listage : migration 007).

**Couches de sécurité**

1. RLS Supabase : dernière barrière, valable même si l'application est contournée.
2. `requireAdmin()` dans chaque action admin, et contrôle dans `app/admin/layout.tsx`.
3. Validation des entrées (`lib/validation.ts`) et redirections internes seulement (`lib/safe-path.ts`).
4. En-têtes HTTP : CSP, anti-iframe, nosniff, Referrer-Policy, Permissions-Policy. HSTS est ajouté par Vercel.
5. CSRF : contrôle d'origine intégré aux Server Actions, cookies `SameSite=Lax`.

## 4. Installation et commandes

```bash
npm install                 # copie aussi le worker MapLibre dans public/maplibre/
cp .env.example .env.local  # puis renseigner les clés
```

Nouvelle base : exécuter `supabase/schema.sql` dans Supabase > SQL Editor, puis les migrations pour le contenu. Ajouter
`<site>/auth/callback` aux Redirect URLs. Premier administrateur, après inscription :

```sql
update public.profiles set role = 'ADMIN' where email = 'vous@exemple.com';
```

| Commande | Effet |
| --- | --- |
| `npm run dev` | Développement sur <http://localhost:3000> |
| `npm run typecheck` | Vérification TypeScript |
| `npm test` | Tests unitaires |
| `npm run build` puis `npm start` | Version de production en local |
| `npm audit` | Vulnérabilités connues des dépendances |
| `npm run optimize:photos` (`-- --apply`) | Renomme et compresse les photos (simulation par défaut) |

**Déployer.** Lancer `typecheck`, `test` et `build`, exécuter la migration éventuelle dans Supabase, puis pousser sur `main`.

## 5. Conventions et points de vigilance

- **Base partagée avec le site vitrine.** Ne jamais toucher `admin_emails`, `services`, `projects`, `contact_messages` ni
  `public.is_admin()`. Tout nouvel objet SQL global du guide porte le préfixe `guide_`.
- **Migrations** : numérotées, idempotentes, exécutées à la main. Reporter aussi tout changement de structure dans `schema.sql`.
- **CSP** : tout nouveau service externe doit être ajouté dans `next.config.ts`, sinon le navigateur le bloque.
- **Redirections** : tout paramètre `next` passe par `safeInternalPath()`. Ne pas tester les préfixes à la main.
- **Server Actions** : ce sont des points d'entrée publics. Valider les types à l'exécution, ne jamais ignorer `error`.
- **Formulaires** : `useFormAction` plutôt que `useActionState`, sinon React vide les champs après une erreur.
- **Liens** : `@/components/link` dans le guide, `next/link` dans l'admin (français uniquement).
- **Textes** : dans `lib/i18n/dictionaries.ts`, en français et en anglais (vérifié par TypeScript).
- **Images** : uniquement Supabase Storage ; next/image refuse tout autre hôte. next/og ne lit pas le WebP.
- **`places.is_free`** est une colonne calculée : ne jamais l'écrire.
- **Animations** : valeurs de `lib/motion-tokens.ts`. Rayons et couleurs : règles en tête de `globals.css`.
- **`public/sw.js`** : incrémenter `VERSION` si la stratégie de cache ou `offline.html` change.
- **`overrides` de `package.json`** : force un `postcss` corrigé dans Next. À retirer quand Next l'embarquera.
- **Statut HTTP** : avec `loading.tsx`, une fiche introuvable ou en panne répond 200 (envoi déjà commencé). Next ajoute `noindex`
  aux pages introuvables.
- **ESLint** n'est pas configuré : `next lint` ouvre une invite interactive.

## 6. Journal des modifications et roadmap

### 29/12/2026 : audit de sécurité et de qualité

- **[CRITIQUE] corrigé** : Next.js 15.5.26 → 15.5.31, `postcss`, `source-map-js`, `semver` (`npm audit` : 0 vulnérabilité).
- **[CRITIQUE] corrigé** : redirection ouverte après connexion (`/\evil.com`), centralisée dans `lib/safe-path.ts`.
- **[MAJEUR] corrigé** : en-têtes de sécurité et CSP ; validation des Server Actions ; erreurs de base et d'actions rendues visibles ;
  carnet partagé qui pouvait être écrasé par une liste vide ; couverture de chapitre externe qui faisait planter la page ;
  saisie perdue après une erreur ; image de partage noire (WebP), désormais en JPEG ; `schema.sql` complété.
- **[MAJEUR] à appliquer dans Supabase** : `007_securite.sql` (listage du Storage réservé à l'admin, limites de taille).
- **[MINEUR] corrigé** : `sharp` déclaré, calcul de distance unique, cache hors ligne limité, moins d'appels d'authentification,
  carnets non indexés, premiers tests unitaires.

### Historique

- 23/11/2026 : thème clair par défaut. 18/11 : positions GPS alignées sur Google Maps. 14/11 : domaine nice-guide.app.
- 10/2026 : bilingue, PWA hors ligne, référencement, refonte éditoriale, optimisation des photos, nouvelles activités.
- 09/2026 : création du guide.

### Roadmap (à valider avant développement)

- [ ] Suppression du compte par l'utilisateur (RGPD).
- [ ] Carnets publics lisibles seulement par lien : l'API permet aujourd'hui de tous les lister, avec l'identifiant de l'auteur.
- [ ] CSP avec nonce, pour retirer `'unsafe-inline'` des scripts.
- [ ] Intégration continue (typecheck, tests, build, audit) et mises à jour automatiques des dépendances.
- [ ] Passage à Next.js 16.
- [ ] Pastille « Ouvert maintenant » (horaires à fournir).
