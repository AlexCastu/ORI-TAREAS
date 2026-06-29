import "dotenv/config";

const PUERTO_DEFECTO = 3000;

export const config = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  host: process.env.HOST ?? "0.0.0.0",
  port: Number(process.env.PORT ?? PUERTO_DEFECTO),
  appUrl: process.env.APP_URL ?? "http://localhost:5173",
  databaseUrl:
    process.env.DATABASE_URL ?? "postgres://ori_tareas:change-me@localhost:5432/ori_tareas",
  authSecret: process.env.AUTH_SECRET ?? "dev-secret-change-me",
  adminEmail: process.env.ADMIN_EMAIL ?? "admin@example.com",
  adminPassword: process.env.ADMIN_PASSWORD ?? "change-me"
};

export const esProduccion = config.nodeEnv === "production";
