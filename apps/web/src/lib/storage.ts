// Uploaded files, kept outside the database. Today that is a folder on the server's disk.
// To move to cloud storage, change only save() and readStored() here.
import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db/client";
import { files } from "@/db/schema";

export const PUBLIC_IMAGE = "public_image";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const root = () => path.resolve(/* turbopackIgnore: true */ process.env.UPLOADS_DIR ?? ".data/uploads");

async function save(key: string, bytes: Buffer) {
  await mkdir(root(), { recursive: true });
  await writeFile(path.join(root(), key), bytes, { flag: "wx" });
}

export function readStored(key: string): Promise<Buffer> {
  return readFile(path.join(root(), path.basename(key)));
}

/** Looks at the bytes, not the name the browser sent. SVG is left out because it can carry scripts. */
function imageType(b: Buffer): { mime: string; ext: string } | null {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { mime: "image/jpeg", ext: "jpg" };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png" };
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

export type ImageResult = { ok: true; fileId: string | null } | { ok: false; error: string };

/** Saves an image from a form. `fileId` is null when no file was chosen. */
export async function savePublicImage(value: FormDataEntryValue | null, entityId: string, uploadedById: string): Promise<ImageResult> {
  if (!(value instanceof File) || value.size === 0) return { ok: true, fileId: null };
  if (value.size > MAX_IMAGE_BYTES) return { ok: false, error: "Use an image smaller than 5 MB." };
  const bytes = Buffer.from(await value.arrayBuffer());
  const type = imageType(bytes);
  if (!type) return { ok: false, error: "Use a JPG, PNG or WebP image." };
  const storageKey = `${randomUUID()}.${type.ext}`;
  await save(storageKey, bytes);
  const [row] = await getDb().insert(files).values({
    storageKey, originalName: value.name.slice(0, 200), mimeType: type.mime, sizeBytes: bytes.length,
    entityType: PUBLIC_IMAGE, entityId, uploadedById,
  }).returning({ id: files.id });
  return { ok: true, fileId: row!.id };
}
