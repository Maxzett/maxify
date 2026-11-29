import type { Perfil } from './usuario.schema';

// Lo que la API devuelve de un usuario: nunca el password ni el _id crudo.
export interface Usuario {
  id: string;
  nombre: string;
  apellido: string;
  correo: string;
  username: string;
  fechaNacimiento: string;
  descripcion: string;
  imagenUrl: string;
  perfil: Perfil;
  activo: boolean;
  creadoEn: string;
}

// Sprint 5: lo que ve cualquier usuario logueado del perfil de otra persona.
// Sin el correo (dato de contacto privado) ni la fecha de alta de la cuenta.
export type PerfilPublico = Omit<Usuario, 'correo' | 'creadoEn'>;

// Sprint 5: visitas que recibió el perfil propio (Mi perfil).
export interface ResumenVisitas {
  // Cantidad total de visitas (cada vez que otro usuario abrió el perfil).
  total: number;
  // Cuántas personas distintas lo visitaron.
  visitantes: number;
}
