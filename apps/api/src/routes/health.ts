import type { FastifyInstance } from "fastify";

export async function registrarRutasHealth(app: FastifyInstance) {
  app.get("/healthz", async () => ({
    status: "ok",
    service: "ori-tareas-api"
  }));
}
