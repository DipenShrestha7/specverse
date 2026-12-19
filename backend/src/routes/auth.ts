import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { UniqueConstraintError } from "sequelize";
import { sequelize } from "../config/database.js";
import { Session, User } from "../models/index.js";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  requireAuth,
} from "../plugins/auth.js";

interface RegisterBody {
  username?: string;
  email?: string;
  password?: string;
}

interface LoginBody {
  email?: string;
  username?: string;
  password?: string;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) {
    return false;
  }
  const expected = Buffer.from(hash, "hex");
  const actual = crypto.scryptSync(password, salt, 64);
  return (
    expected.length === actual.length &&
    crypto.timingSafeEqual(expected, actual)
  );
}

function toPublicUser(user: User) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
  };
}

function setSessionCookie() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

async function createSession(userId: string) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  await Session.create({ userId, token, expiresAt });
  return token;
}

export default async function authRoutes(app: FastifyInstance) {
  app.post<{ Body: RegisterBody }>("/api/auth/register", async (request, reply) => {
    const username = request.body?.username?.trim();
    const email = request.body?.email?.trim().toLowerCase();
    const password = request.body?.password;

    if (!username || !email || !password) {
      return reply
        .code(400)
        .send({ error: "username, email, and password are required" });
    }

    const existing = await User.findOne({ where: { email } });
    if (existing) {
      return reply.code(409).send({ error: "Email is already registered" });
    }

    const passwordHash = hashPassword(password);
    let user: User;
    let token: string;

    try {
      const result = await sequelize.transaction(async (transaction) => {
        const created = await User.create(
          { username, email, passwordHash },
          { transaction }
        );
        const sessionToken = crypto.randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
        await Session.create(
          { userId: created.id, token: sessionToken, expiresAt },
          { transaction }
        );
        return { created, sessionToken };
      });
      user = result.created;
      token = result.sessionToken;
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        return reply.code(409).send({ error: "Email is already registered" });
      }
      throw error;
    }

    reply.setCookie(SESSION_COOKIE_NAME, token, setSessionCookie());
    return reply.code(201).send({ user: toPublicUser(user) });
  });

  app.post<{ Body: LoginBody }>("/api/auth/login", async (request, reply) => {
    const email = request.body?.email?.trim().toLowerCase();
    const username = request.body?.username?.trim();
    const password = request.body?.password;

    if ((!email && !username) || !password) {
      return reply
        .code(400)
        .send({ error: "email (or username) and password are required" });
    }

    const user = await User.findOne({
      where: email ? { email } : { username },
    });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return reply.code(401).send({ error: "Invalid credentials" });
    }

    const token = await createSession(user.id);
    reply.setCookie(SESSION_COOKIE_NAME, token, setSessionCookie());
    return reply.send({ user: toPublicUser(user) });
  });

  app.post("/api/auth/logout", async (request, reply) => {
    const token = request.cookies?.[SESSION_COOKIE_NAME];
    if (token) {
      await Session.destroy({ where: { token } });
    }
    reply.clearCookie(SESSION_COOKIE_NAME, setSessionCookie());
    return reply.send({ success: true });
  });

  app.get("/api/auth/me", { preHandler: requireAuth }, async (request) => {
    return request.user;
  });
}
