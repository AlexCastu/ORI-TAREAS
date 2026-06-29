# Handoff: Gestor de tareas self-hosted (móvil + escritorio)

## Resumen
App personal de gestión de proyectos y tareas, pensada para **auto-alojarse en un VPS**.
Permite crear proyectos, crear tareas con estados (pendiente / en curso / en pausa /
completada), prioridades (alta / media / baja), fechas límite, etiquetas, subtareas
(checklist) y comentarios. Incluye búsqueda y filtros, y vistas de progreso por proyecto.
Interfaz de fondo negro con acento lima, densa y optimizada para móvil, con una versión
de escritorio (3 paneles + tablero Kanban).

## Sobre los archivos de diseño
El archivo `diseno_referencia.dc.html` de este paquete es una **referencia de diseño hecha
en HTML** — un prototipo visual que muestra el aspecto y el comportamiento deseados, **no es
código de producción para copiar tal cual**. La tarea es **recrear este diseño en un stack
real** (ver recomendación abajo) usando los patrones y librerías de ese entorno. Necesita el
archivo `support.js` adjunto para renderizar (es el runtime del prototipo); ábrelo con un
servidor estático local.

Es un lienzo (canvas) con 8 marcos:
- **A** Inicio / Hoy (móvil) · **B** Proyectos en tarjetas (móvil) · **C** Lista densa + filtros (móvil)
- **D** Detalle de proyecto (móvil) · **E** Detalle de tarea con subtareas y comentarios (móvil) · **F** Tareas globales + búsqueda (móvil)
- **G** App de escritorio de 3 paneles (barra lateral · lista · detalle)
- **H** Tablero Kanban por estado (escritorio)

## Fidelidad
**Alta fidelidad (hi-fi).** Colores, tipografía, espaciado e interacciones son finales.
Recrear la UI con precisión usando las librerías del stack elegido.

---

## Stack recomendado (auto-alojable en un VPS)
Pensado para un solo usuario / equipo pequeño, fácil de desplegar y mantener:

- **Frontend:** React + Vite + TypeScript, con Tailwind CSS para reproducir el sistema de tokens
  (abajo). Estado de servidor con TanStack Query.
- **Backend:** Node.js + Fastify (o Express) con API REST en TypeScript. Alternativa igual de
  válida: un único proceso con tRPC si frontend y backend comparten repo.
- **Base de datos:** PostgreSQL (o SQLite si se quiere cero-dependencias en el VPS).
  ORM: Prisma o Drizzle.
- **Auth:** sesión simple con cookie httpOnly + contraseña (un solo usuario); o Lucia/Auth.js si
  se prevén varios usuarios.
- **Despliegue en el VPS:**
  - `docker compose` con 3 servicios: `web` (frontend build servido por Nginx o por el propio
    backend), `api` (Node) y `db` (Postgres) + volumen persistente.
  - **Nginx** como reverse proxy + **Certbot/Let's Encrypt** para HTTPS.
  - Variables en `.env`; backups de la DB con `pg_dump` por cron.
  - Opcional: Caddy en lugar de Nginx (HTTPS automático, menos config).

> Si se prefiere monolito sin separar servicios: **Next.js** (App Router) + Prisma + Postgres,
> desplegado con Docker tras Nginx. Cubre frontend, API (route handlers) y SSR en un solo proceso.

---

## Modelo de datos

```
Project
  id            uuid (pk)
  name          string
  color         enum/string  // lime | blue | red | amber | violet (hex en tokens)
  archived      boolean       default false
  created_at    timestamp
  // derivados (no se guardan): total_tasks, done_tasks, progress%

Task
  id            uuid (pk)
  project_id    uuid (fk -> Project)
  title         string
  description   text          nullable
  status        enum          // 'pending' | 'in_progress' | 'paused' | 'done'
  priority      enum          // 'high' | 'medium' | 'low'
  due_date      date          nullable
  position      int           // orden manual dentro del proyecto / columna kanban
  created_at    timestamp
  completed_at  timestamp     nullable

Subtask
  id            uuid (pk)
  task_id       uuid (fk -> Task)
  title         string
  done          boolean       default false
  position      int

Tag
  id            uuid (pk)
  name          string        unique
  // M:N con Task vía TaskTag(task_id, tag_id)

Comment
  id            uuid (pk)
  task_id       uuid (fk -> Task)
  author        string
  body          text
  created_at    timestamp
```

Relaciones: Project 1—N Task · Task 1—N Subtask · Task 1—N Comment · Task N—N Tag.

---

## API REST (sugerida)

```
# Proyectos
GET    /api/projects                 ?archived=false      -> lista con progreso
POST   /api/projects                 {name,color}
PATCH  /api/projects/:id             {name?,color?,archived?}
DELETE /api/projects/:id

# Tareas
GET    /api/tasks                    ?project=&status=&priority=&tag=&q=&due=  (filtros/búsqueda)
GET    /api/projects/:id/tasks       agrupadas por estado (para Kanban)
POST   /api/tasks                    {project_id,title,priority,due_date?,tags?}
PATCH  /api/tasks/:id                {title?,status?,priority?,due_date?,description?,position?}
DELETE /api/tasks/:id

# Subtareas
POST   /api/tasks/:id/subtasks       {title}
PATCH  /api/subtasks/:id             {done?,title?,position?}
DELETE /api/subtasks/:id

# Comentarios
GET    /api/tasks/:id/comments
POST   /api/tasks/:id/comments       {body}
DELETE /api/comments/:id

# Tags
GET    /api/tags
POST   /api/tasks/:id/tags           {name}      // crea tag si no existe y la asocia
DELETE /api/tasks/:id/tags/:tagId
```

Búsqueda global (pantalla F): `GET /api/tasks?q=texto` busca en título + descripción y agrupa
por fecha (Hoy / Esta semana / …). Kanban (pantalla H): drag entre columnas = `PATCH` del
`status` + `position`.

---

## Pantallas / Vistas

### Móvil — navegación
Tab bar inferior fija (altura ~74px, fondo `rgba(12,12,14,.86)` + blur 14px, borde superior
`rgba(255,255,255,.07)`) con 4 destinos: **Inicio · Proyectos · Tareas · Ajustes**. Ítem activo
en lima `#c6ff4f`, inactivos en `#6b6b73`. FAB lima `#c6ff4f` (54×54, radio 18, sombra
`0 10px 28px rgba(198,255,79,.32)`) abajo a la derecha para crear.

### A — Inicio / Hoy
- **Propósito:** resumen del día y acceso rápido a lo activo.
- **Layout:** cabecera con saludo + "Hoy" (700, 23px). Tarjeta de progreso del día (fondo
  `linear-gradient(150deg,#15170e,#0f0f10)`, borde `rgba(198,255,79,.18)`, radio 18) con barra
  de progreso y contadores (en curso / en pausa). Secciones "En curso" y "Pendiente" como filas
  de tarea.
- **Fila de tarea:** punto de estado (9px) + barra de prioridad (14×4) + título (14px, 500) +
  meta en mono 11px (proyecto con cuadrito de color, fecha, `☑ 2/3`, `💬`).

### B — Proyectos (tarjetas)
- Cabecera "Proyectos" + buscador (fondo `#161618`, radio 12). Tarjetas de proyecto (fondo
  `#141416`, borde `rgba(255,255,255,.07)`, radio 16) con punto de color, nombre, % en mono lima,
  barra de progreso del color del proyecto, y meta `12/20 tareas` + recuento por estado.

### C — Lista densa + filtros
- Control segmentado (Activos / Todos / Archivo); el activo es lima con texto `#0a0a0b`. Filas
  compactas con barra de progreso fina (4px) + `12/20` en mono. Abajo dos mini-tarjetas de stats.

### D — Detalle de proyecto
- Cabecera con botón atrás (chevron), punto de color + nombre, menú `···`. Barra de progreso +
  `12/20`. Chips de filtro (Todas / Pendiente / En curso / Pausa). Lista de tareas con estados,
  tags, prioridad, fecha, subtareas y comentarios. Las completadas van con `opacity:.55` y
  título tachado, con check lima en círculo. Botón "Nueva tarea" (píldora lima) abajo a la derecha.

### E — Detalle de tarea
- Título (700, 21px). **Selector de estado** segmentado (Pend. / En curso / Pausa / Hecha); el
  activo "En curso" en azul `#5b9bff`. Dos tarjetas meta (Prioridad con barra de color + label;
  Vence en `#ff8a6b`). Chips de tags + chip "+ tag". **Subtareas** con check lima (17–18px,
  radio 6) y `2/3` en mono. **Comentarios** como burbujas (avatar 26px, fondo `#141416`, esquina
  sup-izq a 3px). Barra inferior fija de input "Añadir comentario…" + botón enviar lima.

### F — Tareas globales + búsqueda
- Buscador en estado activo (borde `rgba(198,255,79,.3)`, icono lima, chip `×` para limpiar).
  Chips de filtro (Todos / Alta / Esta semana). Tareas **agrupadas por fecha** con encabezados en
  mono mayúsculas (`HOY`, `ESTA SEMANA`).

### G — App de escritorio (3 paneles)
- **Chrome de ventana** (38px) con 3 semáforos. **Barra lateral 252px** (`#0c0c0e`): logo
  "plano" (cuadro lima 13px + texto 700/16), buscador con `⌘K`, nav (Inicio/Proyectos/Tareas;
  activo con fondo `rgba(198,255,79,.1)` y texto lima), lista de proyectos con puntos de color +
  recuento, y al pie avatar + usuario.
- **Centro:** cabecera con título de proyecto + badge `12/20`, toggle Lista/Tablero, botón
  "Nueva tarea". Barra de progreso + chips de filtro. **Tabla** con columnas
  `Tarea | Estado | Prioridad | Vence | Subt.` (grid `1fr 110px 90px 80px 60px`, gap 14). Encabezados
  en mono 10px mayúsculas. Filas con punto de estado, tags inline, estado/ prioridad en mono.
- **Panel derecho 362px** (`#0c0c0e`, borde izq): detalle de la tarea seleccionada — estado
  segmentado, meta (prioridad/vence), tags, subtareas, comentarios e input al pie.

### H — Tablero Kanban
- Chrome + toolbar (título proyecto + buscador 240px). **4 columnas** (grid `repeat(4,1fr)`,
  gap 14): Pendiente / En curso / En pausa / Completada, cada una con encabezado (punto de
  estado + nombre + recuento) y tarjetas. Tarjeta: barra(s) de prioridad + tags arriba, título,
  (barra de progreso si aplica), meta en mono. Columna "En curso" resalta con borde azul; las
  completadas en `opacity:.6` con check lima.

---

## Interacciones y comportamiento
- **Cambiar estado:** desde el selector segmentado (detalle) o arrastrando en Kanban → `PATCH status`.
  Al pasar a `done`, marcar `completed_at`, tachar y atenuar (`opacity` ~.55–.6).
- **Completar tarea/subtarea:** tap en el círculo/checkbox → toggle optimista, luego persistir.
- **Crear:** FAB (móvil) / botón "Nueva tarea" (escritorio) abre formulario (modal o panel) con
  título, proyecto, prioridad, fecha y tags.
- **Filtros y búsqueda:** chips actualizan la query; búsqueda con debounce (~250ms). Agrupar por
  fecha en la vista global.
- **Comentarios:** input fijo abajo; enviar añade burbuja al instante (optimista).
- **Drag & drop Kanban:** reordenar dentro de columna y mover entre columnas; persistir
  `status` + `position`.
- **Animaciones:** transiciones suaves (~150–200ms) en hover de filas/tarjetas, cambios de estado
  y aparición de chips.

## Estado (frontend)
- Lista de proyectos (con progreso derivado), tarea/proyecto seleccionados, filtros activos
  (status, priority, tag, query, rango de fecha), modo de vista (lista/tablero).
- Mutaciones optimistas para toggles de estado/subtareas y nuevos comentarios; invalidar queries
  de TanStack tras éxito.

---

## Design tokens (valores exactos)

**Tipografía**
- Sans: **Geist** (400/500/600/700) — titulares y cuerpo.
- Mono: **JetBrains Mono** (400/500/600) — números, fechas, etiquetas, metadatos.
- Escala usada: títulos 21–26px/700, secciones 13–18px/600, cuerpo 13–14px, meta 10–11px mono.

**Colores**
```
Fondo base        #0a0a0b
Fondo barra/panel #0c0c0e
Superficie        #141416   (tarjetas)
Superficie alt    #161618   (inputs, chips)
Superficie 3      #1c1c1f   (tags)   /  pista barra  #1f1f22
Texto primario    #f4f4f5
Texto secundario  #c9c9cf
Texto apagado     #8b8b93
Texto tenue       #5c5c63   /  iconos inactivos #6b6b73
Borde             rgba(255,255,255,.06–.08)

Acento (marca/acción/completada)  #c6ff4f   (sobre lima, texto #0a0a0b)
Estado en curso                   #5b9bff
Estado en pausa                   #f5b545
Estado pendiente                  #6b6b73 (anillo) / #5c5c63
Prioridad alta                    #ff5d5d
Prioridad media                   #f5b545
Prioridad baja                    #4d4d54
Fecha próxima/vencida (texto)     #ff8a6b
Color de proyecto extra (violeta) #a78bfa
```

**Radios:** chips 6–9px · inputs 10–13px · tarjetas 13–18px · marco móvil 40px · ventana 16px · FAB 18px.

**Sombras:** FAB `0 10px 28px rgba(198,255,79,.32)` · ventana escritorio `0 30px 80px rgba(0,0,0,.32)` · marco móvil `0 24px 70px rgba(0,0,0,.28)`.

**Estado activo (anillo):** punto de tarea "en curso" lleva `box-shadow: 0 0 0 3px rgba(91,155,255,.16)`.

## Assets
- **Iconos:** todos son SVG de líneas simples (grid, carpeta, checklist, sliders, lupa, +, chevron,
  enviar, check). Sustituir por un set consistente del stack (p. ej. **Lucide**) — equivalentes:
  `layout-grid`, `folder`, `list-checks`, `sliders-horizontal`, `search`, `plus`, `chevron-left`,
  `send`, `check`.
- **Tipografías:** Geist y JetBrains Mono (Google Fonts / `@fontsource`).
- No hay imágenes raster; los avatares son iniciales sobre fondo neutro.

## Archivos
- `diseno_referencia.dc.html` — prototipo visual (lienzo con los 8 marcos A–H).
- `support.js` — runtime necesario para abrir el prototipo (servir con un estático local).
