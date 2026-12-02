import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import type { RegistroDto } from '../auth/dto/registro.dto';
import { ImagenesService } from '../imagenes/imagenes.service';
import type { UsuarioToken } from '../auth/interfaces/usuario-token';
import { IngresoMongo } from './schemas/ingreso.schema';
import { UsuarioMongo } from './schemas/usuario.schema';
import { UsuariosService } from './usuarios.service';
import { VisitaPerfilMongo } from './schemas/visita-perfil.schema';

describe('UsuariosService', () => {
  let servicio: UsuariosService;
  const modelo = {
    exists: jest.fn().mockResolvedValue(null),
    create: jest.fn(),
    findById: jest.fn(),
  };
  // Ingresos y visitas al perfil.
  const ingresos = { create: jest.fn() };
  const visitas = { create: jest.fn() };
  const imagenes = {
    normalizar: jest.fn(),
    subir: jest.fn(),
    eliminar: jest.fn(),
  };

  const registro: RegistroDto = {
    nombre: 'Lucía',
    apellido: 'Méndez',
    correo: 'lucia@mail.com',
    username: 'lumendez',
    password: 'Clave1234',
    repetirPassword: 'Clave1234',
    fechaNacimiento: '2003-05-14',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const modulo = await Test.createTestingModule({
      providers: [
        UsuariosService,
        { provide: getModelToken(UsuarioMongo.name), useValue: modelo },
        { provide: getModelToken(IngresoMongo.name), useValue: ingresos },
        { provide: getModelToken(VisitaPerfilMongo.name), useValue: visitas },
        { provide: ImagenesService, useValue: imagenes },
      ],
    }).compile();
    servicio = modulo.get(UsuariosService);
    // presentar() se prueba aparte: acá solo interesa lo que se guarda.
    jest
      .spyOn(servicio, 'presentar')
      .mockImplementation(
        (u) => u as unknown as ReturnType<UsuariosService['presentar']>,
      );
  });

  it('rechaza el registro si las contraseñas no coinciden (400)', async () => {
    await expect(
      servicio.registrar({ ...registro, repetirPassword: 'Otra1234' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(modelo.create).not.toHaveBeenCalled();
  });

  it('guarda el hash de la contraseña, nunca el texto plano', async () => {
    modelo.create.mockImplementation((datos: object) => Promise.resolve(datos));
    await servicio.registrar(registro);
    const [[{ password, perfil }]] = modelo.create.mock.calls as [
      [{ password: string; perfil: string }],
    ];
    expect(password).not.toBe('Clave1234');
    expect(perfil).toBe('usuario');
    await expect(bcrypt.compare('Clave1234', password)).resolves.toBe(true);
  });

  it('el administrador puede crear usuarios con perfil administrador', async () => {
    modelo.create.mockImplementation((datos: object) => Promise.resolve(datos));
    await servicio.registrar(registro, undefined, 'administrador');
    const [[{ perfil }]] = modelo.create.mock.calls as [[{ perfil: string }]];
    expect(perfil).toBe('administrador');
  });

  it('un administrador no puede deshabilitarse a sí mismo (403)', async () => {
    await expect(
      servicio.cambiarActivo('abc', false, 'abc'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  // ---- Perfil de otros usuarios ----
  const ID_PERFIL = '6650a1b2c3d4e5f6a7b8c9d0';
  const ID_VISITANTE = '6650a1b2c3d4e5f6a7b8c9d1';
  const token = (sub: string, perfil = 'usuario') =>
    ({ sub, perfil }) as UsuarioToken;
  const documento = (activo = true) => ({
    _id: { toString: () => ID_PERFIL },
    correo: 'lucia@mail.com',
    creadoEn: '2026-01-01',
    activo,
  });
  const encontrar = (doc: object | null) =>
    modelo.findById.mockReturnValue({ exec: () => Promise.resolve(doc) });

  it('ver el perfil de otro usuario registra la visita y oculta el correo', async () => {
    encontrar(documento());
    const perfil = await servicio.verPerfil(ID_PERFIL, token(ID_VISITANTE));
    expect(visitas.create).toHaveBeenCalledTimes(1);
    expect(perfil).not.toHaveProperty('correo');
  });

  it('ver el perfil propio no cuenta como visita', async () => {
    encontrar(documento());
    await servicio.verPerfil(ID_PERFIL, token(ID_PERFIL));
    expect(visitas.create).not.toHaveBeenCalled();
  });

  it('un usuario común no ve perfiles deshabilitados (404)', async () => {
    encontrar(documento(false));
    await expect(
      servicio.verPerfil(ID_PERFIL, token(ID_VISITANTE)),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(visitas.create).not.toHaveBeenCalled();
  });

  it('un administrador sí ve perfiles deshabilitados', async () => {
    encontrar(documento(false));
    await expect(
      servicio.verPerfil(ID_PERFIL, token(ID_VISITANTE, 'administrador')),
    ).resolves.toBeDefined();
  });
});
