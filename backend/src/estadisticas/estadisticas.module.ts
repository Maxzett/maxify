import { Module } from '@nestjs/common';
import { PublicacionesModule } from '../publicaciones/publicaciones.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { EstadisticasController } from './estadisticas.controller';
import { EstadisticasService } from './estadisticas.service';

// Gráficos del dashboard (solo administradores). No tiene colecciones
// propias: hace aggregations sobre los modelos que exportan los módulos de
// publicaciones (publicaciones, likes, comentarios) y usuarios (usuarios,
// ingresos, visitas).
@Module({
  imports: [PublicacionesModule, UsuariosModule],
  controllers: [EstadisticasController],
  providers: [EstadisticasService],
})
export class EstadisticasModule {}
