import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { PipelineStage } from 'mongoose';
import { IngresoMongo } from '../usuarios/ingreso.schema';
import { VisitaPerfilMongo } from '../usuarios/visita-perfil.schema';
import { ComentarioMongo } from './comentario.schema';
import { RangoFechasDto } from './dto/rango-fechas.dto';
import { LikeMongo } from './like.schema';
import { PublicacionMongo } from './publicacion.schema';

// Los días se cuentan con la hora de Argentina (UTC-3), no en UTC: un
// comentario de las 22 h del día 5 cuenta para el 5, no para el 6.
const ZONA = '-03:00';
const MAX_DIAS = 366;
const MAX_PUBLICACIONES = 10;
// Sprint 5: cuántos usuarios se muestran en ingresos y visitas (los de más).
const MAX_USUARIOS = 10;
// Los $lookup usan los nombres de las colecciones (fijos en cada @Schema).

export interface PublicacionesPorUsuario {
  usuarioId: string;
  username: string;
  nombre: string;
  apellido: string;
  cantidad: number;
}

// Comentarios por día y (Sprint 5) me gusta por día comparten el formato.
export interface CantidadPorDia {
  total: number;
  dias: { fecha: string; cantidad: number }[];
}

export interface ComentariosPorPublicacion {
  publicacionId: string;
  titulo: string;
  autor: string;
  cantidad: number;
}

// Sprint 5: ingresos (logins) de cada usuario en el lapso.
export interface IngresosPorUsuario {
  usuarioId: string;
  username: string;
  nombre: string;
  apellido: string;
  cantidad: number;
}

// Sprint 5: visitas que recibió el perfil de cada usuario en el lapso.
export interface VisitasPorPerfil {
  usuarioId: string;
  username: string;
  nombre: string;
  apellido: string;
  cantidad: number;
  // Personas distintas que lo visitaron.
  visitantes: number;
}

// Resultado del $group por día: _id = 'AAAA-MM-DD'.
interface GrupoDia {
  _id: string;
  cantidad: number;
}

// Aggregations de Mongo ($match por rango de fechas + $group). Solo cuentan
// publicaciones activas y comentarios / likes de publicaciones activas: lo
// dado de baja deja de estar disponible también en las estadísticas.
@Injectable()
export class EstadisticasService {
  constructor(
    @InjectModel(PublicacionMongo.name)
    private readonly publicaciones: Model<PublicacionMongo>,
    @InjectModel(ComentarioMongo.name)
    private readonly comentarios: Model<ComentarioMongo>,
    // Sprint 5
    @InjectModel(LikeMongo.name)
    private readonly likes: Model<LikeMongo>,
    @InjectModel(IngresoMongo.name)
    private readonly ingresos: Model<IngresoMongo>,
    @InjectModel(VisitaPerfilMongo.name)
    private readonly visitas: Model<VisitaPerfilMongo>,
  ) {}

  // Gráfico 1: cuántas publicaciones hizo cada usuario en el lapso.
  async publicacionesPorUsuario(
    rango: RangoFechasDto,
  ): Promise<PublicacionesPorUsuario[]> {
    const { inicio, fin } = this.limites(rango);
    return this.publicaciones.aggregate<PublicacionesPorUsuario>([
      { $match: { eliminada: false, createdAt: { $gte: inicio, $lt: fin } } },
      { $group: { _id: '$autor', cantidad: { $sum: 1 } } },
      ...this.datosDelUsuario(),
      { $sort: { cantidad: -1, 'usuario.username': 1 } },
      this.proyectarUsuario(),
    ]);
  }

  // Gráfico 2: comentarios realizados por día en el lapso (los días sin
  // comentarios se completan con 0 para que la línea sea continua).
  async comentariosPorDia(rango: RangoFechasDto): Promise<CantidadPorDia> {
    const { inicio, fin } = this.limites(rango);
    const grupos = await this.comentarios.aggregate<GrupoDia>(
      this.pipelinePorDia(inicio, fin),
    );
    return this.completarDias(grupos, inicio, fin);
  }

  // Gráfico 3: las publicaciones con más comentarios recibidos en el lapso.
  async comentariosPorPublicacion(
    rango: RangoFechasDto,
  ): Promise<ComentariosPorPublicacion[]> {
    const { inicio, fin } = this.limites(rango);
    return this.comentarios.aggregate<ComentariosPorPublicacion>([
      { $match: { createdAt: { $gte: inicio, $lt: fin } } },
      { $group: { _id: '$publicacion', cantidad: { $sum: 1 } } },
      {
        $lookup: {
          from: 'publicaciones',
          localField: '_id',
          foreignField: '_id',
          as: 'publicacion',
        },
      },
      { $unwind: '$publicacion' },
      { $match: { 'publicacion.eliminada': false } },
      {
        $lookup: {
          from: 'usuarios',
          localField: 'publicacion.autor',
          foreignField: '_id',
          as: 'autor',
        },
      },
      { $unwind: { path: '$autor', preserveNullAndEmptyArrays: true } },
      { $sort: { cantidad: -1, 'publicacion.createdAt': -1 } },
      { $limit: MAX_PUBLICACIONES },
      {
        $project: {
          _id: 0,
          publicacionId: { $toString: '$_id' },
          titulo: '$publicacion.titulo',
          autor: { $ifNull: ['$autor.username', 'desconocido'] },
          cantidad: 1,
        },
      },
    ]);
  }

  // ---------------------------------------------------------------- Sprint 5

  // Gráfico 4: cuántas veces ingresó (login) cada usuario en el lapso.
  async ingresosPorUsuario(
    rango: RangoFechasDto,
  ): Promise<IngresosPorUsuario[]> {
    const { inicio, fin } = this.limites(rango);
    return this.ingresos.aggregate<IngresosPorUsuario>([
      { $match: { createdAt: { $gte: inicio, $lt: fin } } },
      { $group: { _id: '$usuario', cantidad: { $sum: 1 } } },
      ...this.datosDelUsuario(),
      { $sort: { cantidad: -1, 'usuario.username': 1 } },
      { $limit: MAX_USUARIOS },
      this.proyectarUsuario(),
    ]);
  }

  // Gráfico 5: visitas que recibió el perfil de cada usuario en el lapso.
  // Las visitas a uno mismo nunca se guardan (UsuariosService.verPerfil).
  async visitasPorPerfil(rango: RangoFechasDto): Promise<VisitasPorPerfil[]> {
    const { inicio, fin } = this.limites(rango);
    return this.visitas.aggregate<VisitasPorPerfil>([
      { $match: { createdAt: { $gte: inicio, $lt: fin } } },
      {
        $group: {
          _id: '$perfil',
          cantidad: { $sum: 1 },
          // $addToSet junta los visitantes sin repetir; $size los cuenta.
          visitantes: { $addToSet: '$visitante' },
        },
      },
      ...this.datosDelUsuario(),
      { $sort: { cantidad: -1, 'usuario.username': 1 } },
      { $limit: MAX_USUARIOS },
      this.proyectarUsuario({ visitantes: { $size: '$visitantes' } }),
    ]);
  }

  // Gráfico 6: "me gusta" otorgados por día. Mismo cálculo que los
  // comentarios por día, pero sobre la colección likes.
  async meGustaPorDia(rango: RangoFechasDto): Promise<CantidadPorDia> {
    const { inicio, fin } = this.limites(rango);
    const grupos = await this.likes.aggregate<GrupoDia>(
      this.pipelinePorDia(inicio, fin),
    );
    return this.completarDias(grupos, inicio, fin);
  }

  // ------------------------------------------------------------- auxiliares

  // Comentarios y likes tienen "publicacion" y "createdAt": la misma
  // aggregation sirve para los dos. Cuenta por día (hora argentina) y
  // descarta lo que pertenece a publicaciones dadas de baja.
  private pipelinePorDia(inicio: Date, fin: Date): PipelineStage[] {
    return [
      { $match: { createdAt: { $gte: inicio, $lt: fin } } },
      ...this.soloPublicacionesActivas(),
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt',
              timezone: ZONA,
            },
          },
          cantidad: { $sum: 1 },
        },
      },
    ];
  }

  // Arma un elemento por cada día del lapso: los días sin datos van con 0
  // para que el gráfico sea continuo.
  private completarDias(
    grupos: GrupoDia[],
    inicio: Date,
    fin: Date,
  ): CantidadPorDia {
    const porFecha = new Map(grupos.map((g) => [g._id, g.cantidad]));
    const dias: CantidadPorDia['dias'] = [];
    for (
      let dia = new Date(inicio);
      dia < fin;
      dia.setUTCDate(dia.getUTCDate() + 1)
    ) {
      // inicio es la medianoche argentina = 03:00 UTC del mismo día.
      const fecha = dia.toISOString().slice(0, 10);
      dias.push({ fecha, cantidad: porFecha.get(fecha) ?? 0 });
    }
    return { total: grupos.reduce((suma, g) => suma + g.cantidad, 0), dias };
  }

  // Trae los datos del usuario cuyo id quedó en _id después del $group.
  private datosDelUsuario(): PipelineStage[] {
    return [
      {
        $lookup: {
          from: 'usuarios',
          localField: '_id',
          foreignField: '_id',
          as: 'usuario',
        },
      },
      { $unwind: '$usuario' },
    ];
  }

  // Formato de salida de los gráficos "por usuario" (+ campos extra).
  private proyectarUsuario(
    extra: Record<string, unknown> = {},
  ): PipelineStage.Project {
    return {
      $project: {
        _id: 0,
        usuarioId: { $toString: '$_id' },
        username: '$usuario.username',
        nombre: '$usuario.nombre',
        apellido: '$usuario.apellido',
        cantidad: 1,
        ...extra,
      },
    };
  }

  // Convierte desde/hasta (días completos en hora argentina) a [inicio, fin).
  private limites(rango: RangoFechasDto): { inicio: Date; fin: Date } {
    const inicio = new Date(`${rango.desde}T00:00:00.000${ZONA}`);
    const fin = new Date(`${rango.hasta}T00:00:00.000${ZONA}`);
    fin.setUTCDate(fin.getUTCDate() + 1);
    if (inicio >= fin)
      throw new BadRequestException(
        'La fecha "desde" no puede ser posterior a "hasta"',
      );
    if ((fin.getTime() - inicio.getTime()) / 86_400_000 > MAX_DIAS)
      throw new BadRequestException(
        `El lapso puede ser de hasta ${MAX_DIAS} días`,
      );
    return { inicio, fin };
  }

  // Descarta los comentarios (o likes) de publicaciones dadas de baja.
  private soloPublicacionesActivas(): PipelineStage[] {
    return [
      {
        $lookup: {
          from: 'publicaciones',
          localField: 'publicacion',
          foreignField: '_id',
          as: 'pub',
        },
      },
      { $unwind: '$pub' },
      { $match: { 'pub.eliminada': false } },
    ];
  }
}
