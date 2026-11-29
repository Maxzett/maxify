export type Perfil = 'usuario' | 'administrador';

// Mismo formato que devuelve el backend (nunca incluye la contraseña).
export interface Usuario {
  id: string;
  nombre: string;
  apellido: string;
  correo: string;
  username: string;
  fechaNacimiento: string; // AAAA-MM-DD
  descripcion: string;
  imagenUrl: string;
  perfil: Perfil;
  activo: boolean;
  creadoEn: string;
}

// Respuesta de /auth/login y /auth/registro.
export interface Sesion {
  token: string;
  usuario: Usuario;
}

// Respuesta de /auth/refrescar.
export interface TokenRefrescado {
  token: string;
}

// Sprint 5: perfil de otro usuario (GET /usuarios/:id). Sin correo ni fecha de alta.
export type PerfilPublico = Omit<Usuario, 'correo' | 'creadoEn'>;

// Sprint 5: visitas que recibió mi perfil (GET /usuarios/me/visitas).
export interface ResumenVisitas {
  total: number;
  visitantes: number;
}
