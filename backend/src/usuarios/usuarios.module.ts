import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ImagenesModule } from '../imagenes/imagenes.module';
import { IngresoMongo, IngresoSchema } from './schemas/ingreso.schema';
import { UsuarioMongo, UsuarioSchema } from './schemas/usuario.schema';
import { UsuariosController } from './usuarios.controller';
import { UsuariosService } from './usuarios.service';
import {
  VisitaPerfilMongo,
  VisitaPerfilSchema,
} from './schemas/visita-perfil.schema';

// Perfil propio (editar), perfil de otros usuarios y administración de
// usuarios. El servicio también lo usan auth (registro, login y registro del
// ingreso) y el JwtAuthGuard (cuenta habilitada).
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: UsuarioMongo.name, schema: UsuarioSchema },
      // Ingresos (logins) y visitas a perfiles. Se exportan con el
      // MongooseModule para que EstadisticasModule los use.
      { name: IngresoMongo.name, schema: IngresoSchema },
      { name: VisitaPerfilMongo.name, schema: VisitaPerfilSchema },
    ]),
    // Foto de perfil en Cloudinary.
    ImagenesModule,
  ],
  controllers: [UsuariosController],
  providers: [UsuariosService],
  exports: [UsuariosService, MongooseModule],
})
export class UsuariosModule {}
