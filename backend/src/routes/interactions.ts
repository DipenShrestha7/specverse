import type { FastifyInstance } from "fastify";
import { Op } from "sequelize";
import { sequelize } from "../config/database.js";
import {
  Comment,
  Device,
  Reaction,
  Wishlist,
} from "../models/index.js";
import { requireAuth } from "../plugins/auth.js";
import { isUuid } from "../utils/validation.js";

interface ReactionBody {
  targetType?: unknown;
  targetId?: unknown;
  value?: unknown;
}

interface CommentBody {
  deviceId?: unknown;
  content?: unknown;
}

export default async function interactionRoutes(app: FastifyInstance) {
  app.post<{ Params: { deviceId: string } }>(
    "/api/wishlists/:deviceId",
    { preHandler: requireAuth },
    async (request, reply) => {
      const { deviceId } = request.params;
      if (!isUuid(deviceId)) {
        return reply.code(400).send({ error: "Invalid device id" });
      }

      const device = await Device.findByPk(deviceId);
      if (!device) {
        return reply.code(404).send({ error: "Device not found" });
      }

      const [wishlist, created] = await Wishlist.findOrCreate({
        where: { userId: request.user!.id, deviceId },
        defaults: { userId: request.user!.id, deviceId },
      });

      return reply.code(created ? 201 : 200).send({ wishlist });
    }
  );

  app.delete<{ Params: { deviceId: string } }>(
    "/api/wishlists/:deviceId",
    { preHandler: requireAuth },
    async (request, reply) => {
      const { deviceId } = request.params;
      if (!isUuid(deviceId)) {
        return reply.code(400).send({ error: "Invalid device id" });
      }

      const removed = await Wishlist.destroy({
        where: { userId: request.user!.id, deviceId },
      });

      return reply.send({ success: true, removed: removed > 0 });
    }
  );

  app.get(
    "/api/wishlists",
    { preHandler: requireAuth },
    async (request) => {
      const wishlists = await Wishlist.findAll({
        where: { userId: request.user!.id },
        order: [["createdAt", "DESC"]],
      });
      const deviceIds = wishlists.map((wishlist) => wishlist.deviceId);

      if (deviceIds.length === 0) {
        return { devices: [] };
      }

      const devices = await Device.findAll({
        where: { id: { [Op.in]: deviceIds } },
      });
      const devicesById = new Map(devices.map((device) => [device.id, device]));

      return {
        devices: deviceIds
          .map((deviceId) => devicesById.get(deviceId))
          .filter((device): device is Device => Boolean(device)),
      };
    }
  );

  app.post<{ Body: ReactionBody }>(
    "/api/reactions",
    { preHandler: requireAuth },
    async (request, reply) => {
      const { targetType, targetId, value } = request.body ?? {};

      if (targetType !== "device" && targetType !== "comment") {
        return reply
          .code(400)
          .send({ error: "targetType must be 'device' or 'comment'" });
      }
      if (!isUuid(targetId)) {
        return reply.code(400).send({ error: "Invalid targetId" });
      }
      if (value !== 1 && value !== -1) {
        return reply.code(400).send({ error: "value must be 1 or -1" });
      }

      const userId = request.user!.id;
      const result = await sequelize.transaction(async (transaction) => {
        const target =
          targetType === "device"
            ? await Device.findByPk(targetId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
              })
            : await Comment.findByPk(targetId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
              });

        if (!target) {
          return null;
        }

        const existing = await Reaction.findOne({
          where: { userId, targetType, targetId },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        let delta: number;
        let action: "added" | "removed" | "changed";
        let reaction: Reaction | null;

        if (existing) {
          if (existing.value === value) {
            delta = -existing.value;
            await existing.destroy({ transaction });
            reaction = null;
            action = "removed";
          } else {
            delta = value * 2;
            existing.value = value;
            await existing.save({ transaction });
            reaction = existing;
            action = "changed";
          }
        } else {
          delta = value;
          reaction = await Reaction.create(
            { userId, targetType, targetId, value },
            { transaction }
          );
          action = "added";
        }

        target.score += delta;
        await target.save({ transaction });

        return {
          action,
          value: reaction ? reaction.value : 0,
          score: target.score,
          reaction: reaction ? reaction.toJSON() : null,
        };
      });

      if (!result) {
        return reply.code(404).send({ error: `${targetType} not found` });
      }

      return reply.send(result);
    }
  );

  app.post<{ Body: CommentBody }>(
    "/api/comments",
    { preHandler: requireAuth },
    async (request, reply) => {
      const { deviceId, content } = request.body ?? {};

      if (!isUuid(deviceId)) {
        return reply.code(400).send({ error: "Invalid deviceId" });
      }
      if (typeof content !== "string" || !content.trim()) {
        return reply.code(400).send({ error: "content is required" });
      }

      const device = await Device.findByPk(deviceId);
      if (!device) {
        return reply.code(404).send({ error: "Device not found" });
      }

      const comment = await Comment.create({
        userId: request.user!.id,
        deviceId,
        content: content.trim(),
      });

      return reply.code(201).send({ comment });
    }
  );

  app.delete<{ Params: { id: string } }>(
    "/api/comments/:id",
    { preHandler: requireAuth },
    async (request, reply) => {
      const { id } = request.params;
      if (!isUuid(id)) {
        return reply.code(400).send({ error: "Invalid comment id" });
      }

      const comment = await Comment.findByPk(id);
      if (!comment) {
        return reply.code(404).send({ error: "Comment not found" });
      }
      if (comment.userId !== request.user!.id) {
        return reply
          .code(403)
          .send({ error: "You can only delete your own comments" });
      }

      await sequelize.transaction(async (transaction) => {
        await Reaction.destroy({
          where: { targetType: "comment", targetId: id },
          transaction,
        });
        await comment.destroy({ transaction });
      });

      return reply.send({ success: true });
    }
  );
}
