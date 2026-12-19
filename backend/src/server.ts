import Fastify from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import dotenv from "dotenv";
import { sequelize } from "./config/database.js";
import "./models/index.js";
import authRoutes from "./routes/auth.js";
import deviceRoutes from "./routes/devices.js";
import interactionRoutes from "./routes/interactions.js";

dotenv.config();

const app = Fastify({ logger: true });

const start = async () => {
  try {
    await app.register(cors, {
      origin: process.env.FRONTEND_URL || "http://localhost:5173",
      credentials: true,
    });

    await app.register(cookie, {
      secret: process.env.SESSION_SECRET || "dev-secret",
    });

    app.get("/health", async () => {
      return { status: "ok", service: "specverse-backend" };
    });

    await app.register(authRoutes);
    await app.register(deviceRoutes);
    await app.register(interactionRoutes);

    await sequelize.authenticate();
    app.log.info("Connected to PostgreSQL successfully");

    // Temporary: create tables from models until migrations are introduced.
    await sequelize.sync();
    app.log.info("Database models synced successfully");

    const port = Number(process.env.PORT) || 3000;
    await app.listen({ port, host: "0.0.0.0" });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
