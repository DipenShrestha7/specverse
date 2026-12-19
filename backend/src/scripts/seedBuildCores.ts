import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import type {
  BulkCreateOptions,
} from "sequelize";
import type {
  DeviceAttributes,
  DeviceCreationAttributes,
} from "../models/Device.js";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(scriptDir, "../../.env"), quiet: true });

const DEFAULT_CATEGORIES = ["CPU", "GPU", "RAM"];
const BATCH_SIZE = 200;
const UPDATE_ON_DUPLICATE = [
  "name",
  "brand",
  "category",
  "specs",
  "updatedAt",
] as unknown as (keyof DeviceAttributes)[];

interface BuildCoresJson {
  opendb_id?: unknown;
  metadata?: unknown;
  chipset_manufacturer?: unknown;
  series?: unknown;
  chipset?: unknown;
  image?: unknown;
  imageUrl?: unknown;
  image_url?: unknown;
  [key: string]: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function firstNonEmptyString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return undefined;
}

function resolveBuildCoresPath(): string {
  const configured = process.env.BUILDCORES_PATH?.trim();
  if (configured) {
    if (path.isAbsolute(configured)) {
      return configured;
    }
    const fromCwd = path.resolve(process.cwd(), configured);
    if (fs.existsSync(fromCwd)) {
      return fromCwd;
    }
    return path.resolve(scriptDir, configured);
  }

  const scriptRelative = path.resolve(scriptDir, "../../../buildcores-open-db");
  if (fs.existsSync(path.join(scriptRelative, "open-db"))) {
    return scriptRelative;
  }

  // Common local layout: buildcores-open-db checked out beside this repo.
  const sibling = path.resolve(scriptDir, "../../../../buildcores-open-db");
  if (fs.existsSync(path.join(sibling, "open-db"))) {
    return sibling;
  }

  return scriptRelative;
}

function mapToDevice(
  json: BuildCoresJson,
  category: string
): DeviceCreationAttributes | null {
  const externalId = firstNonEmptyString(json.opendb_id);
  if (!externalId) {
    return null;
  }

  const metadata = isRecord(json.metadata) ? json.metadata : {};
  const brand =
    firstNonEmptyString(metadata.manufacturer, json.chipset_manufacturer) ??
    "Unknown";
  const seriesOrChipset = firstNonEmptyString(
    json.series,
    json.chipset,
    metadata.series
  );
  const name =
    firstNonEmptyString(metadata.name) ??
    [brand, seriesOrChipset].filter(Boolean).join(" ");

  const imageUrl =
    firstNonEmptyString(
      metadata.imageUrl,
      metadata.image_url,
      metadata.image,
      json.imageUrl,
      json.image_url,
      json.image
    ) ?? null;

  return {
    source: "buildcores",
    externalId,
    name,
    brand,
    category,
    imageUrl,
    specs: json as Record<string, unknown>,
  };
}

interface DeviceModelLike {
  bulkCreate(
    records: DeviceCreationAttributes[],
    options: BulkCreateOptions<DeviceAttributes>
  ): Promise<unknown>;
}

async function seedCategory(
  Device: DeviceModelLike,
  category: string,
  folderPath: string
): Promise<{ seeded: number; skipped: number }> {
  const files = fs
    .readdirSync(folderPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .sort((a, b) => a.name.localeCompare(b.name));

  let seeded = 0;
  let skipped = 0;
  const seenExternalIds = new Set<string>();

  for (let start = 0; start < files.length; start += BATCH_SIZE) {
    const batch: DeviceCreationAttributes[] = [];

    for (const entry of files.slice(start, start + BATCH_SIZE)) {
      try {
        const raw = fs.readFileSync(path.join(folderPath, entry.name), "utf8");
        const json = JSON.parse(raw) as BuildCoresJson;
        const device = mapToDevice(json, category);

        if (!device || seenExternalIds.has(device.externalId)) {
          skipped += 1;
          continue;
        }

        seenExternalIds.add(device.externalId);
        batch.push(device);
      } catch (error) {
        skipped += 1;
        const message = error instanceof Error ? error.message : String(error);
        console.warn(`Skipping ${category}/${entry.name}: ${message}`);
      }
    }

    if (batch.length > 0) {
      await Device.bulkCreate(batch, {
        updateOnDuplicate: UPDATE_ON_DUPLICATE,
      });
      seeded += batch.length;
    }
  }

  return { seeded, skipped };
}

async function main() {
  const { Device } = await import("../models/index.js");
  const { sequelize } = await import("../config/database.js");

  try {
    const buildCoresPath = resolveBuildCoresPath();
    const openDbPath = path.join(buildCoresPath, "open-db");

    if (!fs.existsSync(openDbPath)) {
      throw new Error(
        `Could not find buildcores open-db folder at ${openDbPath}. Set BUILDCORES_PATH in backend/.env.`
      );
    }

    const availableFolders = fs
      .readdirSync(openDbPath, { withFileTypes: true })
      .filter((entry) => entry.isDirectory());
    const requestedCategories = process.argv.slice(2).filter(Boolean);
    const categories =
      requestedCategories.length > 0 ? requestedCategories : DEFAULT_CATEGORIES;

    await sequelize.authenticate();

    let totalSeeded = 0;
    let totalSkipped = 0;
    let missingCategory = false;

    for (const requested of categories) {
      const folder = availableFolders.find(
        (entry) => entry.name.toLowerCase() === requested.toLowerCase()
      );

      if (!folder) {
        console.warn(
          `Category "${requested}" not found under ${openDbPath}; skipping.`
        );
        missingCategory = true;
        continue;
      }

      const category = folder.name.toLowerCase();
      const result = await seedCategory(
        Device,
        category,
        path.join(openDbPath, folder.name)
      );
      totalSeeded += result.seeded;
      totalSkipped += result.skipped;

      console.log(
        `[${category}] seeded ${result.seeded} devices` +
          (result.skipped > 0 ? `, skipped ${result.skipped}` : "")
      );
    }

    console.log(
      `BuildCores seeding complete: ${totalSeeded} seeded, ${totalSkipped} skipped.`
    );

    if (missingCategory) {
      process.exitCode = 1;
    }
  } finally {
    await sequelize.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
