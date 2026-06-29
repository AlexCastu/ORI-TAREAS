# Despliegue en VPS

## Requisitos

- VPS con Docker y Docker Compose.
- Dominio apuntando a la IP publica de la VPS.
- Puertos `80` y `443` abiertos.

## Pasos

```bash
cp .env.example .env
```

Edita `.env`:

- `APP_DOMAIN`: dominio real, por ejemplo `tareas.midominio.com`.
- `APP_URL`: URL publica, por ejemplo `https://tareas.midominio.com`.
- `POSTGRES_PASSWORD`: password fuerte.
- `AUTH_SECRET`: secreto largo y aleatorio.
- `ADMIN_EMAIL` y `ADMIN_PASSWORD`: credenciales iniciales.

Arranque:

```bash
docker compose up -d --build
```

Comprobacion:

```bash
docker compose ps
curl -fsS http://localhost/healthz
```

## Persistencia

Los datos de PostgreSQL se guardan en el volumen `postgres_data`.

## Backup

```bash
docker compose exec db pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" > backup.sql
```

## Restauracion

```bash
docker compose exec -T db psql -U "$POSTGRES_USER" "$POSTGRES_DB" < backup.sql
```
