import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';
import { UsuarioMongo } from './usuario.schema';

// Sprint 5: un documento por cada login exitoso (la fecha es createdAt).
// Se guarda como colección propia, igual que los "me gusta", para poder
// contarlos por usuario y por rango de fechas con una aggregation.
@Schema({
  collection: 'ingresos',
  versionKey: false,
  timestamps: { createdAt: true, updatedAt: false },
})
export class IngresoMongo {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: UsuarioMongo.name,
    required: true,
  })
  usuario!: Types.ObjectId;

  createdAt!: Date;
}

export type IngresoDocument = HydratedDocument<IngresoMongo>;
export const IngresoSchema = SchemaFactory.createForClass(IngresoMongo);

// Las estadísticas filtran por fecha y agrupan por usuario.
IngresoSchema.index({ createdAt: -1 });
