import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../config/database.js";

export interface ChatMessageAttributes {
  id: string;
  chatSessionId: string;
  role: "user" | "assistant";
  content: string;
}

export type ChatMessageCreationAttributes = Optional<ChatMessageAttributes, "id">;

export class ChatMessage
  extends Model<ChatMessageAttributes, ChatMessageCreationAttributes>
  implements ChatMessageAttributes
{
  declare id: string;
  declare chatSessionId: string;
  declare role: "user" | "assistant";
  declare content: string;
}

ChatMessage.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    chatSessionId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: "ChatSessions",
        key: "id",
      },
    },
    role: {
      type: DataTypes.ENUM("user", "assistant"),
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "ChatMessage",
  }
);
