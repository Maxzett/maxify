// Respuestas de /estadisticas (una por gráfico).

export interface PublicacionesPorUsuario {
  usuarioId: string;
  username: string;
  nombre: string;
  apellido: string;
  cantidad: number;
}

// Comentarios por día y "me gusta" por día comparten el formato.
export interface CantidadPorDia {
  total: number;
  dias: { fecha: string; cantidad: number }[];
}

export interface ComentariosPorPublicacion {
  publicacionId: string;
  titulo: string;
  autor: string;
  cantidad: number;
}

// Ingresos (logins) de cada usuario en el lapso.
export interface IngresosPorUsuario {
  usuarioId: string;
  username: string;
  nombre: string;
  apellido: string;
  cantidad: number;
}

// Visitas que recibió el perfil de cada usuario en el lapso.
export interface VisitasPorPerfil {
  usuarioId: string;
  username: string;
  nombre: string;
  apellido: string;
  cantidad: number;
  // Personas distintas que lo visitaron.
  visitantes: number;
}
