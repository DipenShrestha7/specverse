import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../config/database.js";

export interface ChatSessionAttributes {
  id: string;
  userId: string;
  title: string | null;
}

export type ChatSessionCreationAttributes = Optional<
  ChatSessionAttributes,
  "id" | "title"
>;

export class ChatSession
  extends Model<ChatSessionAttributes, ChatSessionCreationAttributes>
  implements ChatSessionAttributes
{
  declare id: string;
  declare userId: string;
  declare title: string | null;
}

ChatSession.init(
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
    title: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: "ChatSession",
  }
);
