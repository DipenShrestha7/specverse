import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../config/database.js";

export interface WishlistAttributes {
  id: string;
  userId: string;
  deviceId: string;
}

export type WishlistCreationAttributes = Optional<WishlistAttributes, "id">;

export class Wishlist
  extends Model<WishlistAttributes, WishlistCreationAttributes>
  implements WishlistAttributes
{
  declare id: string;
  declare userId: string;
  declare deviceId: string;
}

Wishlist.init(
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
  },
  {
    sequelize,
    modelName: "Wishlist",
    indexes: [
      {
        unique: true,
        fields: ["userId", "deviceId"],
      },
    ],
  }
);
