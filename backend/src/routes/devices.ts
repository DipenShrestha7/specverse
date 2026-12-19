import type { FastifyInstance } from "fastify";
import { Op, Order, WhereOptions } from "sequelize";
import {
  Comment,
  Device,
  Reaction,
  User,
  Wishlist,
} from "../models/index.js";
import { loadRequestUser } from "../plugins/auth.js";
import { escapeLike, isUuid } from "../utils/validation.js";

interface DeviceListQuery {
  page?: string;
  limit?: string;
  category?: string;
  brand?: string;
  search?: string;
  sort?: string;
}

interface CompareQuery {
  ids?: string;
}

const SORT_OPTIONS: Record<string, Order> = {
  score: [
    ["score", "DESC"],
    ["createdAt", "DESC"],
  ],
  newest: [["createdAt", "DESC"]],
  name: [["name", "ASC"]],
};

export default async function deviceRoutes(app: FastifyInstance) {
  app.get<{ Querystring: DeviceListQuery }>("/api/devices", async (request) => {
    const page = Math.max(1, Number.parseInt(request.query.page ?? "1", 10) || 1);
    const requestedLimit = Number.parseInt(request.query.limit ?? "20", 10) || 20;
    const limit = Math.min(Math.max(1, requestedLimit), 100);

    const where: WhereOptions = {};
    const category = request.query.category?.trim();
    const brand = request.query.brand?.trim();
    const search = request.query.search?.trim();

    if (category) {
      where.category = { [Op.iLike]: category };
    }
    if (brand) {
      where.brand = { [Op.iLike]: brand };
    }
    if (search) {
      where.name = { [Op.iLike]: `%${escapeLike(search)}%` };
    }

    const sortKey = request.query.sort && SORT_OPTIONS[request.query.sort]
      ? request.query.sort
      : "score";

    const { rows, count } = await Device.findAndCountAll({
      where,
      order: SORT_OPTIONS[sortKey],
      limit,
      offset: (page - 1) * limit,
    });

    return {
      devices: rows,
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
    };
  });

  app.get<{ Querystring: CompareQuery }>(
    "/api/devices/compare",
    async (request, reply) => {
      const rawIds = request.query.ids;
      if (!rawIds) {
        return reply.code(400).send({ error: "ids query parameter is required" });
      }

      const ids = Array.from(
        new Set(
          rawIds
            .split(",")
            .map((id) => id.trim())
            .filter(Boolean)
        )
      );

      if (ids.length === 0) {
        return reply.code(400).send({ error: "At least one device id is required" });
      }
      if (!ids.every(isUuid)) {
        return reply.code(400).send({ error: "One or more device ids are invalid" });
      }

      const devices = await Device.findAll({ where: { id: { [Op.in]: ids } } });
      const byId = new Map(devices.map((device) => [device.id, device]));
      const missing = ids.filter((id) => !byId.has(id));

      if (missing.length > 0) {
        return reply.code(404).send({
          error: "One or more devices were not found",
          missing,
        });
      }

      return { devices: ids.map((id) => byId.get(id)) };
    }
  );

  app.get<{ Params: { id: string } }>(
    "/api/devices/:id",
    async (request, reply) => {
      const { id } = request.params;
      if (!isUuid(id)) {
        return reply.code(400).send({ error: "Invalid device id" });
      }

      const device = await Device.findByPk(id);
      if (!device) {
        return reply.code(404).send({ error: "Device not found" });
      }

      const comments = await Comment.findAll({
        where: { deviceId: id },
        order: [["createdAt", "DESC"]],
      });
      const authorIds = Array.from(new Set(comments.map((c) => c.userId)));
      const authors =
        authorIds.length > 0
          ? await User.findAll({
              where: { id: { [Op.in]: authorIds } },
              attributes: ["id", "username"],
            })
          : [];
      const authorsById = new Map(authors.map((author) => [author.id, author]));

      const commentsWithAuthors = comments.map((comment) => {
        const author = authorsById.get(comment.userId);
        return {
          ...comment.toJSON(),
          user: author ? { id: author.id, username: author.username } : null,
        };
      });

      const user = await loadRequestUser(request);
      if (!user) {
        return {
          ...device.toJSON(),
          comments: commentsWithAuthors,
        };
      }

      const [wishlist, reaction] = await Promise.all([
        Wishlist.findOne({ where: { userId: user.id, deviceId: id } }),
        Reaction.findOne({
          where: { userId: user.id, targetType: "device", targetId: id },
        }),
      ]);

      return {
        ...device.toJSON(),
        comments: commentsWithAuthors,
        inWishlist: Boolean(wishlist),
        userReaction: reaction ? reaction.value : 0,
      };
    }
  );
}
