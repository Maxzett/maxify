import type { Request } from 'express';
import type { Perfil } from '../../usuarios/schemas/usuario.schema';

// Datos que viajan dentro del JWT (los firma AuthService al hacer login).
export interface UsuarioToken {
  sub: string; // id del usuario
  correo: string;
  username: string;
  perfil: Perfil;
}

// Petición con el usuario del token ya validado (lo agrega JwtAuthGuard).
export interface RequestConUsuario extends Request {
  usuario?: UsuarioToken;
}
