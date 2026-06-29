import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { config, esProduccion } from "../config.js";

const SESSION_COOKIE = "ori_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

type Sesion = {
  email: string;
  expiresAt: number;
};

const sesiones = new Map<string, Sesion>();

const LoginSchema = z.object({
  email: z.email(),
  password: z.string().min(1)
});

export async function registrarRutasAuth(app: FastifyInstance) {
  app.post("/api/auth/login", async (request, reply) => {
    const login = LoginSchema.safeParse(request.body);

    if (!login.success) {
      return reply.code(400).send({
        authenticated: false,
        message: "Credenciales invalidas"
      });
    }

    if (!credencialesValidas(login.data.email, login.data.password)) {
      return reply.code(401).send({
        authenticated: false,
        message: "Email o password incorrectos"
      });
    }

    const token = randomBytes(32).toString("hex");
    sesiones.set(hashToken(token), {
      email: config.adminEmail,
      expiresAt: Date.now() + SESSION_TTL_MS
    });

    reply.setCookie(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: esProduccion,
      sameSite: "lax",
      path: "/",
      maxAge: Math.floor(SESSION_TTL_MS / 1000)
    });

    return {
      authenticated: true,
      user: {
        email: config.adminEmail
      }
    };
  });

  app.post("/api/auth/logout", async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) sesiones.delete(hashToken(token));

    reply.clearCookie(SESSION_COOKIE, {
      path: "/"
    });

    return {
      authenticated: false
    };
  });

  app.get("/api/auth/session", async (request, reply) => {
    const sesion = obtenerSesion(request);

    if (!sesion) {
      return reply.code(401).send({
        authenticated: false
      });
    }

    return {
      authenticated: true,
      user: {
        email: sesion.email
      }
    };
  });
}

export async function protegerApiPrivada(request: FastifyRequest, reply: FastifyReply) {
  if (!request.url.startsWith("/api/") || request.url.startsWith("/api/auth/")) return;

  const sesion = obtenerSesion(request);
  if (!sesion) {
    return reply.code(401).send({
      message: "Sesion requerida"
    });
  }
}

function obtenerSesion(request: FastifyRequest) {
  const token = request.cookies[SESSION_COOKIE];
  if (!token) return null;

  const tokenHash = hashToken(token);
  const sesion = sesiones.get(tokenHash);
  if (!sesion) return null;

  if (sesion.expiresAt <= Date.now()) {
    sesiones.delete(tokenHash);
    return null;
  }

  return sesion;
}

function credencialesValidas(email: string, password: string) {
  return compararSeguro(email, config.adminEmail) && compararSeguro(password, config.adminPassword);
}

function compararSeguro(valor: string, esperado: string) {
  const valorBuffer = Buffer.from(valor);
  const esperadoBuffer = Buffer.from(esperado);

  if (valorBuffer.length !== esperadoBuffer.length) return false;
  return timingSafeEqual(valorBuffer, esperadoBuffer);
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
