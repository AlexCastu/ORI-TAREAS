# ORI TAREAS

Aplicacion self-hosted de gestion de proyectos y tareas basada en el handoff
visual de `docs/handoff`.

## Stack

- Frontend: React, Vite, TypeScript, Tailwind CSS, TanStack Query y Lucide.
- Backend: Node.js LTS, Fastify, Drizzle ORM y PostgreSQL.
- Auth prevista: Better Auth con cookie `httpOnly` y registro publico cerrado.
- Despliegue: Docker Compose con `app`, `db` y `caddy`.

## Primer arranque local

```bash
pnpm install
pnpm dev
```

La web queda en `http://localhost:5173` y la API en `http://localhost:3000`.

## Docker

```bash
cp .env.example .env
docker compose up -d --build
```

En VPS, edita `.env` antes de arrancar y configura `APP_DOMAIN` con tu dominio.

## Documentacion

- `ARQUITECTURA_Y_TAREAS.md`: arquitectura, stack y plan de tareas.
- `docs/handoff/README.md`: especificacion original del diseno.
- `docs/handoff/diseno_referencia.dc.html`: prototipo visual de referencia.

## Estado actual

Base inicial del monorepo. Incluye frontend con datos demo, API Fastify con
healthcheck y rutas iniciales, schemas compartidos y preparacion Docker.
