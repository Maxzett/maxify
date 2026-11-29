import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { AutorResumen, Publicacion } from '../../core/models/publicacion.interface';
import { PerfilPublico, ResumenVisitas } from '../../core/models/usuario.interface';
import { AuthService } from '../../core/services/auth.service';
import { NotificacionesService } from '../../core/services/notificaciones.service';
import { PublicacionesService } from '../../core/services/publicaciones.service';
import { UsuariosService } from '../../core/services/usuarios.service';
import { DatosDialogo } from '../../shared/components/dialogo/dialogo';
import { Confirmar } from '../../shared/directives/confirmar.directive';
import { ImagenFallback } from '../../shared/directives/imagen-fallback.directive';
import { SoloAdmin } from '../../shared/directives/solo-admin.directive';
import { NombreCompletoPipe } from '../../shared/pipes/nombre-completo.pipe';
import { TiempoRelativoPipe } from '../../shared/pipes/tiempo-relativo.pipe';
import { TruncarPipe } from '../../shared/pipes/truncar.pipe';

// Cuántas publicaciones y cuántos comentarios por publicación se muestran.
const ULTIMAS_PUBLICACIONES = 3;
const COMENTARIOS_POR_PUBLICACION = 3;

// Pantalla Perfil. Un mismo componente para dos rutas:
//   /perfil        → Mi perfil (datos de la sesión, botón Editar, mis visitas).
//   /usuario/:id   → Sprint 5: perfil de otro usuario (se pide a la API, que
//                    registra la visita). Se llega tocando el nombre o la foto.
// En los dos casos se muestran los datos y las últimas 3 publicaciones con sus
// comentarios. Un administrador puede dar de baja esas publicaciones.
@Component({
  selector: 'app-perfil',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatProgressSpinnerModule,
    Confirmar,
    ImagenFallback,
    SoloAdmin,
    NombreCompletoPipe,
    TiempoRelativoPipe,
    TruncarPipe,
  ],
  templateUrl: './perfil.html',
  styleUrl: './perfil.scss',
})
export class Perfil {
  auth = inject(AuthService);
  private publicacionesService = inject(PublicacionesService);
  private usuariosService = inject(UsuariosService);
  private notificaciones = inject(NotificacionesService);
  private router = inject(Router);

  // :id de la ruta /usuario/:id (withComponentInputBinding). En /perfil no viene.
  id = input<string | undefined>(undefined);

  // Es mi perfil si no hay id o si el id es el mío.
  esPropio = computed(() => !this.id() || this.id() === this.auth.usuario()?.id);

  // Datos del perfil de otra persona (en el propio se usa la sesión).
  private otro = signal<PerfilPublico | null>(null);
  perfil = computed<PerfilPublico | null>(() =>
    this.esPropio() ? this.auth.usuario() : this.otro(),
  );

  cargandoPerfil = signal(false);
  errorPerfil = signal<string | null>(null);

  publicaciones = signal<Publicacion[]>([]);
  cargando = signal(false);
  error = signal<string | null>(null);

  // Sprint 5: visitas que recibió mi perfil (solo en el propio).
  visitas = signal<ResumenVisitas | null>(null);

  constructor() {
    // Se vuelve a cargar cuando cambia el :id (por ejemplo, al tocar el
    // nombre de otro usuario estando en un perfil: Angular reutiliza el
    // componente y solo cambia el input).
    effect(() => {
      const id = this.id();
      const propio = this.esPropio();
      untracked(() => this.cargar(id, propio));
    });
  }

  private cargar(id: string | undefined, propio: boolean): void {
    // /usuario/<mi id> → se muestra como "Mi perfil" (y no cuenta como visita).
    if (id && propio) {
      this.router.navigate(['/perfil'], { replaceUrl: true });
      return;
    }
    this.publicaciones.set([]);
    this.errorPerfil.set(null);
    if (propio) {
      this.otro.set(null);
      this.cargarPublicaciones();
      this.usuariosService.visitasDeMiPerfil().subscribe({
        next: (visitas) => this.visitas.set(visitas),
        error: () => this.visitas.set(null),
      });
      return;
    }
    // Perfil de otro usuario: primero sus datos y después sus publicaciones.
    this.otro.set(null);
    this.cargandoPerfil.set(true);
    this.usuariosService.verPerfil(id!).subscribe({
      next: (perfil) => {
        this.otro.set(perfil);
        this.cargandoPerfil.set(false);
        this.cargarPublicaciones();
      },
      error: (error: HttpErrorResponse) => {
        this.cargandoPerfil.set(false);
        this.errorPerfil.set(
          error.status === 404
            ? 'Este usuario no existe o su cuenta está deshabilitada.'
            : this.notificaciones.mensajeDeError(error),
        );
      },
    });
  }

  cargarPublicaciones(): void {
    const perfil = this.perfil();
    if (!perfil) return;
    this.cargando.set(true);
    this.error.set(null);
    this.publicacionesService
      .listarDeUsuario(perfil.id, ULTIMAS_PUBLICACIONES, COMENTARIOS_POR_PUBLICACION)
      .subscribe({
        next: (pagina) => {
          this.publicaciones.set(pagina.publicaciones);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar las publicaciones.');
          this.cargando.set(false);
        },
      });
  }

  reintentar(): void {
    this.cargar(this.id(), this.esPropio());
  }

  // Datos del modal de confirmación de la baja (directiva appConfirmar).
  confirmacionBaja(publicacion: Publicacion): DatosDialogo {
    return this.esPropio()
      ? {
          titulo: '¿Eliminar esta publicación?',
          mensaje: `«${publicacion.titulo}» y sus comentarios dejarán de estar visibles.`,
          icono: 'eliminar',
          textoCancelar: 'Cancelar',
          textoConfirmar: 'Eliminar',
          peligro: true,
        }
      : {
          titulo: '¿Dar de baja esta publicación?',
          mensaje: `Como administrador vas a dar de baja «${publicacion.titulo}» de @${this.perfil()?.username}. La publicación y sus comentarios dejarán de estar disponibles.`,
          icono: 'eliminar',
          textoCancelar: 'Cancelar',
          textoConfirmar: 'Dar de baja',
          peligro: true,
        };
  }

  // Baja lógica (el servidor vuelve a validar que sea el autor o un admin).
  // Después se piden de nuevo las últimas 3: la cuarta sube a ocupar el lugar.
  eliminar(publicacion: Publicacion): void {
    this.publicacionesService.eliminar(publicacion.id).subscribe({
      next: () => {
        this.notificaciones.exito(
          this.esPropio() ? 'Publicación eliminada.' : 'Publicación dada de baja.',
        );
        this.cargarPublicaciones();
      },
      error: (error: HttpErrorResponse) =>
        this.notificaciones.error(this.notificaciones.mensajeDeError(error)),
    });
  }

  iniciales(persona: { nombre: string; apellido: string } | null): string {
    return persona ? (persona.nombre.charAt(0) + persona.apellido.charAt(0)).toUpperCase() : '?';
  }

  // Autor de un comentario → enlace a su perfil (null si la cuenta no existe).
  enlacePerfil(autor: AutorResumen | null): string[] | null {
    return autor ? ['/usuario', autor.id] : null;
  }

  // Comentarios que no se muestran en la tarjeta (se ven en el detalle).
  comentariosRestantes(publicacion: Publicacion): number {
    return publicacion.comentariosCount - (publicacion.comentarios?.length ?? 0);
  }
}
