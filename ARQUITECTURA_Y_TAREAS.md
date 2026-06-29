# Arquitectura y tareas de implementacion

Actualizado: 2026-06-29

## Objetivo

Construir una aplicacion self-hosted de gestion de proyectos y tareas a partir
del handoff visual existente. La aplicacion debe poder desplegarse en una VPS,
estar protegida por login, guardar datos de forma persistente y permitir
exportar/importar informacion para migrarla a otra instalacion.

## Decisiones principales

- Despliegue con Docker Compose.
- Un contenedor principal para la aplicacion.
- Un contenedor separado para PostgreSQL con volumen persistente.
- Caddy como reverse proxy publico con HTTPS automatico.
- API REST tipada y validada.
- Interfaz SPA rapida, fiel al diseno y optimizada para movil/escritorio.
- Login obligatorio con sesion por cookie `httpOnly`.
- Registro publico desactivado.
- Exportacion e importacion de datos en formato portable.

## Arquitectura propuesta

```text
Internet
  |
  v
Caddy
puertos 80/443, HTTPS automatico
  |
  v
App container
React build + Fastify API
  |
  v
PostgreSQL container
volumen persistente + backups
```

## Stack recomendado

### Frontend

| Tecnologia | Version revisada | Uso |
| --- | ---: | --- |
| React | 19.2.7 | UI principal |
| Vite | 8.1.0 | Build y desarrollo |
| TypeScript | 6.0.3 | Tipado en frontend y backend |
| Tailwind CSS | 4.3.1 | Sistema visual basado en tokens del README |
| TanStack Router | 1.170.16 | Rutas de la SPA |
| TanStack Query | 5.101.2 | Cache, sincronizacion y mutaciones optimistas |
| React Hook Form | 7.80.0 | Formularios |
| Zod | 4.4.3 | Validacion compartida |
| Lucide React | 1.22.0 | Iconos |
| Atlassian Pragmatic Drag and Drop | 2.0.1 | Drag and drop del Kanban |

Alternativa de drag and drop: `@dnd-kit/core` 6.3.1. Es una opcion estable y
muy usada, pero para este proyecto se recomienda Pragmatic Drag and Drop por su
enfoque actual en interfaces tipo lista/tablero.

### Backend

| Tecnologia | Version revisada | Uso |
| --- | ---: | --- |
| Node.js | 24.18.0 LTS | Runtime de produccion |
| Fastify | 5.9.0 | API REST |
| Drizzle ORM | 0.45.2 | Acceso a PostgreSQL |
| pg | 8.22.0 | Driver PostgreSQL |
| Better Auth | 1.6.22 | Login y sesiones |
| @fastify/cookie | 11.0.2 | Cookies de sesion |
| @fastify/rate-limit | 11.1.0 | Limite de intentos de login/API |
| @fastify/cors | 11.2.0 | CORS controlado si hiciera falta |
| @fastify/helmet | 13.0.2 | Cabeceras de seguridad |
| Pino | 10.3.1 | Logs |

### Base de datos y despliegue

| Tecnologia | Version revisada | Uso |
| --- | ---: | --- |
| PostgreSQL | 18.4 | Persistencia principal |
| Docker Compose | Actual estable del host | Orquestacion local/VPS |
| Caddy | Actual estable | Reverse proxy y HTTPS automatico |

## Persistencia y portabilidad

La base de datos debe vivir en un volumen Docker, no dentro de la imagen de la
aplicacion.

Volumen recomendado:

```yaml
volumes:
  postgres_data:
```

La portabilidad se cubre con dos mecanismos:

- Backup tecnico: `pg_dump` programado para poder restaurar la base completa.
- Exportacion funcional desde la app: archivo `.json` o `.zip` con proyectos,
  tareas, subtareas, tags y comentarios.

La importacion debe validar el esquema antes de escribir datos y debe ofrecer
modo seguro:

- Crear nuevos IDs al importar, evitando pisar datos existentes.
- Rechazar archivos con version incompatible.
- Registrar resumen de importacion: proyectos creados, tareas creadas, errores.

## Seguridad y login

Requisitos minimos:

- Login obligatorio para acceder a cualquier pantalla privada.
- Cookie `httpOnly`, `secure` en produccion y `sameSite=lax`.
- Registro publico desactivado.
- Usuario inicial creado desde variables de entorno o comando seed.
- Password hasheado, nunca guardado en claro.
- Rate limit en `/api/auth/*`.
- No exponer PostgreSQL a internet.
- Solo Caddy publica puertos `80` y `443`.
- Variables sensibles en `.env`, no versionadas.

Variables iniciales:

```env
APP_URL=https://tudominio.com
DATABASE_URL=postgres://taskapp:change-me@db:5432/taskapp
AUTH_SECRET=change-me
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-me
```

## Modelo de datos base

Tablas iniciales:

- `users`
- `sessions`
- `projects`
- `tasks`
- `subtasks`
- `tags`
- `task_tags`
- `comments`

Estados de tarea:

- `pending`
- `in_progress`
- `paused`
- `done`

Prioridades:

- `high`
- `medium`
- `low`

## API inicial

### Auth

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/session`

### Proyectos

- `GET /api/projects`
- `POST /api/projects`
- `PATCH /api/projects/:id`
- `DELETE /api/projects/:id`

### Tareas

- `GET /api/tasks`
- `GET /api/projects/:id/tasks`
- `POST /api/tasks`
- `PATCH /api/tasks/:id`
- `DELETE /api/tasks/:id`

### Subtareas

- `POST /api/tasks/:id/subtasks`
- `PATCH /api/subtasks/:id`
- `DELETE /api/subtasks/:id`

### Comentarios

- `GET /api/tasks/:id/comments`
- `POST /api/tasks/:id/comments`
- `DELETE /api/comments/:id`

### Tags

- `GET /api/tags`
- `POST /api/tasks/:id/tags`
- `DELETE /api/tasks/:id/tags/:tagId`

### Portabilidad

- `GET /api/export`
- `POST /api/import`

## Estructura de repositorio propuesta

```text
.
├── apps/
│   ├── web/
│   │   ├── src/
│   │   └── vite.config.ts
│   └── api/
│       ├── src/
│       └── drizzle/
├── packages/
│   └── shared/
│       └── src/
├── docker/
│   └── Caddyfile
├── docker-compose.yml
├── Dockerfile
├── .env.example
├── README.md
└── ARQUITECTURA_Y_TAREAS.md
```

Notas:

- `packages/shared` contendra schemas Zod, tipos compartidos y constantes.
- `apps/web` contendra UI, rutas y llamadas a la API.
- `apps/api` contendra rutas Fastify, auth, servicios, repositorios y migraciones.

## Tareas de implementacion

### Fase 0 - Preparacion del repositorio

- [x] Crear `.gitignore` con `.claude/`, `.github/agents/`, `.codex/`, `.env`
  y artefactos de Node.
- [x] Inicializar `package.json` con workspaces.
- [x] Configurar `pnpm` como gestor de paquetes.
- [x] Crear estructura `apps/web`, `apps/api` y `packages/shared`.
- [x] Crear `.env.example` sin secretos reales.
- [x] Documentar comandos basicos en `README.md`.

### Fase 1 - Base frontend

- [x] Crear app React + Vite + TypeScript.
- [x] Configurar Tailwind CSS 4.
- [x] Cargar fuentes Geist y JetBrains Mono.
- [x] Convertir los tokens del README en variables CSS/Tailwind.
- [x] Instalar Lucide React.
- [x] Crear layout movil con tab bar y FAB.
- [x] Crear layout escritorio con sidebar, lista central y detalle.
- [x] Implementar pantallas base A-H con datos mock.

### Fase 2 - Base backend

- [x] Crear API Fastify con TypeScript.
- [x] Configurar Pino para logs.
- [x] Configurar Helmet, cookies y rate limit.
- [x] Crear healthcheck `GET /healthz`.
- [x] Configurar Drizzle ORM.
- [x] Crear schema de PostgreSQL.
- [ ] Crear migracion inicial.
- [ ] Crear seed inicial con usuario admin y datos demo.

### Fase 3 - Autenticacion

- [ ] Integrar Better Auth.
- [x] Desactivar registro publico.
- [x] Crear login con email/password.
- [x] Proteger rutas privadas en frontend.
- [x] Proteger endpoints privados en backend.
- [ ] Anadir rate limit especifico para login.
- [x] Validar cookies seguras en produccion.

### Fase 4 - Funcionalidad principal

- [x] Implementar CRUD de proyectos.
- [x] Implementar CRUD de tareas.
- [x] Implementar cambio de estado de tarea.
- [x] Implementar prioridades y fechas limite.
- [x] Implementar subtareas con toggle optimista.
- [x] Implementar comentarios.
- [x] Implementar tags.
- [x] Calcular progreso por proyecto.
- [ ] Agrupar tareas por fecha en busqueda global.

### Fase 5 - Kanban y busqueda

- [x] Implementar vista Kanban por estado.
- [ ] Integrar Pragmatic Drag and Drop.
- [x] Persistir `status` y `position` al mover tarjetas.
- [x] Implementar reordenacion dentro de columna.
- [x] Implementar busqueda con debounce.
- [x] Implementar filtros por estado, prioridad, tag y fecha.

### Fase 6 - Persistencia, exportacion e importacion

- [ ] Crear endpoint `GET /api/export`.
- [x] Crear formato versionado de exportacion.
- [ ] Crear endpoint `POST /api/import`.
- [x] Validar importacion con Zod.
- [ ] Implementar importacion segura sin pisar datos existentes.
- [ ] Crear comando de backup con `pg_dump`.
- [ ] Documentar restauracion desde backup.

### Fase 7 - Docker y VPS

- [x] Crear `Dockerfile` multi-stage.
- [x] Crear `docker-compose.yml` con `app`, `db` y `caddy`.
- [x] Crear `docker/Caddyfile`.
- [x] Configurar volumen `postgres_data`.
- [x] Exponer solo puertos `80` y `443`.
- [x] Crear healthcheck de app.
- [x] Crear documentacion de despliegue en VPS.
- [ ] Crear documentacion de actualizacion y rollback.

### Fase 8 - Pruebas

- [x] Configurar Vitest.
- [ ] Probar schemas compartidos.
- [ ] Probar servicios backend principales.
- [ ] Probar endpoints criticos de auth y tareas.
- [ ] Configurar Playwright.
- [ ] Probar login.
- [ ] Probar creacion de proyecto y tarea.
- [ ] Probar cambio de estado y Kanban.
- [ ] Probar exportacion/importacion.

### Fase 9 - Revision final

- [ ] Revisar fidelidad visual contra `diseno_referencia.dc.html`.
- [ ] Revisar responsive movil/escritorio.
- [ ] Revisar rendimiento inicial.
- [ ] Revisar logs para evitar datos sensibles.
- [ ] Revisar que `.env` no este versionado.
- [x] Ejecutar build completo.
- [x] Ejecutar tests.
- [ ] Probar despliegue local con Docker Compose.

## Comandos objetivo

Cuando la implementacion exista, estos deberian ser los comandos base:

```bash
pnpm install
pnpm dev
pnpm test
pnpm build
docker compose up -d --build
docker compose logs -f app
docker compose exec db pg_dump -U taskapp taskapp > backup.sql
```

## Criterios de aceptacion iniciales

- La app arranca localmente con datos demo.
- El login bloquea el acceso si no hay sesion.
- Los proyectos y tareas persisten tras reiniciar contenedores.
- Se puede crear, editar, completar y borrar una tarea.
- El Kanban permite mover tareas entre estados y conserva el orden.
- La exportacion genera un archivo portable.
- La importacion recrea datos en una instalacion limpia.
- El despliegue Docker publica la app por HTTPS mediante Caddy.

## Mensaje de commit sugerido

```text
Documenta arquitectura y plan de implementacion del gestor de tareas
```
