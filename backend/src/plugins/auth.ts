import type { FastifyReply, FastifyRequest } from "fastify";
import { Session, User } from "../models/index.js";

export const SESSION_COOKIE_NAME = "session_token";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: string;
}

declare module "fastify" {
  interface FastifyRequest {
    user?: AuthUser;
  }
}

export async function loadRequestUser(
  request: FastifyRequest
): Promise<AuthUser | null> {
  if (request.user) {
    return request.user;
  }

  const token = request.cookies?.[SESSION_COOKIE_NAME];
  if (!token) {
    return null;
  }

  const session = await Session.findOne({ where: { token } });
  if (!session) {
    return null;
  }

  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    await session.destroy();
    return null;
  }

  const user = await User.findByPk(session.userId, {
    attributes: { exclude: ["passwordHash"] },
  });
  if (!user) {
    await session.destroy();
    return null;
  }

  request.user = {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
  };
  return request.user;
}

export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const user = await loadRequestUser(request);
  if (!user) {
    return reply.code(401).send({ error: "Unauthorized" });
  }
}
