# Estado del Proyecto — Ulular Sala de Ensayo

> Última actualización: 2026-12-05 · Rama: `main` · Repo: `https://github.com/RaelVega/Ulular`

---

## Stack Actual

| Capa | Tecnología | Estado |
|---|---|---|
| Framework | Next.js 15 (App Router) + TypeScript estricto | ✅ Activo |
| Estilos | Tailwind CSS v4 (tokens en `src/app/globals.css` vía `@theme`) | ✅ Activo |
| Base de datos | Supabase (Postgres + RLS) | 🔴 Sin configurar (usando `localStorage`) |
| Auth | Supabase Auth + Google OAuth | 🟡 Modo demo local (selector de cuentas + PIN) |
| Calendar | Google Calendar API (Service Account) | 🟡 Modo simulado (`sim-ul-...`) |
| Hosting | Vercel | 🔴 Sin deploy |
| Tests | Vitest (21 tests / 6 suites passing) · Playwright (pendiente) | 🟡 Unitarios al 100% |

---

## Configuración de Pruebas Activa (`.env.local`)

- **WhatsApp pruebas Rael:** `524425628121` (producción sala: `524424067325`)
- **Google Calendar pruebas:** `raelvega33@gmail.com`

---

## Lo que está Completado

### UI / Frontend
- **Header (`src/components/site/Header.tsx`):** Logo oculto en el hero y visible al hacer scroll; botón "Reserva tu ensayo" en la derecha del header después del scroll; menú pantalla completa con `<Rings />` y link a `/#resenas`.
- **Botones flotantes:**
  - Desktop (`WhatsAppFloat.tsx`): botón circular de WhatsApp abajo-derecha.
  - Móvil (`MobileBar.tsx`): botones 100% flotantes sin barra negra de fondo; "Reserva tu ensayo" aparece al pasar el `#hero-cta-anchor` y WhatsApp siempre visible.
- **Visor 360° (`Room360Viewer.tsx`):** Imagen HD (`public/brand/sala-360-hd.jpg`) + botón a YouTube (`https://www.youtube.com/watch?v=4qX6-GEswH8`), sin iframe.
- **Catálogo Backline (`BacklineCatalog.tsx`):** Solo fotos limpias en `public/backline/clean/`.
- **Favicons adaptables (`src/app/layout.tsx`):** `favicon-dark-lines.png` y `favicon-light-lines.png` según `prefers-color-scheme`.
- **ThemeToggle & Button:** Sincronización en tiempo real entre header y footer (`ulular-theme-updated`) y CTA con halo luminoso.

### Reseñas de Google Maps
- `src/lib/reviews-store.ts`, `src/app/api/reviews/google/route.ts`, `src/components/site/GoogleReviewsSection.tsx`.
- Actualmente usa **6 reseñas ficticias (placeholder)** en modo `"curated"` hasta conectar `GOOGLE_MAPS_API_KEY` o cargar las reseñas reales.

### Roles y Auth Admin
- Roles definidos en `src/lib/supabase/types.ts`: `developer | superadmin | admin`.
- Staff por defecto:
  - `raelvega33@gmail.com` → `developer`
  - `ulularsaladeensayo@gmail.com` → `superadmin`
  - `staff.ulular@gmail.com` → `admin` (solo lectura en ajustes, no gestiona staff ni reseñas, sí eventos y reservas)
- Migración SQL lista en `supabase/migrations/0002_staff_roles.sql`.

---

## Bloqueantes y Pendientes Priorizados

### 🔴 Alta Prioridad

1. **Google Calendar Real (Service Account)**
   - Crear proyecto en Google Cloud Console y habilitar **Google Calendar API**.
   - Crear Service Account y descargar JSON.
   - Compartir el calendario de `raelvega33@gmail.com` con el email de la Service Account (permiso *"Hacer cambios en eventos"*).
   - Agregar `GOOGLE_SERVICE_ACCOUNT_EMAIL` y `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` en `.env.local`.

2. **Reseñas Reales de Google Maps**
   - Opción A: Habilitar Places API (New) en Google Cloud y agregar `GOOGLE_MAPS_API_KEY` en `.env.local`.
   - Opción B: Reemplazar manualmente `DEFAULT_GOOGLE_REVIEWS` en `src/lib/reviews-store.ts` con las reseñas reales de `https://share.google/cNvsrMu7Aymr1UVTx`.

3. **Supabase + Auth Google Real**
   - Crear proyecto en `supabase.com` y copiar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` a `.env.local`.
   - Ejecutar `supabase/migrations/0001_ulular_schema.sql` y `0002_staff_roles.sql`.
   - Habilitar Google OAuth en Supabase Auth Dashboard.

### 🟡 Media Prioridad

4. **Galería Manual de Coberturas** *(decisión confirmada: manual)*
   - Panel admin `/admin/coberturas` para subir fotos, título, fecha y descripción, reordenar y eliminar.
   - API route para subida a `/public/coberturas/` + store `coberturas-store.ts` + componente público `CoverageGallery.tsx`.

### 🟢 Baja Prioridad

5. **Revertir datos de pruebas a producción al terminar QA:**
   - WhatsApp: `524424067325` (en `src/lib/constants.ts` y `.env.local`).
   - Google Calendar: correo de la sala (en `src/lib/bookings-store.ts` y `.env.local`).
6. **Deploy a Vercel:** configurar todas las variables de entorno en Vercel Dashboard.
7. **Pruebas E2E con Playwright** y verificación de políticas RLS en Supabase.

---

## Cómo Iniciar el Servidor Local

```bash
# 1. Obtener IP actual (si necesitas probar desde celular en la misma red):
ipconfig getifaddr en0
# (Si cambió, agrégala en next.config.ts -> allowedDevOrigins)

# 2. Iniciar servidor:
node ./node_modules/next/dist/bin/next dev --turbopack -H 0.0.0.0 -p 3000
```

- Sitio público: `http://localhost:3000`
- Panel admin: `http://localhost:3000/admin`
- API Calendar: `http://localhost:3000/api/calendar`
- API Reseñas: `http://localhost:3000/api/reviews/google`
