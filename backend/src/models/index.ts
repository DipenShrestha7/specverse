import { sequelize } from "../config/database.js";
import { User } from "./User.js";
import { Session } from "./Session.js";
import { Device } from "./Device.js";
import { Wishlist } from "./Wishlist.js";
import { Reaction } from "./Reaction.js";
import { Comment } from "./Comment.js";
import { ChatSession } from "./ChatSession.js";
import { ChatMessage } from "./ChatMessage.js";

// Auth
User.hasMany(Session, { foreignKey: "userId", onDelete: "CASCADE" });
Session.belongsTo(User, { foreignKey: "userId" });

// Wishlist
User.hasMany(Wishlist, { foreignKey: "userId", onDelete: "CASCADE" });
Wishlist.belongsTo(User, { foreignKey: "userId" });
Device.hasMany(Wishlist, { foreignKey: "deviceId", onDelete: "CASCADE" });
Wishlist.belongsTo(Device, { foreignKey: "deviceId" });

// Reactions
User.hasMany(Reaction, { foreignKey: "userId", onDelete: "CASCADE" });
Reaction.belongsTo(User, { foreignKey: "userId" });

// Comments
User.hasMany(Comment, { foreignKey: "userId", onDelete: "CASCADE" });
Comment.belongsTo(User, { foreignKey: "userId" });
Device.hasMany(Comment, { foreignKey: "deviceId", onDelete: "CASCADE" });
Comment.belongsTo(Device, { foreignKey: "deviceId" });

// Vera AI chat
User.hasMany(ChatSession, { foreignKey: "userId", onDelete: "CASCADE" });
ChatSession.belongsTo(User, { foreignKey: "userId" });
ChatSession.hasMany(ChatMessage, {
  foreignKey: "chatSessionId",
  onDelete: "CASCADE",
});
ChatMessage.belongsTo(ChatSession, { foreignKey: "chatSessionId" });

export {
  sequelize,
  User,
  Session,
  Device,
  Wishlist,
  Reaction,
  Comment,
  ChatSession,
  ChatMessage,
};
