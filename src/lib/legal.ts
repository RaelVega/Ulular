import { ADDRESS } from "./constants";

/**
 * Datos del responsable para el aviso de privacidad (/privacidad).
 * PENDIENTE DEL CLIENTE (docs/GUIA_CLIENTE.md, Parte 1 · punto 3): nombre o
 * razón social, domicilio para solicitudes y correo de contacto. Mientras el
 * correo esté vacío, las solicitudes se reciben por WhatsApp.
 */
export const LEGAL = {
  /** Nombre comercial; se complementa con el nombre o razón social del titular. */
  tradeName: "Ulular Sala de Ensayo",
  /** Nombre de la persona física o razón social responsable. Vacío = pendiente. */
  responsibleName: "",
  /** Domicilio para oír y recibir notificaciones. */
  address: `${ADDRESS.street}, ${ADDRESS.neighborhood}, ${ADDRESS.city}`,
  /** Correo para solicitudes ARCO. Vacío = se usa WhatsApp. */
  privacyEmail: "",
  /** Fecha de la última actualización del aviso (mostrar en es-MX). */
  updatedAt: "10 de diciembre de 2026",
} as const;
