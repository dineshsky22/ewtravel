// Uploaded files. Normally a folder on the server's disk (UPLOADS_DIR). With FILE_STORAGE=database the bytes go in the
// stored_files table instead, for hosts without a lasting disk. To move to cloud storage, change only save(),
// readStored() and discardStored() here.
import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { files, storedFiles } from "@/db/schema";

export const PUBLIC_IMAGE = "public_image";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const root = () => path.resolve(/* turbopackIgnore: true */ process.env.UPLOADS_DIR ?? ".data/uploads");

const inDatabase = () => process.env.FILE_STORAGE === "database";

async function save(key: string, bytes: Buffer) {
  if (inDatabase()) {
    await getDb().insert(storedFiles).values({ storageKey: key, bytes });
    return;
  }
  await mkdir(root(), { recursive: true });
  await writeFile(path.join(root(), key), bytes, { flag: "wx" });
}

export async function readStored(key: string): Promise<Buffer> {
  if (inDatabase()) {
    const [row] = await getDb().select({ bytes: storedFiles.bytes }).from(storedFiles).where(eq(storedFiles.storageKey, path.basename(key)));
    if (!row) throw new Error("Stored file not found.");
    return row.bytes;
  }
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

// ---------- Documents sent with corporate quotation requests ----------

export const ENQUIRY_DOCUMENT = "enquiry_document";
export const DOCUMENT_LIMITS = { files: 5, fileBytes: 10 * 1024 * 1024, totalBytes: 20 * 1024 * 1024 } as const;

export type StagedFile = { storageKey: string; originalName: string; mimeType: string; sizeBytes: number };
type Document = { name: string; bytes: Buffer; mime: string; ext: string };

/** PDF, JPG, PNG, Word and Excel, judged by the bytes. Old .doc and .xls files are refused because they can carry macros. */
function documentType(b: Buffer, name: string): { mime: string; ext: string } | null {
  if (b.toString("latin1", 0, 5) === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  const image = imageType(b);
  if (image && image.ext !== "webp") return image;
  if (b.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) {
    const ext = name.toLowerCase().split(".").pop();
    if (ext === "docx") return { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext };
    if (ext === "xlsx") return { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ext };
  }
  return null;
}

/** Keeps the name readable but drops folders and control characters. */
function cleanName(name: string): string {
  return path.basename(name.replace(/\\/g, "/")).replace(/[\u0000-\u001f\u007f"]/g, "").trim().slice(0, 150) || "document";
}

export type DocumentsResult = { ok: true; documents: Document[] } | { ok: false; error: string; values?: Record<string, string | number> };

/** Checks the files chosen in a form. Nothing is saved yet. */
export async function readDocuments(values: FormDataEntryValue[]): Promise<DocumentsResult> {
  const chosen = values.filter((v): v is File => v instanceof File && v.size > 0);
  if (chosen.length > DOCUMENT_LIMITS.files) return { ok: false, error: "Attach at most {n} files.", values: { n: DOCUMENT_LIMITS.files } };
  if (chosen.reduce((sum, f) => sum + f.size, 0) > DOCUMENT_LIMITS.totalBytes) return { ok: false, error: "The files together must be smaller than 20 MB." };
  const documents: Document[] = [];
  for (const file of chosen) {
    const name = cleanName(file.name);
    if (file.size > DOCUMENT_LIMITS.fileBytes) return { ok: false, error: "{name} is larger than 10 MB.", values: { name } };
    const bytes = Buffer.from(await file.arrayBuffer());
    const type = documentType(bytes, name);
    if (!type) return { ok: false, error: "{name} is not a PDF, JPG, PNG, Word (.docx) or Excel (.xlsx) file.", values: { name } };
    documents.push({ name, bytes, ...type });
  }
  return { ok: true, documents };
}

/** Writes the files to storage. Call discardStored if the database rows cannot be saved. */
export async function storeDocuments(documents: Document[]): Promise<StagedFile[]> {
  const staged: StagedFile[] = [];
  try {
    for (const d of documents) {
      const storageKey = `${randomUUID()}.${d.ext}`;
      await save(storageKey, d.bytes);
      staged.push({ storageKey, originalName: d.name, mimeType: d.mime, sizeBytes: d.bytes.length });
    }
  } catch (error) {
    await discardStored(staged);
    throw error;
  }
  return staged;
}

export async function discardStored(staged: StagedFile[]): Promise<void> {
  if (inDatabase()) {
    if (staged.length) await getDb().delete(storedFiles).where(inArray(storedFiles.storageKey, staged.map((f) => f.storageKey))).catch(() => undefined);
    return;
  }
  await Promise.all(staged.map((f) => unlink(path.join(root(), f.storageKey)).catch(() => undefined)));
}
