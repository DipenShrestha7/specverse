import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../config/database.js";

export interface ReactionAttributes {
  id: string;
  userId: string;
  targetType: "device" | "comment";
  targetId: string;
  value: 1 | -1;
}

export type ReactionCreationAttributes = Optional<ReactionAttributes, "id">;

export class Reaction
  extends Model<ReactionAttributes, ReactionCreationAttributes>
  implements ReactionAttributes
{
  declare id: string;
  declare userId: string;
  declare targetType: "device" | "comment";
  declare targetId: string;
  declare value: 1 | -1;
}

Reaction.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: "Users",
        key: "id",
      },
    },
    targetType: {
      type: DataTypes.ENUM("device", "comment"),
      allowNull: false,
    },
    targetId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    value: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        isIn: [[1, -1]],
      },
    },
  },
  {
    sequelize,
    modelName: "Reaction",
    indexes: [
      {
        unique: true,
        fields: ["userId", "targetType", "targetId"],
      },
    ],
  }
);
