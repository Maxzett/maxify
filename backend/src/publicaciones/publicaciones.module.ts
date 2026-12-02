import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ImagenesModule } from '../imagenes/imagenes.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { ComentariosController } from './comentarios/comentarios.controller';
import { ComentariosService } from './comentarios/comentarios.service';
import { PublicacionesController } from './publicaciones.controller';
import { PublicacionesService } from './publicaciones.service';
import { ComentarioMongo, ComentarioSchema } from './schemas/comentario.schema';
import { LikeMongo, LikeSchema } from './schemas/like.schema';
import {
  PublicacionMongo,
  PublicacionSchema,
} from './schemas/publicacion.schema';

// Publicaciones, "me gusta" y comentarios.
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PublicacionMongo.name, schema: PublicacionSchema },
      { name: LikeMongo.name, schema: LikeSchema },
      { name: ComentarioMongo.name, schema: ComentarioSchema },
    ]),
    // Registra el modelo de usuarios, necesario para populate('autor').
    UsuariosModule,
    // Subida de la imagen de la publicación a Cloudinary.
    ImagenesModule,
  ],
  controllers: [PublicacionesController, ComentariosController],
  providers: [PublicacionesService, ComentariosService],
  // Los modelos se exportan para que EstadisticasModule los use.
  exports: [MongooseModule],
})
export class PublicacionesModule {}
