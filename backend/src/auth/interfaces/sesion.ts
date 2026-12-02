import type { Usuario } from '../../usuarios/interfaces/usuario';

// Respuesta de login y registro.
export interface Sesion {
  token: string;
  usuario: Usuario;
}

// Respuesta de /auth/refrescar.
export interface TokenRefrescado {
  token: string;
}
