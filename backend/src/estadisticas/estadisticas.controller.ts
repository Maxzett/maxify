import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { RangoFechasDto } from './dto/rango-fechas.dto';
import { EstadisticasService } from './estadisticas.service';

// Rutas GET para los gráficos del dashboard. @Roles en el controller: todas
// exigen un token de administrador (usuario común → 403).
@Controller('estadisticas')
@Roles('administrador')
export class EstadisticasController {
  constructor(private readonly estadisticas: EstadisticasService) {}

  // Publicaciones que hizo cada usuario en el lapso.
  @Get('publicaciones-por-usuario')
  publicacionesPorUsuario(@Query() rango: RangoFechasDto) {
    return this.estadisticas.publicacionesPorUsuario(rango);
  }

  // Comentarios realizados por día.
  @Get('comentarios')
  comentariosPorDia(@Query() rango: RangoFechasDto) {
    return this.estadisticas.comentariosPorDia(rango);
  }

  // Publicaciones con más comentarios recibidos en el lapso.
  @Get('comentarios-por-publicacion')
  comentariosPorPublicacion(@Query() rango: RangoFechasDto) {
    return this.estadisticas.comentariosPorPublicacion(rango);
  }

  // Ingresos (login) de cada usuario en el lapso.
  @Get('ingresos-por-usuario')
  ingresosPorUsuario(@Query() rango: RangoFechasDto) {
    return this.estadisticas.ingresosPorUsuario(rango);
  }

  // Visitas que recibió el perfil de cada usuario (sin contar las propias).
  @Get('visitas-por-perfil')
  visitasPorPerfil(@Query() rango: RangoFechasDto) {
    return this.estadisticas.visitasPorPerfil(rango);
  }

  // "Me gusta" otorgados por día.
  @Get('me-gusta')
  meGustaPorDia(@Query() rango: RangoFechasDto) {
    return this.estadisticas.meGustaPorDia(rango);
  }
}
