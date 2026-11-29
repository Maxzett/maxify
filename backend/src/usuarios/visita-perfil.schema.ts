import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';
import { UsuarioMongo } from './usuario.schema';

// Sprint 5: un documento cada vez que alguien abre el perfil de OTRO usuario
// (las visitas a uno mismo no se guardan). La fecha es createdAt.
@Schema({
  collection: 'visitas_perfil',
  versionKey: false,
  timestamps: { createdAt: true, updatedAt: false },
})
export class VisitaPerfilMongo {
  // Dueño del perfil que se visitó.
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: UsuarioMongo.name,
    required: true,
  })
  perfil!: Types.ObjectId;

  // Quién lo visitó (el usuario del token).
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: UsuarioMongo.name,
    required: true,
  })
  visitante!: Types.ObjectId;

  createdAt!: Date;
}

export type VisitaPerfilDocument = HydratedDocument<VisitaPerfilMongo>;
export const VisitaPerfilSchema =
  SchemaFactory.createForClass(VisitaPerfilMongo);

// Se cuentan por perfil (Mi perfil) y por rango de fechas (estadísticas).
VisitaPerfilSchema.index({ perfil: 1, createdAt: -1 });
