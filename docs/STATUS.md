# Estado del Proyecto — Ulular Sala de Ensayo

> Última actualización: 2026-12-23 · Rama: `main` · Repo: `https://github.com/RaelVega/Ulular`

---

## Stack Actual

| Capa | Tecnología | Estado |
|---|---|---|
| Framework | Next.js 16 (App Router, Turbopack) + TypeScript estricto · Zod 4 | ✅ En producción desde el 2026-12-23 (reserva, cancelación, panel y avisos push verificados en línea) |
| Estilos | Tailwind CSS v4 (tokens en `src/app/globals.css` vía `@theme`) | ✅ Activo |
| Base de datos | Supabase (Postgres + RLS + Realtime) | ✅ Proyecto `kzgczllofauwfbaypfjt`, migraciones 0001–0009 aplicadas. Sin variables → modo demo `localStorage` |
| Auth | Supabase Auth + Google OAuth | ✅ Funciona con `raelvega33@gmail.com` (app OAuth en modo Prueba); en modo demo: selector + PIN |
| Calendar | Google Calendar API (Service Account) | 🟡 Modo simulado (`sim-ul-...`) |
| Hosting | Vercel | 🟡 Versión de prueba en https://ulular.vercel.app (Hobby); falta hosting de producción |
| Tests | Vitest (104 tests / 17 suites) · E2E Playwright en el repo (`e2e/`, 20 pruebas × celular, tablet y escritorio = 60) | 🟡 E2E en modo demo; falta contra un Supabase de pruebas |

---

## Configuración de Pruebas Activa (`.env.local`)

- **WhatsApp:** ya es el de la sala, `524424067325` (2026-12-08). El de pruebas de Rael ya no aparece en el sitio.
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

### Páginas del sitio (2026-12-08)
- Inicio (landing de la sala, con vistas previas), `/reservar`, `/backline`, `/live-sessions`, `/transporte`, `/eventos`.
- Hecho (2026-12-23): los enlaces viejos `/#backline` y `/#live-sessions` redirigen a su página, y backline, live sessions, transporte, eventos y reservar tienen su propia imagen para compartir.

### Reseñas de Google Maps
- `src/lib/reviews-store.ts`, `src/app/api/reviews/google/route.ts`, `src/components/site/GoogleReviewsSection.tsx`.
- Actualmente usa **6 reseñas ficticias (placeholder)** en modo `"curated"` hasta conectar `GOOGLE_MAPS_API_KEY` o cargar las reseñas reales.

### Transporte de equipo de audio (nuevo servicio)
- Página `/transporte` (`src/app/(site)/transporte/page.tsx`), fotos B/N en `public/transporte/`, tarjeta en Servicios del home y links en menú/footer.
- WhatsApp de cotización: `TRANSPORT_WHATSAPP_NUMBER = 524424067325` (442 406 7325, confirmado) en `src/lib/constants.ts`.

### Modo Supabase vs. modo demo
- `isSupabaseConfigured()` (`src/lib/supabase/config.ts`) decide. Las páginas usan `src/lib/data/{public,admin,auth}.ts`, que tienen la misma interfaz en los dos modos.
- Lógica de servidor en `src/lib/server/booking-service.ts` (probada con BD en memoria) y `supabase-backend.ts` (service role, solo route handlers).

### Roles y Auth Admin
- Roles definidos en `src/lib/supabase/types.ts`: `developer | superadmin | admin`.
- Staff por defecto:
  - `raelvega33@gmail.com` → `developer`
  - `ulularsala@gmail.com` → `superadmin` (correo real de la sala)
  - Rol `admin` (staff de cabina): solo lectura en ajustes, no gestiona staff ni reseñas, sí eventos y reservas. Aún sin correos reales; darlos de alta en **Ajustes → Equipo** y como *usuarios de prueba* en Google Auth Platform mientras la app OAuth siga en modo Prueba.
  - `staff.ulular@gmail.com` solo existe como cuenta de ejemplo del modo demo.
- Migraciones: `0002_staff_roles.sql` (roles) y `0003_supabase_live.sql` (allowlist `staff_members` por correo verificado).

---

## Bloqueantes y Pendientes Priorizados

### 🔴 Alta Prioridad

0. **Antes de producción (auditoría del 2026-12-10)**
   - **Elegir propuesta de botones (cliente):** `/propuestabtn1`–`/propuestabtn4`. Al elegir: aplicar estilos fijos y borrar `BtnProposal.tsx`, las rutas `/propuestabtn*`, su bloque en `globals.css` y el `startsWith("/propuestabtn")` de `Header.tsx`/`MobileBar.tsx`/`next.config.ts`/`robots.ts`.
   - **Conectar Google Maps (cliente):** `GOOGLE_MAPS_API_KEY` + `GOOGLE_MAPS_PLACE_ID` en el servidor (el público ya no puede mandar `?apiKey=`/`?placeId=`; solo staff con sesión).
   - **Google Calendar del cliente:** compartir el calendario de la sala con la Service Account y poner su ID en `GOOGLE_CALENDAR_ID` (ya no hay correo por defecto en el código).
   - ~~Aplicar `0006_hardening.sql`~~: **aplicada el 2026-12-10** (límite de peticiones compartido verificado).
   - Aviso de privacidad publicado en `/privacidad` (plantilla): faltan nombre o razón social, correo y revisión legal del cliente (`src/lib/legal.ts`).
   - Lo que depende del cliente está en `docs/GUIA_CLIENTE.md`: botones, material original, datos del negocio, aviso de privacidad, Calendar, Maps, dominio y equipo.
   - **Versión de prueba en línea (2026-12-10):** https://ulular.vercel.app (Vercel Hobby, proyecto en el equipo `w3-studio`, despliegue automático desde `main`, sin indexar). Revisada: páginas, cabeceras de seguridad, accesibilidad (axe 0), reserva completa con cancelación y límite de peticiones compartido. `NEXT_PUBLIC_SITE_URL=https://ulular.vercel.app` (tipo Config) aplicado: canónica, sitemap y Open Graph correctos. Las variables de Supabase vienen de la integración Supabase↔Vercel. Login de Google probado y funcionando (2026-12-10). Redirect URLs de Supabase: `https://ulular.vercel.app/**`, `http://localhost:3001/**`, `http://192.168.1.65:3001/**` y las de la integración (`ulular-*-w3-studio.vercel.app`). Ojo: la integración Supabase↔Vercel reemplazó la lista anterior; al lanzar, agregar `https://<dominio>/**` y cambiar la Site URL.
   - **Hosting de producción (decisión pendiente, 2026-12-10):** la versión de prueba va en Vercel Hobby (gratis, uso no comercial). Para producción elegir entre Vercel Pro (~20 USD/mes, cero cambios), Cloudflare Workers + OpenNext (~0–5 USD/mes, algunos ajustes; Turnstile ya es de Cloudflare), Netlify, Railway/Render o VPS. Costo a decidir con el cliente (Parte 1 de `docs/GUIA_CLIENTE.md`). Si se elige Vercel Pro, activar **Skew Protection**: evita el error `e[o] is not a function` (Sentry ULULAR-3/4, 2026-12-13) cuando hay un deploy mientras alguien navega; hoy Next se recupera recargando la página.
   - **Turnstile: activo desde el 2026-12-23.** Widget «Ulular reservas» (modo Managed) en Cloudflare con hostnames `ulular.vercel.app` y `localhost`; llaves en Vercel (Production y Preview). Verificado: sin token la API responde 403 y una reserva real pasa sin reto visible. **Al lanzar: agregar el dominio real como hostname del widget.**
   - **`NEXT_PUBLIC_SITE_INDEXABLE=true`** solo al lanzar con el dominio real (sin ella, el sitio no se indexa).
   - **`NEXT_PUBLIC_SITE_URL`** con el dominio real (canónicas, sitemap, Open Graph, origen fijo del login). Por defecto `https://ulular.mx`.
   - **Monitoreo de errores:** Sentry integrado (2026-12-10). DSN puesto en `.env.local` y probado desde el navegador (Sentry respondió 200). Variable puesta en Vercel y verificada en producción (2026-12-23): llegan los errores del navegador y del servidor (`/api/monitoring/prueba`, solo staff). Sentry en plan Developer (gratis, 1 usuario, 30 días de retención). Opcional: subir mapas de código con `SENTRY_AUTH_TOKEN` para ver las líneas exactas de errores del navegador.
   - ~~**Dependencias con cambio mayor**~~: resuelto el 2026-12-23. Next 15.5 → **16.5.3** (Turbopack por defecto), Zod 3 → **4.6.7**, `eslint-config-next` 16 (configuración flat, sin `FlatCompat`), Sentry 11.29. `npm audit`: **0 avisos** (antes 2 altos y 2 moderados). Cambios necesarios: mensajes de Zod con `error` (mismos textos, con tests), `z.iso.datetime`, `data-scroll-behavior="smooth"` en `<html>` para que al cambiar de página se salte arriba como antes, y `tsconfig.json` ajustado por Next (`jsx: react-jsx`).
   - **Avisos de lint pendientes (17):** `eslint-plugin-react-hooks` v7 trae reglas para el React Compiler (`set-state-in-effect`, `purity`, `refs`, `preserve-manual-memoization`). Marcan patrones que ya existían y funcionan (leer `localStorage` al montar, `Date.now()` en componentes que solo se pintan en el navegador, el ref de «último callback»). Quedaron como aviso en `eslint.config.mjs`. Revisarlos si se activa el React Compiler.
   - **Error de hidratación intermitente en `/reservar`:** con Next 15 salía en ~1 de cada 32 cargas (solo build de producción). **Con Next 16 no se reprodujo en 64 cargas** ni en 20 corridas de la prueba E2E, que ya no lo tolera: si vuelve, la prueba lo marca. Sigue en pie algo relacionado: `/reservar` es estática (ISR 5 min) y arma los 14 días con la fecha de cuando se generó, así que la primera visita después de medianoche hidrata con fechas viejas (React lo corrige solo).
   - ~~Imágenes JPG sin WebP~~: resuelto el 2026-12-23, todas las imágenes del sitio público pasan por `next/image` (WebP a la medida de la pantalla). ~~Íconos del header de 40 px~~: resuelto el 2026-12-23, ahora miden 44×44 con 8 px de separación (`DESIGN.md §9`). Resuelto (2026-12-10): la lista demo de staff, el PIN y los teléfonos de muestra son ficticios (`@ulular.demo`, PIN `demo`).

1. **Google Calendar Real (Service Account)**
   - Crear proyecto en Google Cloud Console y habilitar **Google Calendar API**.
   - Crear Service Account y descargar JSON.
   - Compartir el calendario de la sala (cuenta del cliente) con el email de la Service Account (permiso *"Hacer cambios en eventos"*).
   - Agregar `GOOGLE_SERVICE_ACCOUNT_EMAIL` y `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` en `.env.local`.

2. **Reseñas Reales de Google Maps**
   - Opción A: Habilitar Places API (New) en Google Cloud y agregar `GOOGLE_MAPS_API_KEY` en `.env.local`.
   - Opción B: Reemplazar manualmente `DEFAULT_GOOGLE_REVIEWS` en `src/lib/reviews-store.ts` con las reseñas reales de `https://share.google/cNvsrMu7Aymr1UVTx`.

3. **Supabase: hecho (2026-12-07/08)**
   - Proyecto `kzgczllofauwfbaypfjt`, migraciones 0001–0005 aplicadas (la 0004 da permisos de tabla; la 0005 activa el tiempo real del minicalendario).
   - Google OAuth funcionando. Falta: **publicar la app OAuth** cuando haya dominio (hoy solo entran los *usuarios de prueba*) y dar de alta a los colaboradores reales (usuarios de prueba en Google + **Ajustes → Equipo**).
   - Redirect URLs: `http://localhost:3001/auth/callback`, `http://192.168.1.65:3001/auth/callback` (IP cambia con DHCP); agregar `https://<dominio>/auth/callback` al desplegar.
   - **Datos de ejemplo** `UL-EJ0001`–`UL-EJ0021` + 1 bloqueo: borrar antes de producción con `supabase/seed/borrar_ejemplos.sql`.
   - **Horario por día desde el panel (2026-12-28):** reservar, el minicalendario y el servidor siguen **Ajustes → Horario de apertura**: un día «Cerrado» es solo por WhatsApp y uno «Abierto» se reserva en línea (antes el lunes estaba fijo en el código). **Hoy en producción el lunes está «Abierto» de 17 a 23**, así que los lunes se pueden reservar en línea; si la sala no lo quiere, lo cierra en el panel. Decisión del 2026-12-28: no cambiar el horario guardado.
   - Reservas de prueba limpias al 2026-12-28 (`UL-QWR7VX` y `UL-F8KQAX` canceladas).

4. **Pendientes de la migración a Supabase**
   - **No desplegar sin las variables de Supabase:** en modo demo el acceso admin es solo de cliente (PIN `demo`, ficticio; con Supabase el login demo se rechaza) y cada navegador tiene su agenda.
   - Anti-spam: límite por IP (5/h y 15/día al reservar; 10/h por IP y 5/h por código al cancelar; 60/min disponibilidad) + Turnstile (activo en producción desde el 2026-12-23).
   - Reseñas: tabla `reviews` (migración 0007, **aplicada el 2026-12-10**).
   - Flyers de eventos en Supabase Storage (2026-12-10): el panel los comprime (WebP/JPEG, 1600 px + miniatura de 480 px) y los sube al bucket público `flyers`; `events.flyer_url` solo guarda la URL. Migración **0009 aplicada el 2026-12-23** y verificada: bucket público de 2 MB, solo WebP/JPEG, anónimos no suben ni listan. Probado en producción: subir, cambiar y borrar un flyer deja el bucket sin archivos huérfanos.
   - Avisos push al panel: Web Push implementado (2026-12-10). Migración **0008** aplicada y variables VAPID puestas en Vercel (2026-12-10). Probado en producción (2026-12-10): «Probar aviso» y reserva real llegan en Mac y en iPhone (PWA en pantalla de inicio).

### 🟡 Media Prioridad

5. **Ajustes que aún no tienen efecto**
   - ~~`whatsappNumber`~~: resuelto el 2026-12-23. En **Ajustes** el número ya es solo de lectura; sale de `NEXT_PUBLIC_WHATSAPP_NUMBER` (cambiarlo en Vercel y volver a desplegar). `googleCalendarId` ya se había quitado. `minHours` ya se valida en el servidor con Supabase.
   - ~~Reservas de ejemplo del modo demo encimadas~~: resuelto el 2026-12-23 (días distintos y de 18 a 20, con test para cada día de la semana).
   - La API key de Google Maps capturada en Ajustes solo vive en el `localStorage` del admin (sirve para probar con sesión de staff). Para el público: `GOOGLE_MAPS_API_KEY` en el servidor.
6. ~~**Contrato visual vs. `DESIGN.md`**~~: decidido el 2026-12-23, se mantienen los acentos de color. `DESIGN.md` (§1, §2.1, §10) y `AGENTS.md` ya describen la paleta real: grises + un acento por tokens, estados `ok`/`danger` y logos de marca a color.

7. ~~**Galería de coberturas**~~: **descartada el 2026-12-23.** Instagram ya cumple esa función (la sala lo actualiza y el servicio de fotografía enlaza a sus galerías), la cartelera ya sirve de archivo visual de eventos, y una galería sin fotos nuevas con regularidad se ve abandonada. Se puede retomar después del lanzamiento si el cliente lo pide. **Si se retoma:** guardar las fotos en Supabase Storage (como los flyers), no en `/public/coberturas/`, que en Vercel es de solo lectura.

### 🟢 Baja Prioridad

8. **Revertir datos de pruebas a producción al terminar QA:**
   - ~~WhatsApp~~: hecho el 2026-12-08 (constantes, `.env.local` y limpieza del número de pruebas guardado en el navegador).
   - Google Calendar: correo de la sala (en `src/lib/bookings-store.ts` y `.env.local`).
9. **Deploy a Vercel:** configurar todas las variables de entorno en Vercel Dashboard.
10. **Pruebas E2E con Playwright**: en el repo desde el 2026-12-23 (`npm run test:e2e`). Corren en **modo demo** (build aparte en `.next-e2e`, sin Supabase, Sentry ni Turnstile) para no crear reservas reales, no mandar avisos push al staff y no chocar con el límite por IP. Cubren: las 7 páginas públicas (carga, sin desborde, axe WCAG 2.1 AA sin los iframes de terceros, sin errores de consola), 404, imágenes para compartir, reservar de punta a punta (ocupado, 2 horas, datos, página de estado, cancelar con dígitos equivocados y correctos, horario liberado), validaciones, lunes por WhatsApp, menú con Esc y foco, anclas viejas, botones de 44 px y panel demo. Reloj fijo en el miércoles 6 de enero de 2027 para las pruebas que dependen de la fecha. **Falta:** correrlas contra un proyecto de Supabase *de pruebas* (no el de la versión en línea) para cubrir RLS, Realtime y el límite por IP.

---

## Cómo Iniciar el Servidor Local

```bash
# 1. Obtener IP actual (si necesitas probar desde celular en la misma red):
ipconfig getifaddr en0
# (Si cambió, agrégala en next.config.ts -> allowedDevOrigins)

# 2. Iniciar servidor (accesible en la red local):
npm run dev -- -H 0.0.0.0 -p 3001
```

- Sitio público: `http://localhost:3001`
- Panel admin: `http://localhost:3001/admin`
- API Calendar: `http://localhost:3001/api/calendar`
- API Reseñas: `http://localhost:3001/api/reviews/google`
