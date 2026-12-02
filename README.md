# Maxify · Red social

Trabajo Práctico N.º 2 de **Programación IV** (UTN Avellaneda).
Maxify es una red social donde los usuarios publican, reaccionan con "me gusta" y comentan.

| Pieza | Tecnología | Hosting |
|---|---|---|
| Frontend | Angular 21 (standalone, signals) + Angular Material | Vercel |
| Backend | NestJS 11 + Mongoose 8 | Render |
| Base de datos | MongoDB | MongoDB Atlas (M0) |
| Imágenes | Cloudinary | — |

> **URLs de producción**
> - Frontend: [https://maxify-ten.vercel.app](https://maxify-ten.vercel.app)
> - API: [https://maxify.onrender.com](https://maxify.onrender.com)
>
> **Acceso rápido:** el login tiene el bloque "Entrar rápido como" con los botones "Admin" y "Usuario". Credenciales: `admin` / `Clave1234` (administrador) y `lumendez` / `Clave1234` (usuario).
>
> **Token:** vence a los **3 minutos** y el aviso para extender la sesión aparece cuando falta **1 minuto** (configuración pedida para la corrección; la consigna indica 15 y 10 minutos).

---

## Contenido por sprint

Lo implementado en cada sprint, ordenado como en la consigna. Los detalles de cada decisión están en [Decisiones técnicas](#decisiones-técnicas).

### Sprint 1 – Registro, login y estructura ✅

**Front**
- Proyecto Angular 21 (standalone components y signals) con Angular Material y tema propio.
- Pantallas Registro, Login, Publicaciones y Mi perfil, con navegación entre ellas.
- Deploy en Vercel y favicon propio.
- **Login** por correo **o** nombre de usuario (los dos son únicos), con validaciones y mensajes; contraseña de 8 caracteres o más, con una mayúscula y un número.
- **Registro** con nombre, apellido, correo, nombre de usuario, contraseña, repetir contraseña, fecha de nacimiento, descripción breve y foto de perfil (campo `file`). Los usuarios tienen un atributo `perfil`: `usuario` por defecto o `administrador`.

**Back**
- Proyecto NestJS 11 con los módulos **Autenticación**, **Usuarios** y **Publicaciones** (más un módulo compartido de imágenes).
- `POST /auth/registro`: valida los datos, guarda la contraseña **hasheada con bcrypt** y la foto en Cloudinary (en la base queda la URL).
- `POST /auth/login`: compara la contraseña con `bcrypt.compare` y devuelve todos los datos del usuario (nunca la contraseña).

### Sprint 2 – Publicaciones, me gusta y Mi perfil ✅

**Front**
- Página Publicaciones: listado ordenado por fecha, con opción de ordenar por cantidad de me gusta y paginación (5 por tanda). En el Sprint 5 la paginación numerada se reemplazó por **scroll infinito**.
- Cada publicación es un componente (`PublicacionCard`).
- Dar y quitar me gusta, y eliminar las publicaciones propias (con modal de confirmación).
- Crear publicación con título, mensaje e imagen opcional.
- Mi perfil: todos los datos del usuario con su foto y sus **últimas 3 publicaciones con sus comentarios**.

**Back**
- `POST /publicaciones`: alta asociada al usuario del token, con imagen opcional.
- `DELETE /publicaciones/:id`: **baja lógica**, solo del autor o de un administrador.
- `GET /publicaciones`: orden por fecha o por me gusta, filtro por usuario y paginación con `offset` y `limit`.
- `POST` y `DELETE /publicaciones/:id/like`: un solo me gusta por usuario (índice único) y quitarlo solo si se había dado.

### Sprint 3 – Comentarios, token y sesión ✅

**Front**
- Página Publicación: la publicación en grande con sus comentarios, escribir comentarios, carga inicial limitada con botón **"Cargar más"** y edición de los comentarios propios (se marcan como "editado").
- Login y registro guardan el token en el navegador.
- **Pantalla Cargando** (solo logo y spinner, mínimo 2 segundos): valida el token contra `/auth/autorizar` y lleva a Publicaciones o al login. Aparece al abrir la app, al recargar y al entrar después del login o el registro.
- **Sesión**: al iniciar sesión se programa el aviso; un modal con cuenta regresiva ofrece extender la sesión y, si se acepta, se refresca el token. Si se deja vencer, se cierra la sesión.
- Cualquier respuesta **401** redirige al login.

**Back**
- Controller de comentarios: `POST` (con usuario y fecha), `PUT` (marca `modificado: true`) y `GET` paginado, más recientes primero.
- Login y registro devuelven un **JWT** con la identidad y el rol del usuario.
- `POST /auth/autorizar` (401 si el token no es válido; si es válido, devuelve los datos del usuario) y `POST /auth/refrescar` (token nuevo con el mismo payload).

### Sprint 4 – Administración, estadísticas y PWA ✅

**Front**
- Página Publicación y Publicaciones: un **administrador** puede dar de baja **cualquier** publicación (dejan de estar disponibles la publicación y sus comentarios).
- **Dashboard / Usuarios** (solo administradores): listado con búsqueda, **habilitar y deshabilitar** usuarios (un usuario deshabilitado no puede ingresar y se le avisa con un modal) y formulario de **alta de usuarios** con dos radio buttons para elegir el perfil: usuario o administrador.
- **Dashboard / Estadísticas** con lapso de fechas elegible y gráficos de tipos distintos:
  - publicaciones por usuario → **dona**,
  - comentarios realizados por día → **línea**,
  - comentarios por publicación → **barras**.
- **PWA**: manifest con íconos propios y service worker (la app se puede instalar).
- **3 pipes propios**: `tiempoRelativo`, `nombreCompleto` y `truncar`.
- **3 directivas propias**: `*appSoloAdmin` (estructural), `appConfirmar` y `appImagenFallback` (de atributo).

**Back**
- Controller de usuarios, solo para administradores (se valida el rol del token con `@Roles('administrador')`):
  - `GET /usuarios`: listado.
  - `POST /usuarios`: alta eligiendo el perfil.
  - `DELETE /usuarios/:id`: deshabilitar (baja lógica). Ese usuario recibe 403 al intentar ingresar y en cualquier pedido.
  - `POST /usuarios/:id/habilitar`: alta lógica.
- Controller de estadísticas, solo para administradores: rutas `GET` con `desde` y `hasta` para los tres gráficos (aggregations de MongoDB).

### Sprint 5 – Recuperatorio: perfiles, scroll infinito y actividad ✅

**Front**
- **Perfil de otros usuarios** (`/usuario/:id`): tocando el **nombre o la foto** de cualquier usuario (en el feed, en el detalle de una publicación, en los comentarios y en el listado del panel) se abre su perfil con sus datos y sus **últimas 3 publicaciones** con sus comentarios. Es el mismo componente que Mi perfil.
- En ese perfil se mantienen las **acciones del administrador**: un administrador puede dar de baja cualquiera de esas publicaciones (con modal de confirmación).
- Mi perfil muestra además cuántas **visitas** recibió y de cuántas personas.
- **Scroll infinito** en Publicaciones: se reemplazó la paginación numerada. Al llegar al final de la lista se traen solas las 5 siguientes, sin botón; al terminar se avisa "Llegaste al final".
- **Dashboard / Estadísticas**: tres gráficos nuevos, de tipos distintos a los anteriores, con el mismo lapso elegible:
  - ingresos (log in) por usuario → **barras verticales**,
  - visitas al perfil de cada usuario (sin contar las propias) → **área polar**,
  - me gusta otorgados por día → **línea escalonada**.

**Back**
- Cada **login exitoso** se guarda en la colección `ingresos`.
- `GET /usuarios/:id`: perfil de cualquier usuario para cualquiera con sesión. Si quien lo mira **no es el dueño**, se guarda la visita en la colección `visitas_perfil`.
- `GET /usuarios/me/visitas`: visitas que recibió mi perfil.
- Tres rutas nuevas de estadísticas (solo administradores): ingresos por usuario, visitas por perfil y me gusta por día.

### Ajustes de la entrega final

Cambios pedidos en la presentación del Sprint 3 y en las indicaciones de la entrega:

- **Edición de perfil** (`/perfil/editar`): nombre, apellido, fecha de nacimiento, descripción y foto. Pide el enunciado general ("cada usuario debe poder ver y editar su perfil").
- **Token de 3 minutos con aviso a 1 minuto**, y el modal de sesión con **cuenta regresiva en vivo** calculada desde el vencimiento real del token.
- **Token en una cookie con vencimiento** (antes estaba en `localStorage`): su tiempo de vida se ve en *DevTools → Application → Cookies*, el navegador la descarta al vencer y se borra al cerrar sesión.
- **Pantalla Cargando de 2 segundos**, solo con logo y spinner, también al entrar después del login.
- **Botones de acceso rápido** por rol en el login.
- Mejoras de diseño: fondo con degradado cálido y trama de puntos, y botón "+ Crear publicación" con texto.

---

## Arquitectura

```
┌──────────────────────┐        HTTPS + JSON       ┌──────────────────────┐        ┌────────────────┐
│  Angular (SPA)       │ ────────────────────────▶ │   NestJS (API REST)  │ ─────▶ │ MongoDB Atlas  │
│  Vercel              │ ◀──────────────────────── │   Render             │        └────────────────┘
└──────────────────────┘                           └──────────┬───────────┘
                                                              │ subida de imágenes
                                                              ▼
                                                      ┌────────────────┐
                                                      │   Cloudinary   │
                                                      └────────────────┘
```

Es un **monorepo con dos proyectos independientes**, cada uno con su `package.json`:

```
/
├── backend/     API REST (NestJS)
├── frontend/    SPA (Angular)
└── render.yaml  Blueprint de Render para el backend
```

### Backend (`/backend`)

```
src/
├── main.ts                 ValidationPipe global + CORS (FRONTEND_ORIGIN)
├── app.module.ts           Carga el .env con loadEnvFile y conecta Mongo
├── app.controller.ts       GET / (health check público)
├── common/
│   └── transformaciones.ts recortar, minusculas, aNumero (para @Transform de los DTOs)
├── auth/                   Registro, login, autorizar y refrescar (bcrypt + JWT)
│   ├── dto/                RegistroDto, LoginDto (class-validator)
│   ├── guards/             JwtAuthGuard (token + cuenta habilitada) y RolesGuard (@Roles → 403), ambos globales
│   ├── decorators/         @Publico(), @Roles(), @UsuarioActual()
│   ├── interfaces/         UsuarioToken (payload del JWT), RequestConUsuario, Sesion
│   └── excepciones/        cuentaDeshabilitada() → 403 con código CUENTA_DESHABILITADA
├── usuarios/               Alta de cuentas, editar perfil, perfil de otros y ABM de admin
│   ├── dto/                CrearUsuarioDto (registro + perfil), ActualizarPerfilDto
│   ├── schemas/            usuario, ingreso (un documento por login) y visita-perfil (nunca el propio)
│   └── interfaces/         Usuario, PerfilPublico, ResumenVisitas
├── publicaciones/          Publicaciones y me gusta
│   ├── dto/                CrearPublicacionDto, ListarPublicacionesDto
│   ├── schemas/            publicacion, like (índice único usuario + publicación) y comentario
│   ├── interfaces/         Publicacion, Comentario, PaginaPublicaciones, EstadoMeGusta…
│   ├── comentarios/        Controller + service (crear, editar y listar paginado) y sus DTOs
│   └── presentar-autor.ts  Datos públicos del autor (compartido con comentarios)
├── estadisticas/           Módulo propio: aggregations para los 6 gráficos (solo admin)
│   ├── dto/                RangoFechasDto (desde / hasta)
│   └── interfaces/         Formato de respuesta de cada gráfico
└── imagenes/               ImagenesService: Multer → Sharp (WebP) → Cloudinary
```

**Endpoints del Sprint 1**

| Método | Ruta | Respuesta |
|---|---|---|
| `POST` | `/auth/registro` (multipart, campo `foto` opcional) | **201** `{ token, usuario }` · 400 datos inválidos · 409 correo o usuario repetido |
| `POST` | `/auth/login` (`{ identificador, password }`) | **200** `{ token, usuario }` · 400 datos faltantes · 401 credenciales incorrectas · 403 cuenta deshabilitada |
| `GET` | `/` | **200** estado de la API (health check de Render) |

`identificador` puede ser el **correo o el nombre de usuario** (los dos son únicos).
La respuesta nunca incluye la contraseña ni el `_id` crudo de Mongo.

**Endpoints del Sprint 2** (todos con `Authorization: Bearer <token>`; sin token o con token vencido → **401**)

| Método | Ruta | Respuesta |
|---|---|---|
| `POST` | `/publicaciones` (multipart: `titulo`, `mensaje`, archivo `imagen` opcional) | **201** la publicación creada a nombre del usuario del token · 400 datos o imagen inválidos |
| `GET` | `/publicaciones?orden=fecha\|likes&usuario=<id>&offset=0&limit=5` | **200** `{ publicaciones, total }` · 400 parámetros inválidos |
| `DELETE` | `/publicaciones/:id` | **204** baja lógica · 403 no es el autor ni administrador · 404 no existe |
| `POST` | `/publicaciones/:id/like` | **201** `{ likesCount, meGusta: true }` · 404 no existe · 409 ya le había dado me gusta |
| `DELETE` | `/publicaciones/:id/like` | **200** `{ likesCount, meGusta: false }` · 404 no le había dado me gusta |

- `orden` por defecto es `fecha` (más nuevas primero); con `likes` ordena por cantidad de me gusta y desempata por fecha.
- `limit` va de 1 a 20 (por defecto 5) y `offset` indica cuántas saltear: el front pide `offset` = las que ya tiene.
- Cada publicación trae `meGusta` (si el usuario del token le dio me gusta) y `comentariosCount`.
- `comentarios=N` (0 a 10) agrega a cada publicación sus últimos N comentarios. Lo usa Mi perfil.

**Endpoints del Sprint 3** (todos con token; sin token, con token inválido o vencido → **401**)

| Método | Ruta | Respuesta |
|---|---|---|
| `POST` | `/auth/autorizar` | **200** datos actualizados del usuario del token · 401 token inválido o vencido · 403 cuenta deshabilitada |
| `POST` | `/auth/refrescar` | **200** `{ token }` nuevo con el mismo payload (id, correo, usuario, perfil) y un vencimiento nuevo |
| `GET` | `/publicaciones/:id` | **200** la publicación (con `meGusta` y `comentariosCount`) · 400 id inválido · 404 no existe o fue dada de baja |
| `GET` | `/publicaciones/:id/comentarios?offset=0&limit=5` | **200** `{ comentarios, total }`, del más reciente al más viejo · 400 parámetros inválidos · 404 la publicación no existe |
| `POST` | `/publicaciones/:id/comentarios` (`{ mensaje }`) | **201** el comentario, a nombre del usuario del token y con su fecha · 400 mensaje vacío o de más de 500 caracteres · 404 la publicación no existe |
| `PUT` | `/comentarios/:id` (`{ mensaje }`) | **200** el comentario con `modificado: true` · 400 mensaje inválido · 403 no es el autor · 404 no existe |

**Endpoints del Sprint 4 y edición de perfil** (todos con token; los marcados *admin* responden **403** a un usuario común)

| Método | Ruta | Respuesta |
|---|---|---|
| `PATCH` | `/usuarios/me` (multipart: `nombre`, `apellido`, `fechaNacimiento`, `descripcion`, archivo `foto`; todos opcionales) | **200** el usuario actualizado · 400 datos inválidos o campo no editable (correo, usuario, perfil) |
| `GET` | `/usuarios` *admin* | **200** todos los usuarios, los más nuevos primero |
| `POST` | `/usuarios` *admin* (multipart: datos del registro + `perfil` = `usuario` \| `administrador`) | **201** el usuario creado · 400 datos inválidos · 409 correo o usuario repetido |
| `DELETE` | `/usuarios/:id` *admin* | **200** el usuario con `activo: false` (baja lógica) · 403 deshabilitarse a sí mismo · 404 no existe |
| `POST` | `/usuarios/:id/habilitar` *admin* | **200** el usuario con `activo: true` (alta lógica) · 404 no existe |
| `GET` | `/estadisticas/publicaciones-por-usuario?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` *admin* | **200** `[{ usuarioId, username, nombre, apellido, cantidad }]` · 400 fechas inválidas o lapso de más de 366 días |
| `GET` | `/estadisticas/comentarios?desde=…&hasta=…` *admin* | **200** `{ total, dias: [{ fecha, cantidad }] }` con todos los días del lapso (los vacíos en 0) |
| `GET` | `/estadisticas/comentarios-por-publicacion?desde=…&hasta=…` *admin* | **200** las 10 publicaciones con más comentarios en el lapso: `[{ publicacionId, titulo, autor, cantidad }]` |

Un usuario deshabilitado recibe **403** con `codigo: "CUENTA_DESHABILITADA"` en el login y en cualquier pedido, aunque su token no haya vencido.

**Endpoints del Sprint 5** (todos con token; los marcados *admin* responden **403** a un usuario común)

| Método | Ruta | Respuesta |
|---|---|---|
| `GET` | `/usuarios/:id` | **200** perfil público `{ id, nombre, apellido, username, fechaNacimiento, descripcion, imagenUrl, perfil, activo }` (sin correo) y registra la visita si no es el propio · 404 no existe, o está deshabilitado y quien pide no es admin |
| `GET` | `/usuarios/me/visitas` | **200** `{ total, visitantes }` visitas que recibió mi perfil y cuántas personas distintas |
| `GET` | `/estadisticas/ingresos-por-usuario?desde=…&hasta=…` *admin* | **200** los 10 usuarios con más ingresos: `[{ usuarioId, username, nombre, apellido, cantidad }]` |
| `GET` | `/estadisticas/visitas-por-perfil?desde=…&hasta=…` *admin* | **200** los 10 perfiles más visitados: `[{ usuarioId, username, nombre, apellido, cantidad, visitantes }]` |
| `GET` | `/estadisticas/me-gusta?desde=…&hasta=…` *admin* | **200** `{ total, dias: [{ fecha, cantidad }] }` con todos los días del lapso (los vacíos en 0) |

`POST /auth/login` ahora también guarda el ingreso (la respuesta no cambia).

### Frontend (`/frontend`)

```
src/app/
├── core/
│   ├── models/             Interfaces Usuario, Sesion, Publicacion, Comentario
│   ├── guards/             authGuard (con sesión), guestGuard (sin sesión) y adminGuard (perfil admin)
│   ├── interceptors/       authInterceptor (token en cada pedido; 401 o cuenta deshabilitada → login)
│   ├── services/           AuthService, SesionService, PublicacionesService, ComentariosService,
│   │                       UsuariosService, EstadisticasService, NotificacionesService
│   ├── utils/              prepararImagen (HEIC → JPG), vencimientoDelToken, cookies
│   └── validators/         passwordSegura, passwordsIguales, edadMinima, errorDeImagen
├── features/
│   ├── cargando/           Pantalla inicial (logo + spinner, mínimo 2 s): valida el token
│   ├── auth/login/         Login (correo o usuario)
│   ├── auth/registro/      Registro con foto de perfil
│   ├── publicaciones/      Feed (orden, scroll infinito, me gusta, eliminar)
│   ├── publicacion/        Detalle: publicación grande + Comentarios (escribir, editar, "Cargar más")
│   ├── crear-publicacion/  Formulario con imagen opcional
│   ├── perfil/             Mi perfil y perfil de otros usuarios (/usuario/:id) con las últimas 3 publicaciones
│   ├── editar-perfil/      Editar nombre, apellido, fecha de nacimiento, descripción y foto
│   └── dashboard/          Panel de administración (rutas con loadChildren)
│       ├── usuarios/       Listado, búsqueda, habilitar / deshabilitar
│       ├── nuevo-usuario/  Alta con radio buttons Usuario / Administrador
│       └── estadisticas/   Lapso elegible + 6 gráficos (dona, línea, barras horizontales,
│                           barras verticales, área polar, línea escalonada) con ng2-charts
├── layout/header/          Navbar
└── shared/
    ├── components/         Dialogo, DialogoSesion (cuenta regresiva), FormularioUsuario,
    │                       y PublicacionCard
    ├── pipes/              tiempoRelativo, nombreCompleto, truncar
    └── directives/         *appSoloAdmin, appConfirmar, appImagenFallback y appScrollInfinito (Sprint 5)
```

Rutas, todas con `loadComponent` (lazy loading):

| Ruta | Guard |
|---|---|
| `/cargando` (entrada de la app) | — |
| `/login`, `/registro` | `guestGuard` |
| `/publicaciones`, `/publicacion/:id`, `/crear-publicacion`, `/perfil`, `/perfil/editar`, `/usuario/:id` | `authGuard` |
| `/dashboard/usuarios`, `/dashboard/usuarios/nuevo`, `/dashboard/estadisticas` | `authGuard` + `adminGuard` |

---

## Cómo correrlo en local

Requisitos: **Node 22 o superior** y una base MongoDB (local o Atlas).

```bash
# Backend
cd backend
cp .env.example .env        # completar MONGODB_URI, JWT_SECRET y Cloudinary
npm install
npm run start:dev           # http://localhost:3000

# Frontend (otra terminal)
cd frontend
npm install
npm start                   # http://localhost:4200
```

Sin credenciales de Cloudinary el registro funciona igual **sin foto**; si se manda una foto, la API responde 503 ("Falta configurar Cloudinary").

### Datos de prueba (seed)

Para probar sin crear usuarios a mano, con `MONGODB_URI` apuntando a un MongoDB **local** (por ejemplo `mongodb://127.0.0.1:27017/maxify_dev`):

```bash
cd backend
npm run seed
```

Borra y vuelve a cargar usuarios, publicaciones, me gusta y comentarios (se puede correr las veces que haga falta). Por seguridad **solo corre contra `localhost` / `127.0.0.1`**: si `MONGODB_URI` apunta a Atlas, se niega y no toca nada.

**Producción (Atlas):** para dejar la base desplegada con los mismos datos de demostración:

```powershell
cd backend
$env:MONGODB_URI_PROD="mongodb+srv://usuario:clave@cluster.../maxify"
npm run seed:prod
```

Antes de borrar pide escribir el nombre de la base para confirmar. La conexión se toma de la variable `MONGODB_URI_PROD` o, si no está definida, de la `MONGODB_URI` del `.env` cuando apunta a Atlas (con `MONGODB_URI` apuntando a Atlas, alcanza con `npm run seed:prod`). Si la red local no resuelve direcciones `mongodb+srv://` (error `querySrv ECONNREFUSED`), hay que usar la cadena estándar con los **tres hosts** del cluster, `tls=true`, `replicaSet` y `authSource=admin`:

```
mongodb://usuario:clave@ac-xxxx-shard-00-00.yyyy.mongodb.net:27017,ac-xxxx-shard-00-01.yyyy.mongodb.net:27017,ac-xxxx-shard-00-02.yyyy.mongodb.net:27017/maxify?tls=true&replicaSet=atlas-zzzz-shard-0&authSource=admin&retryWrites=true&w=majority
```

Los hosts salen del registro SRV y el `replicaSet` del registro TXT del cluster (`Resolve-DnsName _mongodb._tcp.cluster0.yyyy.mongodb.net -Type SRV` y `Resolve-DnsName cluster0.yyyy.mongodb.net -Type TXT`). Cambiar solo `mongodb+srv://` por `mongodb://` **no funciona**: el nombre `cluster0.yyyy.mongodb.net` no tiene IP propia y Mongoose responde "Could not connect to any servers… IP that isn't whitelisted", aunque la IP esté habilitada.

| Usuario | Perfil | Contraseña |
|---|---|---|
| `admin`, `mdiaz` | administrador | `Clave1234` |
| `lumendez`, `jpereyra`, `anarossi`, `msosa`, `camig`, `fbenitez`, `vlopez`, `nacosta`, `srodriguez` | usuario | `Clave1234` |
| `tmolina` | usuario, **deshabilitado** (para probar la baja lógica) | `Clave1234` |

Carga 46 publicaciones activas de los últimos 3 meses, una dada de baja, unos 190 me gusta y unos 130 comentarios repartidos en distintos días, y (Sprint 5) unos 190 ingresos y 260 visitas a perfiles de los últimos 60 días, para que el feed, el scroll infinito y los gráficos del dashboard tengan datos. Los datos "aleatorios" usan una semilla fija: cada corrida genera exactamente lo mismo. `lumendez` tiene comentarios en sus publicaciones para ver Mi perfil completo. Los correos son `<usuario>@maxify.test`.

### Variables de entorno del backend

| Variable | Ejemplo | Para qué |
|---|---|---|
| `MONGODB_URI` | `mongodb+srv://usuario:clave@cluster.mongodb.net/maxify` | Conexión a Mongo |
| `PORT` | `3000` | Puerto (Render lo define solo) |
| `FRONTEND_ORIGIN` | `https://maxify.vercel.app,http://localhost:4200` | Orígenes permitidos por CORS, separados por coma |
| `JWT_SECRET` | cadena larga aleatoria | Firma de los tokens |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | — | Subida de imágenes |

---

## Deploy

### 1. MongoDB Atlas
1. Crear una cuenta en [mongodb.com/atlas](https://www.mongodb.com/atlas) y un cluster **M0 (gratis)**.
2. *Database Access* → crear un usuario de base de datos con contraseña.
3. *Network Access* → agregar `0.0.0.0/0` (Render no tiene IP fija en el plan gratuito).
4. *Connect → Drivers* → copiar la cadena `mongodb+srv://…` y agregar el nombre de la base (`/maxify`) antes del `?`.

### 2. Cloudinary
1. Crear una cuenta en [cloudinary.com](https://cloudinary.com).
2. En *Dashboard → API Keys* copiar **Cloud name**, **API Key** y **API Secret**.

### 3. Backend en Render
1. Subir el repositorio a GitHub.
2. En [render.com](https://render.com): *New → Blueprint* y elegir el repositorio (usa `render.yaml`).
   También se puede crear a mano un *Web Service* con **Root Directory** `backend`, **Build** `npm ci && npm run build` y **Start** `npm run start:prod`.
3. Cargar las variables `MONGODB_URI`, `FRONTEND_ORIGIN` (la URL de Vercel, se completa en el paso 4) y las tres de Cloudinary. `JWT_SECRET` la genera Render.
4. Probar `https://<servicio>.onrender.com/` → `{"app":"Maxify API","estado":"ok"}`.

> El plan gratuito "duerme" el servicio tras 15 minutos sin uso: el primer pedido puede tardar ~50 segundos.

### 4. Frontend en Vercel
1. Poner la URL de Render en `frontend/src/environments/environment.prod.ts` (`apiUrl`) y hacer push.
2. En [vercel.com](https://vercel.com): *Add New → Project*, importar el repositorio y elegir **Root Directory** `frontend`.
   `vercel.json` ya define el build, la carpeta de salida y la reescritura de rutas a `index.html`.
3. Copiar la URL que asigna Vercel y cargarla en `FRONTEND_ORIGIN` de Render (después, *Manual Deploy* para que tome el cambio).

---

## Ramas de Git

```
sprint-N ──▶ develop ──▶ main
```

- **`main`**: versión oficial. Es la única rama que despliegan Vercel y Render.
- **`develop`**: integración del desarrollo. Sale de `main`.
- **`sprint-1`, `sprint-2`, …**: una rama por sprint, creada desde `develop`. Al cerrar el sprint se integra en `develop` y, una vez probada, `develop` pasa a `main`.

En Vercel conviene dejar `main` como *Production Branch* (las demás ramas generan deploys de vista previa).

---

## Decisiones técnicas

La base del proyecto sigue lo visto en clase: componentes standalone, `inject()`, signals (`signal` privado + `computed` de lectura en los servicios), control flow `@if` / `@for`, Reactive Forms con `FormBuilder`, lazy loading con `loadComponent`, estructura `core / features / layout / shared`; en Nest, módulos + controllers + services, Mongoose con `@Schema` / `@Prop`, DTOs con `class-validator` y `ValidationPipe` global, método `presentar()` para armar las respuestas, `loadEnvFile('.env')` y el servicio de imágenes con Multer, Sharp y Cloudinary.

Lo que **no** se vio en clase y por qué se usa:

| Tema | Por qué | Elección |
|---|---|---|
| Hash de contraseñas | La consigna pide guardar la contraseña encriptada. | **bcrypt** (10 rondas). Se guarda solo el hash (incluye el salt); en el login se compara con `bcrypt.compare`. |
| JWT | La consigna exige autenticación propia con token (en clase se usó Supabase Auth). | **@nestjs/jwt**. Login y registro devuelven un token con id, correo, usuario y perfil. La consigna pide 15 minutos; para la corrección final el docente pidió **3 minutos** (constante `DURACION_TOKEN` en `AuthModule`). Un guard propio (`CanActivate`) registrado como global con `APP_GUARD` valida la firma y el vencimiento en todas las rutas; las públicas se marcan con `@Publico()` (seguro por defecto). El decorador `@UsuarioActual()` entrega el usuario del token al controller. |
| Interceptor HTTP en Angular | La API necesita saber quién publica o da me gusta. | **`HttpInterceptorFn`** funcional (mismo estilo que los guards de clase): agrega `Authorization: Bearer <token>` a cada pedido y, si la API responde 401 (token vencido), cierra la sesión y vuelve al login. Se adelantó del Sprint 3 porque desde este sprint todas las rutas de publicaciones piden token. |
| API de Canvas del navegador | El iPhone saca las fotos en HEIC y el backend solo acepta JPEG, PNG o WebP (Sharp no lee HEIC por las patentes del formato). | `prepararImagen()`: si la foto es HEIC, el navegador la decodifica con `createImageBitmap`, la dibuja en un `<canvas>` achicada a 1600 px y la exporta como JPG con `toBlob`. Sin librerías; Safari (iPhone, iPad y Mac) lee HEIC, y en los navegadores que no pueden se muestra un mensaje claro. El backend no cambia. |
| Gráficos | Dashboard de estadísticas (Sprint 4). | **Chart.js 4 + ng2-charts 10** (`BaseChartDirective`). Se registra con `provideCharts()` solo en las rutas del dashboard, que se cargan con `loadChildren`: el resto de la app no descarga Chart.js. |
| Aggregations de Mongo | Contar publicaciones y comentarios por usuario, por día y por publicación en un lapso. | `$match` por fecha + `$group` + `$lookup`. Los días se agrupan con la hora de Argentina (`timezone: '-03:00'`). |
| Cookies del navegador | El token tenía que tener un tiempo de vida visible y borrarse al cerrar sesión (observación del docente). | `document.cookie` sin librerías (`core/utils/cookies.ts`). |
| Librería de UI | La consigna pide un diseño trabajado y uniforme y prohíbe `alert()`. | **Angular Material** con tema propio: `MatDialog` para modales, `MatSnackBar` para avisos, `mat-form-field` para formularios y `mat-spinner` para cargas. |

Otras decisiones:

- **Monorepo con dos proyectos**: una sola entrega en GitHub y dos aplicaciones que se despliegan por separado.
- **Un solo campo "Correo o usuario"** en el login: los dos son únicos y el backend busca por cualquiera de los dos. El nombre de usuario no admite `@`, así nunca se confunde con un correo.
- **Correo y usuario únicos** con índice `unique` en Mongo y chequeo previo: si se repiten la API responde **409** e indica el campo, y el formulario lo marca en rojo.
- **El registro público siempre crea perfil `usuario`**: el DTO no acepta el campo `perfil` (con `forbidNonWhitelisted` responde 400). Los administradores se crean desde el panel de administración (Sprint 4).
- **Mismo mensaje para usuario inexistente y contraseña incorrecta** (401), para no revelar qué cuentas existen.
- **Status HTTP**: 201 al registrar (crea un recurso), 200 en el login (no crea nada), 400 validación, 401 credenciales, 403 cuenta deshabilitada, 409 duplicado.
- **Validaciones en los dos lados**: el front valida para dar mensajes inmediatos y el back vuelve a validar todo, porque cualquiera puede llamar a la API directamente.
- **Imágenes en Cloudinary**: el disco de Render es efímero (se borra en cada deploy). La foto se valida por su firma binaria, se convierte a WebP con Sharp y en Mongo se guarda solo la URL. Si el alta falla después de subirla, se borra de Cloudinary.
- **Token en una cookie del front con vencimiento** (cambió en el Sprint 4; antes estaba en `localStorage`): la cookie `maxify_token` se crea con `expires` igual al `exp` del JWT, así se ve su tiempo de vida en *DevTools → Application → Cookies*, el navegador la borra solo al vencer y se elimina al cerrar sesión. La escribe el front (no el back) porque front y back están en dominios distintos: se sigue mandando en el header `Authorization: Bearer`. Los datos del usuario no se guardan en el navegador: al recargar, la pantalla Cargando los vuelve a pedir con `/auth/autorizar`.
- **Tema "Cálido editorial"**: fondo crema `#FAF7F2`, acento terracota `#C2410C`, tipografía **Figtree** y botones en forma de píldora. Los colores son variables CSS que también alimentan el tema de Material.
- **Modo claro y oscuro automático**: la app sigue la preferencia del sistema operativo o del navegador (`prefers-color-scheme`). Cada token de color tiene su versión oscura (fondo `#1C1917`, acento `#EA7A4B`) y solo se redefinen las variables en `styles.scss`, así ningún componente necesita estilos propios para el modo oscuro.
- **CORS** restringido a `FRONTEND_ORIGIN` (admite varios orígenes separados por coma).

**Sprint 2 – publicaciones**

- **Paginación con `offset` y `limit`**: el servidor recorta y devuelve el `total`. Hasta el Sprint 4 el front mostraba una paginación numerada (página y orden en la URL); en el Sprint 5 se reemplazó por scroll infinito (ver más abajo). El orden sigue en la URL (`?orden=likes`).
- **El orden lo hace el servidor** (`sort` de Mongo), no el front: ordenar en el navegador solo ordenaría lo ya cargado. Se desempata por `_id` para que el orden sea estable entre páginas.
- **Me gusta en una colección propia** (`likes`) con **índice único** `(usuario, publicacion)`: la base de datos garantiza uno solo por usuario; si se repite, Mongo rechaza el alta (error 11000) y la API responde **409**.
- **Contador `likesCount`** en la publicación, actualizado con `$inc` (atómico, como `reservar()` de clase): ordenar por me gusta es un `sort` simple, sin contar en cada pedido. Al quitar, la condición `likesCount > 0` evita negativos.
- **Baja lógica** (`eliminada: true`): la publicación deja de listarse pero queda en la base para el historial y las estadísticas. Solo el autor o un administrador (el perfil viaja en el token); si no, **403**. Responde **204** sin contenido, como el `DELETE` visto en clase.
- **Quitar un me gusta que no existe → 404**: el recurso "me gusta de este usuario" no existe.
- **Cada publicación es un componente** (`PublicacionCard`): recibe la publicación con `input()` y emite `alternarMeGusta` y `eliminar` con `output()`. La página decide qué hacer: llama a la API y abre el modal de confirmación (sin `alert()`).
- **Comentarios en Mi perfil**: el controller de comentarios es del Sprint 3, pero el perfil ya tiene que mostrarlos. Se agregó el esquema `Comentario` (colección propia, para poder paginarlos y contarlos por fecha más adelante) y el listado acepta `comentarios=N` para traer los últimos N de cada publicación. La publicación guarda `comentariosCount` con el mismo criterio que `likesCount`.
- **Referencias con `Schema.Types.ObjectId`**: en `@Prop({ type })` se usa el tipo de esquema de Mongoose y no la clase `Types.ObjectId`; con esta última Mongoose guarda el valor sin convertir ("Mixed") y las búsquedas por id no coinciden.

**Sprint 3 – comentarios, token y sesión**

- **Pantalla Cargando como entrada de la app**: con un token guardado, llama a `POST /auth/autorizar`. Si es válido va a Publicaciones y, si no, al login. El `authGuard` también manda a Cargando cuando el token todavía no se validó en esta carga de la app (por ejemplo, al recargar con F5) y guarda la página pedida en `?volver=`, así después de validar se vuelve ahí. Si el servidor no responde (por ejemplo, Render arrancando), ofrece "Reintentar" en lugar de cerrar la sesión.
- **`/auth/autorizar` vuelve a buscar al usuario en la base**: el guard ya validó la firma y el vencimiento, pero la cuenta pudo deshabilitarse después de emitir el token. Responde **403** en ese caso y devuelve los datos actualizados del usuario.
- **`/auth/refrescar` firma de nuevo el mismo payload** (id, correo, usuario y perfil) y deja afuera `iat` y `exp` del token anterior, así el nuevo tiene un vencimiento completo.
- **Aviso de sesión calculado desde el propio token**: el `SesionService` lee el `exp` del JWT (el payload es base64, está firmado pero no cifrado) y abre el modal `AVISO_ANTES_MS` antes de que venza. La consigna pide token de 15 minutos con aviso a los 10; para la corrección final quedó en **token de 3 minutos con aviso cuando falta 1**. Sigue siendo correcto si se recarga la página. Un `effect()` sobre el token reprograma los contadores con cada login, refresco o cierre de sesión. "Extender sesión" llama a `/auth/refrescar`; si no se extiende, al vencer se cierra la sesión y se vuelve al login.
- **Cualquier 401 → login**: el interceptor manda el token a todas las rutas salvo login y registro (ahí un 401 es "contraseña incorrecta"). Si varios pedidos fallan juntos, solo el primero cierra la sesión y muestra el aviso.
- **Comentarios paginados con "Cargar más"**: se piden de a 5, del más reciente al más viejo (desempate por `_id`). Cada "Cargar más" usa `offset` = los que ya se muestran y agrega los nuevos abajo sin borrar los anteriores. Un comentario recién escrito se agrega arriba de todo, y como también es el más reciente en el servidor, el `offset` sigue coincidiendo.
- **Edición solo del autor**: el botón "Editar" se muestra solo en los comentarios propios, y el servidor igual lo valida con el usuario del token (**403** si no es el autor). Al editar se marca `modificado: true` y se muestra "(editado)". Si el texto no cambió, no se llama a la API.
- **`comentariosCount` con `$inc`** al comentar, igual que `likesCount`: el feed muestra el contador sin contar los comentarios en cada pedido.
- **Comentarios con su propio controller y service** (`ComentariosController`, `ComentariosService`) dentro del módulo de publicaciones, porque dependen de ellas. Se crean y listan colgados de la publicación (`/publicaciones/:id/comentarios`) y se editan por su propio id (`/comentarios/:id`). Los datos del autor se arman con una función compartida, `presentarAutor()`.
- **Página Publicación** (`/publicacion/:id`): reutiliza `PublicacionCard` con `enlazar = false` para mostrarla en grande. Los comentarios son un componente aparte que recibe el id con `input()` y avisa con `output()` cuando se agrega uno, para actualizar el contador.

**Correcciones de la presentación del Sprint 3**

- **Pantalla Cargando solo con logo y spinner**, con un mínimo de **2 segundos** para que se note (la validación corre en paralelo, los tiempos no se suman). Aparece al abrir la app, al recargar y **al entrar después del login o el registro**: esas pantallas llevan a `/cargando?saludo=…`, que valida el token recién emitido, va a Publicaciones y recién ahí saluda al usuario. `index.html` muestra el mismo logo y spinner mientras descarga Angular, así no hay una pantalla en blanco antes. Los errores de `/auth/autorizar` los resuelve la propia pantalla después de los 2 segundos (el interceptor no redirige en esa ruta).
- **Modal de sesión con cuenta regresiva en vivo** (`DialogoSesion`): muestra `0:59`, `0:58`… y una barra de progreso. El tiempo se recalcula desde el `exp` del token cada 250 ms (no se descuenta de a uno), así coincide con la cookie aunque la pestaña haya estado en segundo plano. Si llega a 0, se cierra la sesión y aparece el modal "Tu sesión venció".
- **Fondo con degradado cálido y trama de puntos** (`background-attachment: fixed`), con su versión para modo oscuro.
- **Botón "+ Crear publicación"** con texto en la barra (en el celular queda solo el ícono).

**Sprint 5 – recuperatorio**

- **Scroll infinito con `IntersectionObserver`** (API del navegador, sin librerías), encapsulado en la directiva `appScrollInfinito`: se pone en un `<div>` vacío al final de la lista (el "centinela") y emite `(alcanzado)` cuando entra en pantalla, con 300 px de margen para pedir la tanda antes de llegar al final. No hace falta escuchar el evento `scroll` ni calcular alturas. El centinela solo existe mientras quedan publicaciones y no hay un pedido en curso: como se vuelve a crear después de cada tanda, si la lista es corta y sigue visible, dispara de nuevo solo.
- **Las tandas se agregan, no reemplazan**: `cargarMas()` pide `offset` = cantidad de publicaciones que ya hay y concatena el resultado. Si alguien publicó mientras tanto, la lista del servidor se corre y podría repetirse una: se descartan por `id`. Al eliminar una publicación se descuenta del `total`, así el `offset` sigue coincidiendo. Al cambiar el orden, el feed arranca de cero.
- **Un solo componente para Mi perfil y el perfil de otros**: `Perfil` recibe el `:id` de la ruta con `input()` (`withComponentInputBinding`). Sin id, o con el id propio, es Mi perfil (datos de la sesión, correo, botón Editar y visitas); con otro id pide el perfil a la API. `/usuario/<mi id>` redirige a `/perfil`. Un `effect()` vuelve a cargar cuando cambia el id, porque Angular reutiliza el componente al pasar de un perfil a otro.
- **Perfil público sin correo**: el correo es un dato de contacto privado y solo se ve en el perfil propio. Un perfil deshabilitado solo lo ve un administrador (los demás reciben 404).
- **Baja lógica desde el perfil**: el botón de dar de baja usa la directiva estructural `*appSoloAdmin` y el modal de `appConfirmar`; el servidor vuelve a validar que sea el autor o un administrador. Después se vuelven a pedir las últimas 3, así la cuarta sube a ocupar el lugar.
- **Ingresos y visitas en colecciones propias** (`ingresos`, `visitas_perfil`), igual que los likes: un documento por evento con su `createdAt`. Así se pueden contar por usuario y por rango de fechas con una aggregation, y no se pierde el historial (un contador en el usuario no permitiría filtrar por fecha).
- **Las visitas a uno mismo no se guardan** (lo pide la consigna): la API compara el id del perfil con el del token antes de crear la visita. Todas las visitas cuentan (si alguien entra tres veces, son tres), y el gráfico muestra también cuántas personas distintas fueron, con `$addToSet` + `$size`.
- **Solo cuentan los logins exitosos**: el ingreso se guarda en `AuthService.login` después de validar la contraseña y que la cuenta esté habilitada. El registro no cuenta como ingreso.
- **Me gusta por día con la misma aggregation que los comentarios por día**: las dos colecciones tienen `publicacion` y `createdAt`, así que el pipeline (`$match` por fecha → descartar publicaciones dadas de baja → `$group` por día en hora argentina) y el completado de días vacíos están en métodos privados que usan los dos gráficos. Como quitar un me gusta borra el documento, el gráfico cuenta los me gusta que siguen vigentes.
- **Tipos de gráfico distintos**: barras verticales, área polar y línea escalonada (`stepped`), para no repetir la dona, la línea y las barras horizontales del Sprint 4.

**Sprint 4 – administración, estadísticas, PWA**

- **Roles con un segundo guard global** (`RolesGuard` + `@Roles('administrador')`), registrado después del `JwtAuthGuard`: autenticado pero sin el perfil necesario → **403** (no 401, porque el token es válido). En el front, `adminGuard` protege el dashboard y `*appSoloAdmin` muestra el botón "Admin".
- **Cuenta deshabilitada en cualquier momento**: el `JwtAuthGuard` busca al usuario en cada pedido y, si un administrador lo deshabilitó, responde **403** con `codigo: "CUENTA_DESHABILITADA"`. El interceptor lo detecta por ese código (no por el texto), cierra la sesión y muestra un modal. Así no hay que esperar a que venza el token.
- **Un administrador no puede deshabilitarse a sí mismo** (403): se quedaría sin acceso al panel.
- **Alta de usuarios reutilizando el registro**: la lógica de alta (validaciones, hash, foto) pasó de `AuthService` a `UsuariosService.registrar()`, que usan el registro público (siempre perfil `usuario`) y el panel (`CrearUsuarioDto` = `RegistroDto` + `perfil`). En el front, el formulario es un componente compartido (`FormularioUsuario`) con tres modos: registro, alta de admin (con radio buttons) y editar perfil.
- **Editar perfil** (`PATCH /usuarios/me`): nombre, apellido, fecha de nacimiento, descripción y foto. El correo y el usuario no se editan porque viajan dentro del token (cambiarlos obligaría a emitir uno nuevo). Si se sube una foto nueva, la anterior se borra de Cloudinary recién cuando el cambio quedó guardado.
- **Baja de publicaciones por un administrador**: el botón aparece en todas las publicaciones (feed y detalle) y el modal aclara que es una baja como administrador. Las publicaciones dadas de baja y sus comentarios dejan de mostrarse y tampoco cuentan en las estadísticas.
- **Estadísticas**: un selector de lapso (desde / hasta + atajos de 7, 30, 90 días y 1 año) se aplica a los tres gráficos, que son de tipos distintos: **dona** (publicaciones por usuario), **línea** (comentarios por día, con los días sin comentarios en 0) y **barras horizontales** (las 10 publicaciones más comentadas). Los colores salen de la paleta del diseño y de las variables CSS, así funcionan en modo oscuro.
- **PWA** con `@angular/service-worker`: manifest con nombre, colores e íconos de Maxify, cache de la app (`assetGroups`) y de los listados de publicaciones con estrategia `freshness` (siempre pide a la red y usa la cache solo si no hay conexión). Solo se registra en producción.
- **Pipes propios**: `tiempoRelativo` ("hace 5 min", "ayer", "14 nov"), `nombreCompleto` ("Lucía Méndez" o "Méndez, Lucía"; "Usuario eliminado" si no hay autor) y `truncar` (corta sin partir palabras).
- **Directivas propias**: `*appSoloAdmin` (estructural, con `TemplateRef` + `ViewContainerRef` + `effect()`, como `*appRole` de clase), `appConfirmar` (abre el modal de confirmación y solo emite `(confirmado)` si se acepta; se usa para eliminar publicaciones y habilitar/deshabilitar usuarios) y `appImagenFallback` (`@HostListener('error')` + `Renderer2`: si una imagen no carga, muestra un avatar genérico u oculta la imagen).
