import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import type { FastifyInstance } from "fastify";

import { config, esProduccion } from "../config.js";

export async function registrarSeguridad(app: FastifyInstance) {
  await app.register(helmet);

  await app.register(cookie, {
    secret: config.authSecret
  });

  await app.register(rateLimit, {
    max: 120,
    timeWindow: "1 minute"
  });

  if (!esProduccion) {
    await app.register(cors, {
      credentials: true,
      origin: ["http://localhost:5173", config.appUrl]
    });
  }
}
