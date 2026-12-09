-- Borra los datos de ejemplo de la agenda (reservas UL-EJ#### y el bloqueo de ejemplo).
-- Ejecutar en Supabase → SQL Editor cuando ya no se necesiten.
delete from public.bookings where code like 'UL-EJ%' and admin_notes = '[EJEMPLO]';
delete from public.blackout_dates where reason = 'Mantenimiento de batería (ejemplo)';

-- Eventos de ejemplo de la cartelera (src/lib/sample-events.ts): 10 reales
-- pasados + sus copias de ejemplo en 2027. Si quieres conservar los pasados
-- reales, agrega `and starts_at > now()` para borrar solo las copias futuras.
delete from public.events
 where title in (
   'Jr. Willy · Acoustic Live Sessions',
   'Fher Rodríguez · Acoustic Live Sessions',
   'Dojua · Acoustic Live Sessions',
   'Los Susodichos · Acoustic Live Sessions',
   'DJ Set House Live por J.i',
   'Jess Hernz y Las Flores · Ulular Acoustic Sessions',
   'El Culto al Borrego Vol. 2',
   'Econocturno',
   'Ulular · Segundo Aniversario',
   'Angel Yael en vivo'
 );
