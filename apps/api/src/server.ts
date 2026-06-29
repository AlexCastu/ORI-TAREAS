import fastify from "fastify";
import fastifyStatic from "@fastify/static";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { config, esProduccion } from "./config.js";
import { registrarSeguridad } from "./plugins/security.js";
import { protegerApiPrivada, registrarRutasAuth } from "./routes/auth.js";
import { registrarRutasHealth } from "./routes/health.js";
import { registrarRutasProyectos } from "./routes/projects.js";
import { registrarRutasTareas } from "./routes/tasks.js";

export async function crearServidor() {
  const app = fastify({
    logger: {
      level: esProduccion ? "info" : "debug"
    }
  });

  await registrarSeguridad(app);
  await registrarRutasHealth(app);
  await registrarRutasAuth(app);
  app.addHook("preHandler", protegerApiPrivada);
  await registrarRutasProyectos(app);
  await registrarRutasTareas(app);

  const webDistPath = join(process.cwd(), "apps", "web", "dist");

  if (esProduccion && existsSync(webDistPath)) {
    await app.register(fastifyStatic, {
      root: webDistPath,
      prefix: "/"
    });

    app.setNotFoundHandler(async (request, reply) => {
      if (request.url.startsWith("/api")) {
        return reply.code(404).send({ message: "Ruta API no encontrada" });
      }

      return reply.sendFile("index.html");
    });
  }

  return app;
}

async function iniciarServidor() {
  const app = await crearServidor();

  try {
    await app.listen({
      host: config.host,
      port: config.port
    });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

const rutaActual = fileURLToPath(import.meta.url);
const esEntradaPrincipal =
  process.argv[1] !== undefined && pathToFileURL(process.argv[1]).href === pathToFileURL(rutaActual).href;

if (esEntradaPrincipal) {
  await iniciarServidor();
}
