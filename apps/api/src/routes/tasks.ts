import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { EstadoTareaSchema, PrioridadTareaSchema, tareasDemo } from "@ori-tareas/shared";

const FiltrosTareasSchema = z.object({
  project: z.uuid().optional(),
  status: EstadoTareaSchema.optional(),
  priority: PrioridadTareaSchema.optional(),
  q: z.string().optional()
});

export async function registrarRutasTareas(app: FastifyInstance) {
  app.get("/api/tasks", async (request, reply) => {
    const filtros = FiltrosTareasSchema.safeParse(request.query);

    if (!filtros.success) {
      return reply.code(400).send({
        message: "Filtros de tareas invalidos",
        issues: filtros.error.issues
      });
    }

    const { project, status, priority, q } = filtros.data;
    const textoBusqueda = q?.trim().toLowerCase();

    return tareasDemo.filter((tarea) => {
      if (project && tarea.projectId !== project) return false;
      if (status && tarea.status !== status) return false;
      if (priority && tarea.priority !== priority) return false;
      if (!textoBusqueda) return true;

      return (
        tarea.title.toLowerCase().includes(textoBusqueda) ||
        (tarea.description?.toLowerCase().includes(textoBusqueda) ?? false)
      );
    });
  });
}
