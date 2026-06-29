import {
  ArchivoProyectoSchema,
  ComentarioSchema,
  ExportacionSchema,
  ProyectoSchema,
  SubtareaSchema,
  TareaSchema,
  comentariosDemo,
  proyectosDemo,
  subtareasDemo,
  tareasDemo,
  type ColorProyecto,
  type Comentario,
  type Exportacion,
  type ArchivoProyecto,
  type Proyecto,
  type Subtarea,
  type Tarea
} from "@ori-tareas/shared";
import { z } from "zod";

export type VistaApp = "inicio" | "proyectos" | "tareas" | "kanban" | "ajustes";
export type TemaApp = "dark" | "light" | "system";
export type DensidadApp = "compacta" | "comoda";
export type AcentoApp = "lime" | "blue" | "violet";

export type AjustesApp = {
  theme: TemaApp;
  density: DensidadApp;
  accent: AcentoApp;
  showCompleted: boolean;
};

export type EstadoApp = {
  projects: Proyecto[];
  tasks: Tarea[];
  subtasks: Subtarea[];
  comments: Comentario[];
  projectFiles: ArchivoProyecto[];
  settings: AjustesApp;
};

const STORAGE_KEY = "ori-tareas-state-v1";

const AjustesSchema = z.object({
  theme: z.enum(["dark", "light", "system"]).default("dark"),
  density: z.enum(["compacta", "comoda"]).default("compacta"),
  accent: z.enum(["lime", "blue", "violet"]).default("lime"),
  showCompleted: z.boolean().default(true)
});

const EstadoAppSchema = z.object({
  projects: z.array(ProyectoSchema),
  tasks: z.array(TareaSchema),
  subtasks: z.array(SubtareaSchema),
  comments: z.array(ComentarioSchema),
  projectFiles: z.array(ArchivoProyectoSchema).default([]),
  settings: AjustesSchema
});

export const ajustesIniciales: AjustesApp = {
  theme: "dark",
  density: "compacta",
  accent: "lime",
  showCompleted: true
};

export function crearEstadoInicial(): EstadoApp {
  return {
    projects: proyectosDemo,
    tasks: tareasDemo,
    subtasks: subtareasDemo,
    comments: comentariosDemo,
    projectFiles: [],
    settings: ajustesIniciales
  };
}

export function cargarEstado(): EstadoApp {
  if (typeof window === "undefined") return crearEstadoInicial();

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return crearEstadoInicial();

  try {
    const parsed = EstadoAppSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : crearEstadoInicial();
  } catch {
    return crearEstadoInicial();
  }
}

export function guardarEstado(estado: EstadoApp) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
}

export function limpiarEstadoGuardado() {
  window.localStorage.removeItem(STORAGE_KEY);
}

export function crearExportacion(estado: EstadoApp): Exportacion {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    projects: estado.projects,
    tasks: estado.tasks,
    subtasks: estado.subtasks,
    comments: estado.comments,
    projectFiles: estado.projectFiles
  };
}

export function parsearImportacion(raw: string): Omit<EstadoApp, "settings"> {
  const parsed = ExportacionSchema.parse(JSON.parse(raw));

  return {
    projects: parsed.projects,
    tasks: parsed.tasks,
    subtasks: parsed.subtasks,
    comments: parsed.comments,
    projectFiles: parsed.projectFiles
  };
}

export function generarId() {
  return crypto.randomUUID();
}

export function descargarJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = filename;
  enlace.click();
  URL.revokeObjectURL(url);
}

export const coloresProyectoDisponibles: ColorProyecto[] = [
  "lime",
  "blue",
  "red",
  "amber",
  "violet"
];
