import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, Subscription, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  EstadoMeGusta,
  Orden,
  PaginaPublicaciones,
  Publicacion,
} from '../models/publicacion.interface';

// Cuántas publicaciones se piden en cada tanda del scroll infinito.
export const POR_TANDA = 5;

// Servicio singleton con el estado del feed: signals privados y computed de
// solo lectura para los componentes (mismo patrón que en clase).
//
// Sprint 5 – scroll infinito: en vez de reemplazar la lista por otra página,
// cada tanda nueva se AGREGA al final. El offset que se pide al servidor es la
// cantidad de publicaciones que ya tenemos.
@Injectable({ providedIn: 'root' })
export class PublicacionesService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/publicaciones`;

  private publicacionesSignal = signal<Publicacion[]>([]);
  private totalSignal = signal(0);
  private ordenSignal = signal<Orden>('fecha');

  publicaciones = computed(() => this.publicacionesSignal());
  orden = computed(() => this.ordenSignal());
  total = computed(() => this.totalSignal());
  // Quedan publicaciones en el servidor que todavía no trajimos.
  hayMas = computed(() => this.publicacionesSignal().length < this.totalSignal());

  // cargando = primera tanda (spinner grande); cargandoMas = tandas siguientes
  // (spinner chico al final de la lista, sin ocultar lo que ya se ve).
  cargando = signal(false);
  cargandoMas = signal(false);
  error = signal<string | null>(null);
  errorMas = signal<string | null>(null);

  // Pedido en curso: si se cambia el orden antes de que responda, se cancela,
  // así una respuesta vieja no pisa a la nueva.
  private pedido?: Subscription;

  // Arranca el feed de cero con el orden elegido (primera tanda).
  cargar(orden: Orden = this.ordenSignal()): void {
    this.pedido?.unsubscribe();
    this.ordenSignal.set(orden);
    this.publicacionesSignal.set([]);
    this.totalSignal.set(0);
    this.cargando.set(true);
    this.cargandoMas.set(false);
    this.error.set(null);
    this.errorMas.set(null);
    this.pedido = this.pedirTanda(0).subscribe({
      next: (respuesta) => {
        this.publicacionesSignal.set(respuesta.publicaciones);
        this.totalSignal.set(respuesta.total);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar las publicaciones.');
        this.cargando.set(false);
      },
    });
  }

  // Trae la tanda siguiente y la agrega al final. La llama la directiva
  // appScrollInfinito cuando el usuario llega al final de la lista.
  cargarMas(): void {
    if (this.cargando() || this.cargandoMas() || !this.hayMas()) return;
    this.cargandoMas.set(true);
    this.errorMas.set(null);
    this.pedido = this.pedirTanda(this.publicacionesSignal().length).subscribe({
      next: (respuesta) => {
        // Si alguien publicó mientras tanto, la lista del servidor se corrió
        // y puede volver a llegar alguna que ya tenemos: se descartan por id.
        this.publicacionesSignal.update((actuales) => {
          const ids = new Set(actuales.map((p) => p.id));
          return [...actuales, ...respuesta.publicaciones.filter((p) => !ids.has(p.id))];
        });
        this.totalSignal.set(respuesta.total);
        this.cargandoMas.set(false);
      },
      error: () => {
        this.errorMas.set('No se pudieron cargar más publicaciones.');
        this.cargandoMas.set(false);
      },
    });
  }

  // Detalle de una publicación (página Publicación). No toca el estado del feed.
  obtener(id: string): Observable<Publicacion> {
    return this.http.get<Publicacion>(`${this.url}/${id}`);
  }

  // FormData porque puede incluir la imagen (multipart/form-data).
  // Después se vuelve a /publicaciones (más recientes): la nueva queda primera.
  crear(datos: FormData): Observable<Publicacion> {
    return this.http.post<Publicacion>(this.url, datos);
  }

  // Baja lógica en el servidor. Se quita de la lista y se descuenta del total:
  // así el offset de la próxima tanda sigue coincidiendo con el servidor.
  eliminar(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`).pipe(
      tap(() => {
        this.publicacionesSignal.update((lista) => lista.filter((p) => p.id !== id));
        this.totalSignal.update((total) => Math.max(total - 1, 0));
      }),
    );
  }

  darMeGusta(id: string): Observable<EstadoMeGusta> {
    return this.http
      .post<EstadoMeGusta>(`${this.url}/${id}/like`, {})
      .pipe(tap((estado) => this.actualizarMeGusta(id, estado)));
  }

  quitarMeGusta(id: string): Observable<EstadoMeGusta> {
    return this.http
      .delete<EstadoMeGusta>(`${this.url}/${id}/like`)
      .pipe(tap((estado) => this.actualizarMeGusta(id, estado)));
  }

  // Para la pantalla Perfil (propio o de otro usuario): sus últimas
  // publicaciones con sus comentarios. No toca el estado del feed.
  listarDeUsuario(usuarioId: string, limit: number, comentarios: number) {
    const params = new HttpParams()
      .set('usuario', usuarioId)
      .set('limit', limit)
      .set('comentarios', comentarios);
    return this.http.get<PaginaPublicaciones>(this.url, { params });
  }

  private pedirTanda(offset: number): Observable<PaginaPublicaciones> {
    const params = new HttpParams()
      .set('orden', this.ordenSignal())
      .set('offset', offset)
      .set('limit', POR_TANDA);
    return this.http.get<PaginaPublicaciones>(this.url, { params });
  }

  // Actualiza el contador y el corazón con lo que respondió el servidor.
  private actualizarMeGusta(id: string, estado: EstadoMeGusta): void {
    this.publicacionesSignal.update((lista) =>
      lista.map((p) => (p.id === id ? { ...p, ...estado } : p)),
    );
  }
}
