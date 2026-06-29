import type { FastifyInstance } from "fastify";

import { calcularProgresoProyecto, proyectosDemo, tareasDemo } from "@ori-tareas/shared";

export async function registrarRutasProyectos(app: FastifyInstance) {
  app.get("/api/projects", async () =>
    proyectosDemo.map((proyecto) => ({
      ...proyecto,
      progress: calcularProgresoProyecto(proyecto.id, tareasDemo)
    }))
  );
}
