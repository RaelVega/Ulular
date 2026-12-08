-- Borra los datos de ejemplo de la agenda (reservas UL-EJ#### y el bloqueo de ejemplo).
-- Ejecutar en Supabase → SQL Editor cuando ya no se necesiten.
delete from public.bookings where code like 'UL-EJ%' and admin_notes = '[EJEMPLO]';
delete from public.blackout_dates where reason = 'Mantenimiento de batería (ejemplo)';
