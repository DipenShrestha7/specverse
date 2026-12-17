import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../config/database.js";

export interface CommentAttributes {
  id: string;
  userId: string;
  deviceId: string;
  content: string;
  score: number;
}

export type CommentCreationAttributes = Optional<CommentAttributes, "id" | "score">;

export class Comment
  extends Model<CommentAttributes, CommentCreationAttributes>
  implements CommentAttributes
{
  declare id: string;
  declare userId: string;
  declare deviceId: string;
  declare content: string;
  declare score: number;
}

Comment.init(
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
    deviceId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: "Devices",
        key: "id",
      },
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    score: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    sequelize,
    modelName: "Comment",
  }
);
