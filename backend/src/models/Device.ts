import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../config/database.js";

export interface DeviceAttributes {
  id: string;
  name: string;
  brand: string;
  category: string;
  imageUrl: string | null;
  source: string;
  externalId: string;
  specs: Record<string, unknown>;
  score: number;
}

export type DeviceCreationAttributes = Optional<
  DeviceAttributes,
  "id" | "imageUrl" | "specs" | "score"
>;

export class Device
  extends Model<DeviceAttributes, DeviceCreationAttributes>
  implements DeviceAttributes
{
  declare id: string;
  declare name: string;
  declare brand: string;
  declare category: string;
  declare imageUrl: string | null;
  declare source: string;
  declare externalId: string;
  declare specs: Record<string, unknown>;
  declare score: number;
}

Device.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    brand: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    category: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    imageUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    source: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    externalId: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    specs: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
    score: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    sequelize,
    modelName: "Device",
    indexes: [
      {
        unique: true,
        fields: ["source", "externalId"],
      },
    ],
  }
);
