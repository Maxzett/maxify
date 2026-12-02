// Funciones para @Transform() de class-transformer, compartidas por los DTOs.
// Se ejecutan antes que los validadores de class-validator.

// Recorta espacios al principio y al final (multipart envía todo como texto).
export const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// Recorta y pasa a minúsculas (correo y nombre de usuario).
export const minusculas = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

// Los query params llegan como texto: se convierten a número solo si son
// dígitos; cualquier otra cosa sigue como texto y el validador responde 400.
export const aNumero = ({ value }: { value: unknown }) =>
  typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
