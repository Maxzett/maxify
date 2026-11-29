import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { Orden, Publicacion } from '../../core/models/publicacion.interface';
import { AuthService } from '../../core/services/auth.service';
import { NotificacionesService } from '../../core/services/notificaciones.service';
import { PublicacionesService } from '../../core/services/publicaciones.service';
import { PublicacionCard } from '../../shared/components/publicacion-card/publicacion-card';
import { ScrollInfinito } from '../../shared/directives/scroll-infinito.directive';

// Feed de publicaciones con scroll infinito (Sprint 5): al llegar al final de
// la lista, la directiva appScrollInfinito avisa y se pide la tanda siguiente.
@Component({
  selector: 'app-publicaciones',
  imports: [PublicacionCard, ScrollInfinito, MatButtonModule, MatProgressSpinnerModule],
  templateUrl: './publicaciones.html',
  styleUrl: './publicaciones.scss',
})
export class Publicaciones {
  servicio = inject(PublicacionesService);
  private auth = inject(AuthService);
  private notificaciones = inject(NotificacionesService);
  private router = inject(Router);

  // El orden vive en la URL (?orden=likes): se conserva al recargar y con
  // atrás/adelante. Llega como input() gracias a withComponentInputBinding.
  ordenUrl = input<string | undefined>(undefined, { alias: 'orden' });
  private ordenPedido = computed<Orden>(() => (this.ordenUrl() === 'likes' ? 'likes' : 'fecha'));

  // Publicaciones con un "me gusta" en curso (se deshabilita el botón).
  private procesando = signal<ReadonlySet<string>>(new Set());

  constructor() {
    // Al entrar y cada vez que cambia el orden, el feed arranca de cero.
    // untracked: cargar() lee signals del servicio que no deben volver a
    // disparar este effect.
    effect(() => {
      const orden = this.ordenPedido();
      untracked(() => this.servicio.cargar(orden));
    });
  }

  // El orden lo resuelve el servidor. "Más recientes" (por defecto) no se
  // escribe en la URL.
  cambiarOrden(orden: Orden): void {
    if (orden === this.servicio.orden()) return;
    this.router.navigate([], { queryParams: { orden: orden === 'likes' ? orden : null } });
    window.scrollTo({ top: 0 });
  }

  esPropia(publicacion: Publicacion): boolean {
    return publicacion.autor?.id === this.auth.usuario()?.id;
  }

  // El autor puede eliminar las suyas; un administrador, cualquiera.
  puedeEliminar(publicacion: Publicacion): boolean {
    return this.esPropia(publicacion) || this.auth.esAdmin();
  }

  estaProcesando(publicacion: Publicacion): boolean {
    return this.procesando().has(publicacion.id);
  }

  // Da o quita el "me gusta" según el estado actual.
  alternarMeGusta(publicacion: Publicacion): void {
    const id = publicacion.id;
    this.procesando.update((ids) => new Set(ids).add(id));
    const pedido = publicacion.meGusta
      ? this.servicio.quitarMeGusta(id)
      : this.servicio.darMeGusta(id);
    pedido.subscribe({
      next: () => this.terminar(id),
      error: (error: HttpErrorResponse) => {
        this.terminar(id);
        this.notificaciones.error(this.notificaciones.mensajeDeError(error));
      },
    });
  }

  // La tarjeta ya confirmó con el modal (directiva appConfirmar). El servicio
  // la quita de la lista; si la lista queda corta, el centinela del scroll
  // infinito entra en pantalla y se trae la tanda siguiente sola.
  eliminar(publicacion: Publicacion): void {
    this.servicio.eliminar(publicacion.id).subscribe({
      next: () =>
        this.notificaciones.exito(
          this.esPropia(publicacion) ? 'Publicación eliminada.' : 'Publicación dada de baja.',
        ),
      error: (error: HttpErrorResponse) =>
        this.notificaciones.error(this.notificaciones.mensajeDeError(error)),
    });
  }

  private terminar(id: string): void {
    this.procesando.update((ids) => {
      const copia = new Set(ids);
      copia.delete(id);
      return copia;
    });
  }
}
