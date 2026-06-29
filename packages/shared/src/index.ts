import { z } from "zod";

export const estadosTarea = ["pending", "in_progress", "paused", "done"] as const;
export const prioridadesTarea = ["high", "medium", "low"] as const;
export const coloresProyecto = ["lime", "blue", "red", "amber", "violet"] as const;

export const EstadoTareaSchema = z.enum(estadosTarea);
export const PrioridadTareaSchema = z.enum(prioridadesTarea);
export const ColorProyectoSchema = z.enum(coloresProyecto);

export type EstadoTarea = z.infer<typeof EstadoTareaSchema>;
export type PrioridadTarea = z.infer<typeof PrioridadTareaSchema>;
export type ColorProyecto = z.infer<typeof ColorProyectoSchema>;

export const ProyectoSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  color: ColorProyectoSchema,
  archived: z.boolean(),
  createdAt: z.string()
});

export const TareaSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  title: z.string().min(1),
  description: z.string().nullable(),
  status: EstadoTareaSchema,
  priority: PrioridadTareaSchema,
  dueDate: z.string().nullable(),
  position: z.number().int().nonnegative(),
  createdAt: z.string(),
  completedAt: z.string().nullable(),
  tags: z.array(z.string()).default([]),
  subtaskDone: z.number().int().nonnegative().default(0),
  subtaskTotal: z.number().int().nonnegative().default(0),
  commentCount: z.number().int().nonnegative().default(0)
});

export const SubtareaSchema = z.object({
  id: z.uuid(),
  taskId: z.uuid(),
  title: z.string().min(1),
  done: z.boolean(),
  position: z.number().int().nonnegative()
});

export const ComentarioSchema = z.object({
  id: z.uuid(),
  taskId: z.uuid(),
  author: z.string().min(1),
  body: z.string().min(1),
  createdAt: z.string()
});

export const ArchivoProyectoSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  name: z.string().min(1),
  type: z.string(),
  size: z.number().int().nonnegative(),
  createdAt: z.string(),
  dataUrl: z.string(),
  textPreview: z.string().nullable()
});

export const ExportacionSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  projects: z.array(ProyectoSchema),
  tasks: z.array(TareaSchema),
  subtasks: z.array(SubtareaSchema),
  comments: z.array(ComentarioSchema),
  projectFiles: z.array(ArchivoProyectoSchema).default([])
});

export type Proyecto = z.infer<typeof ProyectoSchema>;
export type Tarea = z.infer<typeof TareaSchema>;
export type Subtarea = z.infer<typeof SubtareaSchema>;
export type Comentario = z.infer<typeof ComentarioSchema>;
export type ArchivoProyecto = z.infer<typeof ArchivoProyectoSchema>;
export type Exportacion = z.infer<typeof ExportacionSchema>;

const PROYECTO_REDISENO_WEB_ID = "11111111-1111-4111-8111-111111111111";
const PROYECTO_INFRA_VPS_ID = "22222222-2222-4222-8222-222222222222";
const PROYECTO_APP_MOVIL_ID = "33333333-3333-4333-8333-333333333333";

export const proyectosDemo: Proyecto[] = [
  {
    id: PROYECTO_REDISENO_WEB_ID,
    name: "Rediseño web",
    color: "lime",
    archived: false,
    createdAt: "2026-06-29T08:00:00.000Z"
  },
  {
    id: PROYECTO_INFRA_VPS_ID,
    name: "Infra VPS",
    color: "red",
    archived: false,
    createdAt: "2026-06-29T08:10:00.000Z"
  },
  {
    id: PROYECTO_APP_MOVIL_ID,
    name: "App movil",
    color: "blue",
    archived: false,
    createdAt: "2026-06-29T08:20:00.000Z"
  }
];

export const tareasDemo: Tarea[] = [
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    projectId: PROYECTO_REDISENO_WEB_ID,
    title: "Maquetar layout principal",
    description: "Recrear la pantalla de inicio y lista densa con tokens reales.",
    status: "in_progress",
    priority: "high",
    dueDate: "2026-06-30",
    position: 1,
    createdAt: "2026-06-29T09:00:00.000Z",
    completedAt: null,
    tags: ["ui", "mobile"],
    subtaskDone: 2,
    subtaskTotal: 3,
    commentCount: 1
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    projectId: PROYECTO_INFRA_VPS_ID,
    title: "Preparar Docker Compose",
    description: "Definir app, db, Caddy y volumen persistente.",
    status: "pending",
    priority: "medium",
    dueDate: "2026-07-01",
    position: 2,
    createdAt: "2026-06-29T09:15:00.000Z",
    completedAt: null,
    tags: ["vps", "docker"],
    subtaskDone: 1,
    subtaskTotal: 4,
    commentCount: 0
  },
  {
    id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    projectId: PROYECTO_REDISENO_WEB_ID,
    title: "Definir login privado",
    description: "Cerrar registro publico y proteger rutas privadas.",
    status: "paused",
    priority: "high",
    dueDate: "2026-07-02",
    position: 3,
    createdAt: "2026-06-29T09:30:00.000Z",
    completedAt: null,
    tags: ["auth"],
    subtaskDone: 0,
    subtaskTotal: 2,
    commentCount: 2
  }
];

export const subtareasDemo: Subtarea[] = [
  {
    id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    taskId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    title: "Extraer tokens visuales",
    done: true,
    position: 1
  },
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    taskId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    title: "Crear layout responsive",
    done: true,
    position: 2
  },
  {
    id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
    taskId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    title: "Conectar acciones reales",
    done: false,
    position: 3
  },
  {
    id: "12121212-1212-4121-8121-121212121212",
    taskId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    title: "Definir volumen PostgreSQL",
    done: true,
    position: 1
  },
  {
    id: "34343434-3434-4343-8343-343434343434",
    taskId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    title: "Crear Caddyfile",
    done: false,
    position: 2
  },
  {
    id: "56565656-5656-4565-8565-565656565656",
    taskId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    title: "Cerrar registro publico",
    done: false,
    position: 1
  }
];

export const comentariosDemo: Comentario[] = [
  {
    id: "78787878-7878-4787-8787-787878787878",
    taskId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    author: "Alex",
    body: "Primero dejar la app usable y despues conectar persistencia server.",
    createdAt: "2026-06-29T10:00:00.000Z"
  },
  {
    id: "90909090-9090-4909-8909-909090909090",
    taskId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    author: "Alex",
    body: "El login debe bloquear cualquier acceso publico.",
    createdAt: "2026-06-29T10:10:00.000Z"
  }
];

export function calcularProgresoProyecto(projectId: string, tareas: Tarea[]) {
  const tareasProyecto = tareas.filter((tarea) => tarea.projectId === projectId);
  const total = tareasProyecto.length;
  const completadas = tareasProyecto.filter((tarea) => tarea.status === "done").length;
  const porcentaje = total === 0 ? 0 : Math.round((completadas / total) * 100);

  return { total, completadas, porcentaje };
}
