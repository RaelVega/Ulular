# Changelog — Ulular Sala de Ensayo

Registro de cambios y actualizaciones relevantes del proyecto.

---

## [Unreleased]
- **Documentación en repo:** Se movieron y centralizaron el plan de arquitectura ([`docs/PLAN.md`](docs/PLAN.md)), el estado del proyecto ([`docs/STATUS.md`](docs/STATUS.md)) y este historial de cambios (`CHANGELOG.md`) dentro del repositorio.
- **Decisión confirmada:** La galería de coberturas será manual desde el panel admin.

---

## [`646f07c`] — Roles de usuario, Google Auth y entorno de pruebas
- Sistema de roles de staff actualizado a `developer`, `superadmin` y `admin` (migración `supabase/migrations/0002_staff_roles.sql` y permisos en `src/lib/bookings-store.ts`).
- Botón de **Iniciar sesión con Google** en `/admin` (OAuth con Supabase cuando esté configurado, selector local en modo demo).
- Banner de **Solo Lectura** y bloqueo de edición en `/admin/ajustes` para rol `admin`.
- Configuración de pruebas para `raelvega33@gmail.com` (Google Calendar) y `524425628121` (WhatsApp).
- Suite de tests unitarios para roles (`src/lib/__tests__/staff-roles.test.ts`).

---

## [`b4a5113`] — Botones flotantes, Room 360 HD, Reseñas y Favicons
- Botones flotantes móviles 100% flotantes sin barra negra de fondo y detección de scroll con `#hero-cta-anchor`.
- Reemplazo de iframe 360° por imagen HD (`public/brand/sala-360-hd.jpg`) + enlace directo a YouTube.
- Sección de reseñas de Google Maps (`src/components/site/GoogleReviewsSection.tsx`, `src/lib/reviews-store.ts`, `/api/reviews/google`).
- Favicons adaptables (`favicon-dark-lines.png` y `favicon-light-lines.png`) según `prefers-color-scheme`.

---

## [`c04ff5a`] — Tema, CTA, Catálogo Backline limpio y Auth Gate
- Sincronización en tiempo real de `ThemeToggle` entre header y footer.
- Rediseño del componente `Button` con halo luminoso, LED pulsante y destello al hover.
- Limpieza del catálogo backline (`public/backline/clean/`).
- Auth gate para el panel `/admin`.

---

## [`14cfa99`] — Base del proyecto (Fases 0–5)
- Sitio público completo (`/` , `/reservar`, `/reserva/[code]`, `/eventos`), catálogo backline, sección Ulular Napule Pizza y sistema de anillos (`<Rings />`).
- Motor de reservas, cálculo de disponibilidad, integración con Google Calendar (modo simulado / Service Account) y links de WhatsApp (`wa.me`).
- Panel de administración `/admin` (reservas, eventos, ajustes).
- Esquema inicial de Supabase (`supabase/migrations/0001_ulular_schema.sql`).
