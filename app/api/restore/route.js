import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import { decryptBackup, encryptBackup } from "@/lib/backup-crypto";
import {
  getAppRootDir,
  getUploadsDir,
  resolveUploadedFilePath,
  sanitizeFilename,
} from "@/lib/uploads";

export const dynamic = "force-dynamic";

/**
 * All 24 Prisma models in schema.prisma.
 * Used for sequence synchronization (PostgreSQL & SQLite) and full-restore verification.
 */
const ALL_MODELS = [
  "Cabinet",
  "Patient",
  "Consultation",
  "RendezVous",
  "Radio",
  "BilanFile",
  "Ordonnance",
  "OrdonnanceItem",
  "Medicament",
  "Bilan",
  "BilanRecip",
  "BilanItem",
  "BilanType",
  "BilanTypeItem",
  "RecetteType",
  "RecetteTypeItem",
  "Paiement",
  "Vaccine",
  "Vaccination",
  "Justification",
  "JustificationType",
  "CourbeInfo",
  "Versement",
  "Depense",
];

/**
 * Backup JSON data keys mapped to Prisma model names and delegates.
 */
const MODEL_KEYS = [
  { dataKey: "cabinets", model: "Cabinet", delegate: "cabinet" },
  { dataKey: "medicaments", model: "Medicament", delegate: "medicament" },
  { dataKey: "bilans", model: "Bilan", delegate: "bilan" },
  { dataKey: "vaccines", model: "Vaccine", delegate: "vaccine" },
  { dataKey: "justificationTypes", model: "JustificationType", delegate: "justificationType" },
  { dataKey: "bilanTypes", model: "BilanType", delegate: "bilanType" },
  { dataKey: "bilanTypeItems", model: "BilanTypeItem", delegate: "bilanTypeItem" },
  { dataKey: "recetteTypes", model: "RecetteType", delegate: "recetteType" },
  { dataKey: "recetteTypeItems", model: "RecetteTypeItem", delegate: "recetteTypeItem" },
  { dataKey: "rendezVous", model: "RendezVous", delegate: "rendezVous" },
  { dataKey: "patients", model: "Patient", delegate: "patient" },
  { dataKey: "consultations", model: "Consultation", delegate: "consultation" },
  { dataKey: "ordonnances", model: "Ordonnance", delegate: "ordonnance" },
  { dataKey: "ordonnanceItems", model: "OrdonnanceItem", delegate: "ordonnanceItem" },
  { dataKey: "bilanRecips", model: "BilanRecip", delegate: "bilanRecip" },
  { dataKey: "bilanItems", model: "BilanItem", delegate: "bilanItem" },
  { dataKey: "justifications", model: "Justification", delegate: "justification" },
  { dataKey: "vaccinations", model: "Vaccination", delegate: "vaccination" },
  { dataKey: "paiements", model: "Paiement", delegate: "paiement" },
  { dataKey: "versements", model: "Versement", delegate: "versement" },
  { dataKey: "depenses", model: "Depense", delegate: "depense" },
  { dataKey: "radios", model: "Radio", delegate: "radio" },
  { dataKey: "bilanFiles", model: "BilanFile", delegate: "bilanFile" },
  { dataKey: "courbeInfos", model: "CourbeInfo", delegate: "courbeInfo" },
];

const VALID_BLOOD_GROUPS = new Set([
  "A_POS",
  "A_NEG",
  "B_POS",
  "B_NEG",
  "AB_POS",
  "AB_NEG",
  "O_POS",
  "O_NEG",
]);

const MIME_TO_EXT = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
  "image/gif": ".gif",
  "image/bmp": ".bmp",
  "application/pdf": ".pdf",
};

class RestoreValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "RestoreValidationError";
  }
}

// ============================================================================
// Parsing & Normalization Helpers
// ============================================================================

function parseOptionalInt(value, fieldName, context) {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) {
    throw new RestoreValidationError(
      `Valeur entière invalide pour ${fieldName} (${context}): ${value}`,
    );
  }
  return parsed;
}

function parseRequiredInt(value, fieldName, context) {
  const parsed = parseOptionalInt(value, fieldName, context);
  if (parsed === null) {
    throw new RestoreValidationError(`Champ entier requis manquant: ${fieldName} (${context})`);
  }
  return parsed;
}

function parseOptionalFloat(value, fieldName, context) {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new RestoreValidationError(
      `Valeur numérique invalide pour ${fieldName} (${context}): ${value}`,
    );
  }
  return parsed;
}

function parseRequiredFloat(value, fieldName, context) {
  const parsed = parseOptionalFloat(value, fieldName, context);
  if (parsed === null) {
    throw new RestoreValidationError(`Champ numérique requis manquant: ${fieldName} (${context})`);
  }
  return parsed;
}

function parseOptionalDate(value, fieldName, context) {
  if (value === undefined || value === null || value === "") return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    throw new RestoreValidationError(`Date invalide pour ${fieldName} (${context}): ${value}`);
  }
  return d;
}

function parseRequiredDate(value, fieldName, context, fallbackNow = false) {
  if ((value === undefined || value === null || value === "") && fallbackNow) {
    return new Date();
  }
  const d = parseOptionalDate(value, fieldName, context);
  if (d === null) {
    throw new RestoreValidationError(`Date requise manquante: ${fieldName} (${context})`);
  }
  return d;
}

function parseOptionalString(value) {
  if (value === undefined || value === null) return null;
  return String(value);
}

function parseRequiredString(value, fieldName, context) {
  if (value === undefined || value === null || String(value).trim() === "") {
    throw new RestoreValidationError(`Champ texte requis manquant: ${fieldName} (${context})`);
  }
  return String(value);
}

// ============================================================================
// Database Provider Detection & Auto-Increment Sequence Sync
// ============================================================================

async function detectDatabaseProvider(dbClient) {
  try {
    const versionRes = await dbClient.$queryRawUnsafe("SELECT version();");
    if (
      Array.isArray(versionRes) &&
      String(versionRes[0]?.version || "").toLowerCase().includes("postgresql")
    ) {
      return "postgresql";
    }
  } catch {
    // Not PostgreSQL (likely SQLite)
  }

  try {
    const sqliteRes = await dbClient.$queryRawUnsafe("SELECT sqlite_version();");
    if (Array.isArray(sqliteRes) && sqliteRes.length > 0) {
      return "sqlite";
    }
  } catch {
    // Unknown provider
  }

  const dbUrl = (process.env.DATABASE_URL || "").toLowerCase();
  if (dbUrl.startsWith("postgres")) return "postgresql";
  if (dbUrl.startsWith("file:") || dbUrl.includes("sqlite")) return "sqlite";
  return "unknown";
}

/**
 * Synchronizes auto-increment sequences with MAX(id) for PostgreSQL and SQLite.
 * Ensures subsequent normal create operations never collide on primary key IDs.
 */
async function syncAutoIncrementSequences(dbClient, provider) {
  if (provider === "postgresql") {
    for (const table of ALL_MODELS) {
      const seqResult = await dbClient.$queryRawUnsafe(
        `SELECT pg_get_serial_sequence('"${table}"', 'id') AS seq;`,
      );
      const seqName = seqResult[0]?.seq;
      if (!seqName) continue;

      const maxResult = await dbClient.$queryRawUnsafe(
        `SELECT COALESCE(MAX("id"), 0) AS max_id FROM "${table}";`,
      );
      const maxId = Number(maxResult[0]?.max_id || 0);
      if (!Number.isInteger(maxId) || maxId < 0) {
        throw new Error(`Invalid MAX(id) computed for table ${table}: ${maxId}`);
      }

      if (maxId > 0) {
        await dbClient.$queryRawUnsafe(
          `SELECT setval($1::regclass, $2::bigint, true);`,
          seqName,
          maxId,
        );
      } else {
        await dbClient.$queryRawUnsafe(
          `SELECT setval($1::regclass, 1::bigint, false);`,
          seqName,
        );
      }
    }
    console.log("[Restore] PostgreSQL sequences synchronized for all 24 models.");
  } else if (provider === "sqlite") {
    const sqliteSeq = await dbClient.$queryRawUnsafe(
      `SELECT name FROM sqlite_master WHERE type='table' AND name='sqlite_sequence';`,
    );
    if (Array.isArray(sqliteSeq) && sqliteSeq.length > 0) {
      for (const table of ALL_MODELS) {
        const maxResult = await dbClient.$queryRawUnsafe(
          `SELECT COALESCE(MAX("id"), 0) AS max_id FROM "${table}";`,
        );
        const maxId = Number(maxResult[0]?.max_id || 0);
        if (maxId > 0) {
          await dbClient.$executeRawUnsafe(
            `INSERT OR REPLACE INTO sqlite_sequence (name, seq) VALUES (?, ?);`,
            table,
            maxId,
          );
        } else {
          await dbClient.$executeRawUnsafe(
            `DELETE FROM sqlite_sequence WHERE name = ?;`,
            table,
          );
        }
      }
      console.log("[Restore] SQLite sequences synchronized for all 24 models.");
    }
  }
}

// ============================================================================
// Pre-Restore Automatic Backup (DB + Physical Uploads)
// ============================================================================

async function fetchAllCurrentDatabaseData() {
  const results = await Promise.all([
    prisma.cabinet.findMany(),
    prisma.medicament.findMany(),
    prisma.bilan.findMany(),
    prisma.vaccine.findMany(),
    prisma.justificationType.findMany(),
    prisma.bilanType.findMany(),
    prisma.bilanTypeItem.findMany(),
    prisma.recetteType.findMany(),
    prisma.recetteTypeItem.findMany(),
    prisma.rendezVous.findMany(),
    prisma.patient.findMany(),
    prisma.consultation.findMany(),
    prisma.ordonnance.findMany(),
    prisma.ordonnanceItem.findMany(),
    prisma.bilanRecip.findMany(),
    prisma.bilanItem.findMany(),
    prisma.justification.findMany(),
    prisma.vaccination.findMany(),
    prisma.paiement.findMany(),
    prisma.versement.findMany(),
    prisma.depense.findMany(),
    prisma.radio.findMany(),
    prisma.bilanFile.findMany(),
    prisma.courbeInfo.findMany(),
  ]);

  const data = {};
  const counts = {};
  MODEL_KEYS.forEach((entry, idx) => {
    const rows = results[idx] || [];
    data[entry.dataKey] = rows;
    counts[entry.dataKey] = rows.length;
  });

  return {
    app: "pediatre",
    version: "4.0.2",
    exportedAt: new Date().toISOString(),
    reason: "pre-restore-automatic-backup",
    counts,
    data,
  };
}

function copyDirectoryContentsRecursive(srcDir, destDir) {
  let copiedCount = 0;
  if (!fs.existsSync(srcDir)) return copiedCount;

  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copiedCount += copyDirectoryContentsRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      copiedCount++;
    }
  }
  return copiedCount;
}

/**
 * Creates a full encrypted DB backup and physical uploads snapshot in backups/
 * before any deletion or write takes place.
 */
async function createPreRestoreBackup() {
  const backupDir = path.join(getAppRootDir(), "backups");
  fs.mkdirSync(backupDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dbBackupFilename = `pre_restore_pediatre_${timestamp}.cbak`;
  const dbBackupPath = path.join(backupDir, dbBackupFilename);

  const payload = await fetchAllCurrentDatabaseData();
  const encryptedEnvelope = encryptBackup(payload, null, "pediatre");
  fs.writeFileSync(dbBackupPath, JSON.stringify(encryptedEnvelope, null, 2), "utf-8");

  let uploadsBackupDir = null;
  let uploadsBackedUpCount = 0;
  const uploadsDir = getUploadsDir();
  if (fs.existsSync(uploadsDir)) {
    const existingEntries = fs.readdirSync(uploadsDir);
    if (existingEntries.length > 0) {
      uploadsBackupDir = path.join(backupDir, `pre_restore_uploads_${timestamp}`);
      uploadsBackedUpCount = copyDirectoryContentsRecursive(uploadsDir, uploadsBackupDir);
    }
  }

  console.log(
    `[Restore] Pre-restore backup created: ${dbBackupPath} (${uploadsBackedUpCount} upload file(s) snapshotted)`,
  );

  return {
    dbBackupPath,
    dbBackupFilename,
    uploadsBackupDir,
    uploadsBackedUpCount,
    previousCounts: payload.counts,
  };
}

// ============================================================================
// Physical Attachment Handling & Rollback Journal
// ============================================================================

function decodeBase64Payload(rawValue) {
  if (!rawValue || typeof rawValue !== "string") {
    throw new RestoreValidationError("Contenu binaire de pièce jointe invalide.");
  }
  const trimmed = rawValue.trim();
  const dataUrlMatch = trimmed.match(/^data:([^;]+);base64,(.+)$/i);
  if (dataUrlMatch) {
    return {
      mimeType: dataUrlMatch[1].toLowerCase(),
      buffer: Buffer.from(dataUrlMatch[2], "base64"),
    };
  }
  return {
    mimeType: null,
    buffer: Buffer.from(trimmed, "base64"),
  };
}

function resolveTargetUploadPath(uploadsDir, rawRef) {
  const cleanedRaw = String(rawRef || "").trim().split(/[?#]/)[0];
  const uploadsMarkerMatch = cleanedRaw.match(/(?:^|[/\\])(?:public[/\\])?uploads[/\\](.+)$/i);
  const candidateRef = uploadsMarkerMatch
    ? uploadsMarkerMatch[1]
    : path.win32.isAbsolute(cleanedRaw) || path.posix.isAbsolute(cleanedRaw)
      ? path.basename(cleanedRaw)
      : cleanedRaw;

  const resolved = resolveUploadedFilePath(candidateRef);
  const relName = resolved.filename || sanitizeFilename(candidateRef);
  const safeRelative = relName
    .split(/[/\\]+/)
    .filter(Boolean)
    .map((seg) => sanitizeFilename(seg))
    .join(path.sep);

  if (!safeRelative) {
    throw new RestoreValidationError(`Chemin de pièce jointe invalide: ${rawRef}`);
  }

  const targetAbs = path.resolve(uploadsDir, safeRelative);
  const uploadsAbs = path.resolve(uploadsDir);
  if (targetAbs !== uploadsAbs && !targetAbs.startsWith(uploadsAbs + path.sep)) {
    throw new RestoreValidationError(`Chemin de pièce jointe non autorisé: ${rawRef}`);
  }

  return {
    absolutePath: targetAbs,
    relativeUrl: `/uploads/${safeRelative.split(path.sep).join("/")}`,
  };
}

function normalizeAttachmentReference(ref, uploadsDir) {
  if (ref === undefined || ref === null) return null;
  const trimmed = String(ref).trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }

  return resolveTargetUploadPath(uploadsDir, trimmed).relativeUrl;
}

class FileRollbackJournal {
  constructor() {
    this.createdPaths = [];
    this.overwrittenOriginals = new Map();
    this.writtenFiles = [];
  }

  writeFileSafely(targetAbsPath, buffer) {
    const dir = path.dirname(targetAbsPath);
    fs.mkdirSync(dir, { recursive: true, mode: 0o777 });

    if (fs.existsSync(targetAbsPath)) {
      if (!this.overwrittenOriginals.has(targetAbsPath)) {
        this.overwrittenOriginals.set(targetAbsPath, fs.readFileSync(targetAbsPath));
      }
    } else if (!this.createdPaths.includes(targetAbsPath)) {
      this.createdPaths.push(targetAbsPath);
    }

    fs.writeFileSync(targetAbsPath, buffer, { mode: 0o666 });
    try {
      fs.chmodSync(targetAbsPath, 0o666);
    } catch {
      // Ignore chmod error on Windows
    }

    // Immediate integrity verification on disk
    if (!fs.existsSync(targetAbsPath)) {
      throw new Error(`Échec de l'écriture du fichier sur disque: ${targetAbsPath}`);
    }
    const stat = fs.statSync(targetAbsPath);
    if (stat.size !== buffer.length) {
      throw new Error(
        `Taille du fichier restauré incorrecte (${stat.size} != ${buffer.length}): ${targetAbsPath}`,
      );
    }

    this.writtenFiles.push({ path: targetAbsPath, size: buffer.length });
  }

  rollback() {
    for (const [origPath, origBuf] of this.overwrittenOriginals.entries()) {
      try {
        fs.writeFileSync(origPath, origBuf, { mode: 0o666 });
      } catch (err) {
        console.error("[Restore] Failed to rollback overwritten file:", origPath, err.message);
      }
    }
    for (const createdPath of this.createdPaths) {
      try {
        if (fs.existsSync(createdPath)) {
          fs.unlinkSync(createdPath);
        }
      } catch (err) {
        console.error("[Restore] Failed to remove newly created file during rollback:", createdPath, err.message);
      }
    }
  }
}

/**
 * Extracts and writes embedded physical attachments from:
 * - data.attachments / parsedData.attachments / data.files / parsedData.files (map or array)
 * - inline fileData/attachmentData/content/base64 fields on Radio, BilanFile, Cabinet
 * - data: URIs inside Radio.fichier / BilanFile.fichier
 * Returns normalized DB references for Radio, BilanFile, and Cabinet plus the rollback journal.
 */
function restorePhysicalAttachments(parsedData, data, normalizedRecords) {
  const uploadsDir = getUploadsDir();
  const journal = new FileRollbackJournal();

  const attachmentSources = [
    parsedData?.attachments,
    parsedData?.files,
    data?.attachments,
    data?.files,
  ].filter(Boolean);

  for (const source of attachmentSources) {
    if (Array.isArray(source)) {
      for (const item of source) {
        if (!item || typeof item !== "object") {
          throw new RestoreValidationError("Entrée de pièce jointe invalide dans la sauvegarde.");
        }
        const name = item.filename || item.path || item.name || item.key;
        const rawBytes = item.content ?? item.base64 ?? item.data;
        if (!name || !rawBytes) {
          throw new RestoreValidationError(
            "Pièce jointe incomplète (nom ou contenu binaire manquant).",
          );
        }
        const { buffer } = decodeBase64Payload(rawBytes);
        const target = resolveTargetUploadPath(uploadsDir, name);
        journal.writeFileSafely(target.absolutePath, buffer);
      }
    } else if (typeof source === "object") {
      for (const [name, entry] of Object.entries(source)) {
        const rawBytes =
          typeof entry === "string"
            ? entry
            : entry?.content ?? entry?.base64 ?? entry?.data;
        if (!rawBytes) {
          throw new RestoreValidationError(`Contenu manquant pour la pièce jointe: ${name}`);
        }
        const { buffer } = decodeBase64Payload(rawBytes);
        const target = resolveTargetUploadPath(uploadsDir, name);
        journal.writeFileSafely(target.absolutePath, buffer);
      }
    }
  }

  // Handle inline file bytes or data URLs on Radio records
  const rawRadios = Array.isArray(data.radios) ? data.radios : [];
  normalizedRecords.radios.forEach((radio, idx) => {
    const raw = rawRadios[idx] || {};
    const inlineBytes = raw.fileData ?? raw.attachmentData ?? raw.content ?? raw.base64;

    if (inlineBytes) {
      const { mimeType, buffer } = decodeBase64Payload(inlineBytes);
      const ext = MIME_TO_EXT[mimeType] || ".bin";
      const targetRef = radio.fichier || `radio_${radio.id ?? idx + 1}${ext}`;
      const target = resolveTargetUploadPath(uploadsDir, targetRef);
      journal.writeFileSafely(target.absolutePath, buffer);
      radio.fichier = target.relativeUrl;
    } else if (radio.fichier && radio.fichier.startsWith("data:")) {
      const { mimeType, buffer } = decodeBase64Payload(radio.fichier);
      const ext = MIME_TO_EXT[mimeType] || ".bin";
      const target = resolveTargetUploadPath(uploadsDir, `radio_${radio.id ?? idx + 1}${ext}`);
      journal.writeFileSafely(target.absolutePath, buffer);
      radio.fichier = target.relativeUrl;
    } else if (radio.fichier) {
      radio.fichier = normalizeAttachmentReference(radio.fichier, uploadsDir);
    }
  });

  // Handle inline file bytes or data URLs on BilanFile records
  const rawBilanFiles = Array.isArray(data.bilanFiles) ? data.bilanFiles : [];
  normalizedRecords.bilanFiles.forEach((bf, idx) => {
    const raw = rawBilanFiles[idx] || {};
    const inlineBytes = raw.fileData ?? raw.attachmentData ?? raw.content ?? raw.base64;

    if (inlineBytes) {
      const { mimeType, buffer } = decodeBase64Payload(inlineBytes);
      const ext = MIME_TO_EXT[mimeType] || ".bin";
      const targetRef = bf.fichier || `bilanfile_${bf.id ?? idx + 1}${ext}`;
      const target = resolveTargetUploadPath(uploadsDir, targetRef);
      journal.writeFileSafely(target.absolutePath, buffer);
      bf.fichier = target.relativeUrl;
    } else if (bf.fichier && bf.fichier.startsWith("data:")) {
      const { mimeType, buffer } = decodeBase64Payload(bf.fichier);
      const ext = MIME_TO_EXT[mimeType] || ".bin";
      const target = resolveTargetUploadPath(
        uploadsDir,
        `bilanfile_${bf.id ?? idx + 1}${ext}`,
      );
      journal.writeFileSafely(target.absolutePath, buffer);
      bf.fichier = target.relativeUrl;
    } else if (bf.fichier) {
      bf.fichier = normalizeAttachmentReference(bf.fichier, uploadsDir);
    }
  });

  // Handle inline logo bytes & normalize Cabinet.logo references
  const rawCabinets = Array.isArray(data.cabinets) ? data.cabinets : [];
  normalizedRecords.cabinets.forEach((cab, idx) => {
    const raw = rawCabinets[idx] || {};
    const inlineLogo = raw.logoData ?? raw.fileData ?? raw.attachmentData;
    if (inlineLogo) {
      const { mimeType, buffer } = decodeBase64Payload(inlineLogo);
      const ext = MIME_TO_EXT[mimeType] || ".png";
      const targetRef = cab.logo && !cab.logo.startsWith("data:") ? cab.logo : `cabinet_logo_${cab.id ?? idx + 1}${ext}`;
      const target = resolveTargetUploadPath(uploadsDir, targetRef);
      journal.writeFileSafely(target.absolutePath, buffer);
      cab.logo = target.relativeUrl;
    } else if (cab.logo) {
      cab.logo = normalizeAttachmentReference(cab.logo, uploadsDir);
    }
  });

  return journal;
}

// ============================================================================
// Strict Pre-Validation & Record Normalization (Fail Fast, Never Silently Skip)
// ============================================================================

function collectAndCheckUniqueIds(rows, label) {
  const idSet = new Set();
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row.id !== undefined && row.id !== null) {
      if (!Number.isInteger(row.id) || row.id <= 0) {
        throw new RestoreValidationError(
          `ID invalide dans ${label} à l'index ${i}: ${row.id}`,
        );
      }
      if (idSet.has(row.id)) {
        throw new RestoreValidationError(`ID dupliqué dans ${label}: ${row.id}`);
      }
      idSet.add(row.id);
    }
  }
  return idSet;
}

function checkUniqueStrings(rows, field, label, ignoreNull = false) {
  const seen = new Set();
  for (const row of rows) {
    const val = row[field];
    if (val === null || val === undefined) {
      if (ignoreNull) continue;
      throw new RestoreValidationError(`Champ unique ${label}.${field} manquant.`);
    }
    if (seen.has(val)) {
      throw new RestoreValidationError(
        `Valeur unique dupliquée dans ${label}.${field}: "${val}"`,
      );
    }
    seen.add(val);
  }
}

function validateForeignKey(idVal, validParentIds, childLabel, fieldName, parentLabel) {
  if (idVal === null || idVal === undefined) return;
  if (!validParentIds.has(idVal)) {
    throw new RestoreValidationError(
      `Dépendance manquante: ${childLabel}.${fieldName}=${idVal} introuvable dans ${parentLabel}.`,
    );
  }
}

function validateAndPrepareRecords(data) {
  const hasAnyModelArray = MODEL_KEYS.some(({ dataKey }) => Array.isArray(data[dataKey]));
  if (!hasAnyModelArray) {
    throw new RestoreValidationError(
      "Structure de sauvegarde invalide : aucune table reconnue trouvée dans le fichier.",
    );
  }

  for (const { dataKey } of MODEL_KEYS) {
    if (data[dataKey] !== undefined && data[dataKey] !== null && !Array.isArray(data[dataKey])) {
      throw new RestoreValidationError(
        `Format invalide pour "${dataKey}": un tableau était attendu.`,
      );
    }
  }

  const normalized = {
    cabinets: (data.cabinets || []).map((c, idx) => {
      if (!c || typeof c !== "object") {
        throw new RestoreValidationError(`Enregistrement Cabinet[${idx}] invalide.`);
      }
      const id = parseOptionalInt(c.id, "id", `Cabinet[${idx}]`);
      const defaultPrice =
        c.defaultConsultationPrice !== undefined && c.defaultConsultationPrice !== null
          ? parseOptionalFloat(c.defaultConsultationPrice, "defaultConsultationPrice", `Cabinet[${idx}]`)
          : 2000;
      const createdAt = parseOptionalDate(c.createdAt, "createdAt", `Cabinet[${idx}]`);
      const updatedAt = parseOptionalDate(c.updatedAt, "updatedAt", `Cabinet[${idx}]`);

      return {
        ...(id !== null ? { id } : {}),
        title: c.title ?? "Professeur",
        doctorName: c.doctorName ?? "Professeur",
        doctorNameAr: c.doctorNameAr ?? "بروفيسور",
        specialty: c.specialty ?? "Médecin Spécialiste en Pédiatrie et Néonatologie",
        specialtyAr: c.specialtyAr ?? "طبيبة مختصة في طب الأطفال و حديثي الولادة",
        cabinetName: c.cabinetName ?? "Cabinet Pédiatrique",
        cabinetNameAr: c.cabinetNameAr ?? "عيادة طب الأطفال",
        address: c.address ?? "Rue Frères KAFI logts 38, 1er étage",
        addressAr: c.addressAr ?? "شارع الإخوة كافي عقار 38 الطابق الأول",
        city: c.city ?? "El-Harrouch SKIKDA",
        cityAr: c.cityAr ?? "(بزاز لعلاوي) الحروش - سكيكدة",
        phones: c.phones ?? "0652 76 89 72 / 0562 24 40 87",
        logo: c.logo ?? "/uploads/image.PNG",
        numOrdre: c.numOrdre ?? "8130/23",
        defaultConsultationPrice: defaultPrice,
        ...(createdAt ? { createdAt } : {}),
        ...(updatedAt ? { updatedAt } : {}),
      };
    }),

    medicaments: (data.medicaments || []).map((m, idx) => {
      if (!m || typeof m !== "object") {
        throw new RestoreValidationError(`Enregistrement Medicament[${idx}] invalide.`);
      }
      const id = parseOptionalInt(m.id, "id", `Medicament[${idx}]`);
      const nom = parseRequiredString(m.nom, "nom", `Medicament[${idx}]`);
      const createdAt = parseOptionalDate(m.createdAt, "createdAt", `Medicament[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        nom,
        ...(createdAt ? { createdAt } : {}),
      };
    }),

    bilans: (data.bilans || []).map((b, idx) => {
      if (!b || typeof b !== "object") {
        throw new RestoreValidationError(`Enregistrement Bilan[${idx}] invalide.`);
      }
      const id = parseOptionalInt(b.id, "id", `Bilan[${idx}]`);
      const nom = parseRequiredString(b.nom, "nom", `Bilan[${idx}]`);
      const createdAt = parseOptionalDate(b.createdAt, "createdAt", `Bilan[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        nom,
        ...(createdAt ? { createdAt } : {}),
      };
    }),

    vaccines: (data.vaccines || []).map((v, idx) => {
      if (!v || typeof v !== "object") {
        throw new RestoreValidationError(`Enregistrement Vaccine[${idx}] invalide.`);
      }
      const id = parseOptionalInt(v.id, "id", `Vaccine[${idx}]`);
      const name = parseRequiredString(v.name ?? v.nom, "name", `Vaccine[${idx}]`);
      const createdAt = parseOptionalDate(v.createdAt, "createdAt", `Vaccine[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        name,
        ...(createdAt ? { createdAt } : {}),
      };
    }),

    justificationTypes: (data.justificationTypes || []).map((jt, idx) => {
      if (!jt || typeof jt !== "object") {
        throw new RestoreValidationError(`Enregistrement JustificationType[${idx}] invalide.`);
      }
      const id = parseOptionalInt(jt.id, "id", `JustificationType[${idx}]`);
      const nom = parseRequiredString(jt.nom, "nom", `JustificationType[${idx}]`);
      const createdAt = parseOptionalDate(jt.createdAt, "createdAt", `JustificationType[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        nom,
        texte: jt.texte !== undefined && jt.texte !== null ? String(jt.texte) : "",
        ...(createdAt ? { createdAt } : {}),
      };
    }),

    bilanTypes: (data.bilanTypes || []).map((bt, idx) => {
      if (!bt || typeof bt !== "object") {
        throw new RestoreValidationError(`Enregistrement BilanType[${idx}] invalide.`);
      }
      const id = parseOptionalInt(bt.id, "id", `BilanType[${idx}]`);
      const nom = parseRequiredString(bt.nom, "nom", `BilanType[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        nom,
      };
    }),

    bilanTypeItems: (data.bilanTypeItems || []).map((bti, idx) => {
      if (!bti || typeof bti !== "object") {
        throw new RestoreValidationError(`Enregistrement BilanTypeItem[${idx}] invalide.`);
      }
      const id = parseOptionalInt(bti.id, "id", `BilanTypeItem[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        bilanTypeId: parseRequiredInt(bti.bilanTypeId, "bilanTypeId", `BilanTypeItem[${idx}]`),
        bilanId: parseRequiredInt(bti.bilanId, "bilanId", `BilanTypeItem[${idx}]`),
        remarque: parseOptionalString(bti.remarque),
      };
    }),

    recetteTypes: (data.recetteTypes || []).map((rt, idx) => {
      if (!rt || typeof rt !== "object") {
        throw new RestoreValidationError(`Enregistrement RecetteType[${idx}] invalide.`);
      }
      const id = parseOptionalInt(rt.id, "id", `RecetteType[${idx}]`);
      const nom = parseRequiredString(rt.nom, "nom", `RecetteType[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        nom,
      };
    }),

    recetteTypeItems: (data.recetteTypeItems || []).map((rti, idx) => {
      if (!rti || typeof rti !== "object") {
        throw new RestoreValidationError(`Enregistrement RecetteTypeItem[${idx}] invalide.`);
      }
      const id = parseOptionalInt(rti.id, "id", `RecetteTypeItem[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        recetteId: parseRequiredInt(rti.recetteId, "recetteId", `RecetteTypeItem[${idx}]`),
        medicamentId: parseRequiredInt(rti.medicamentId, "medicamentId", `RecetteTypeItem[${idx}]`),
        dosage: parseOptionalString(rti.dosage),
        frequence: parseOptionalString(rti.frequence),
        duree: parseOptionalString(rti.duree),
        quantite: parseOptionalInt(rti.quantite, "quantite", `RecetteTypeItem[${idx}]`),
      };
    }),

    rendezVous: (data.rendezVous || []).map((rdv, idx) => {
      if (!rdv || typeof rdv !== "object") {
        throw new RestoreValidationError(`Enregistrement RendezVous[${idx}] invalide.`);
      }
      const id = parseOptionalInt(rdv.id, "id", `RendezVous[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        date: parseRequiredDate(rdv.date, "date", `RendezVous[${idx}]`),
        description: parseOptionalString(rdv.description),
      };
    }),

    patients: (data.patients || []).map((p, idx) => {
      if (!p || typeof p !== "object") {
        throw new RestoreValidationError(`Enregistrement Patient[${idx}] invalide.`);
      }
      const id = parseOptionalInt(p.id, "id", `Patient[${idx}]`);
      const nom = parseRequiredString(p.nom, "nom", `Patient[${idx}]`);
      const groupeSanguin = p.groupeSanguin ?? null;
      if (groupeSanguin !== null && !VALID_BLOOD_GROUPS.has(groupeSanguin)) {
        throw new RestoreValidationError(
          `Groupe sanguin invalide pour Patient[${idx}]: ${groupeSanguin}`,
        );
      }
      return {
        ...(id !== null ? { id } : {}),
        nom,
        age: parseOptionalInt(p.age, "age", `Patient[${idx}]`),
        dateDeNaissance: parseRequiredDate(
          p.dateDeNaissance,
          "dateDeNaissance",
          `Patient[${idx}]`,
        ),
        sexe: parseRequiredString(p.sexe ?? "M", "sexe", `Patient[${idx}]`),
        telephone: parseOptionalString(p.telephone),
        adresse: parseOptionalString(p.adresse),
        antecedents: parseOptionalString(p.antecedents),
        poidsDeNaissance: parseOptionalFloat(
          p.poidsDeNaissance,
          "poidsDeNaissance",
          `Patient[${idx}]`,
        ),
        groupeSanguin,
        createdAt: parseRequiredDate(p.createdAt, "createdAt", `Patient[${idx}]`, true),
      };
    }),

    consultations: (data.consultations || []).map((c, idx) => {
      if (!c || typeof c !== "object") {
        throw new RestoreValidationError(`Enregistrement Consultation[${idx}] invalide.`);
      }
      const id = parseOptionalInt(c.id, "id", `Consultation[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        patientId: parseRequiredInt(c.patientId, "patientId", `Consultation[${idx}]`),
        note: parseOptionalString(c.note),
        taille: parseOptionalFloat(c.taille, "taille", `Consultation[${idx}]`),
        poids: parseOptionalFloat(c.poids, "poids", `Consultation[${idx}]`),
        tensionSystolique: parseOptionalInt(
          c.tensionSystolique,
          "tensionSystolique",
          `Consultation[${idx}]`,
        ),
        tensionDiastolique: parseOptionalInt(
          c.tensionDiastolique,
          "tensionDiastolique",
          `Consultation[${idx}]`,
        ),
        temperature: parseOptionalFloat(c.temperature, "temperature", `Consultation[${idx}]`),
        frequenceCardiaque: parseOptionalInt(
          c.frequenceCardiaque,
          "frequenceCardiaque",
          `Consultation[${idx}]`,
        ),
        frequenceRespiratoire: parseOptionalInt(
          c.frequenceRespiratoire,
          "frequenceRespiratoire",
          `Consultation[${idx}]`,
        ),
        saturationOxygene: parseOptionalInt(
          c.saturationOxygene,
          "saturationOxygene",
          `Consultation[${idx}]`,
        ),
        glycemie: parseOptionalFloat(c.glycemie, "glycemie", `Consultation[${idx}]`),
        motifDeConsultation: parseOptionalString(c.motifDeConsultation),
        justification: parseOptionalString(c.justification),
        perimetreCranien: parseOptionalFloat(
          c.perimetreCranien,
          "perimetreCranien",
          `Consultation[${idx}]`,
        ),
        developpementPsychomoteur: parseOptionalString(c.developpementPsychomoteur),
        prix:
          c.prix !== undefined && c.prix !== null
            ? parseOptionalFloat(c.prix, "prix", `Consultation[${idx}]`)
            : 0,
        rendezVousId: parseOptionalInt(c.rendezVousId, "rendezVousId", `Consultation[${idx}]`),
        createdAt: parseRequiredDate(c.createdAt, "createdAt", `Consultation[${idx}]`, true),
      };
    }),

    ordonnances: (data.ordonnances || []).map((o, idx) => {
      if (!o || typeof o !== "object") {
        throw new RestoreValidationError(`Enregistrement Ordonnance[${idx}] invalide.`);
      }
      const id = parseOptionalInt(o.id, "id", `Ordonnance[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        patientId: parseRequiredInt(o.patientId, "patientId", `Ordonnance[${idx}]`),
        consultationId: parseRequiredInt(
          o.consultationId,
          "consultationId",
          `Ordonnance[${idx}]`,
        ),
        createdAt: parseRequiredDate(o.createdAt, "createdAt", `Ordonnance[${idx}]`, true),
      };
    }),

    ordonnanceItems: (data.ordonnanceItems || []).map((oi, idx) => {
      if (!oi || typeof oi !== "object") {
        throw new RestoreValidationError(`Enregistrement OrdonnanceItem[${idx}] invalide.`);
      }
      const id = parseOptionalInt(oi.id, "id", `OrdonnanceItem[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        ordonnanceId: parseRequiredInt(
          oi.ordonnanceId,
          "ordonnanceId",
          `OrdonnanceItem[${idx}]`,
        ),
        medicamentId: parseRequiredInt(
          oi.medicamentId,
          "medicamentId",
          `OrdonnanceItem[${idx}]`,
        ),
        dosage: parseOptionalString(oi.dosage),
        frequence: parseOptionalString(oi.frequence),
        duree: parseOptionalString(oi.duree),
        quantite: parseOptionalInt(oi.quantite, "quantite", `OrdonnanceItem[${idx}]`),
      };
    }),

    bilanRecips: (data.bilanRecips || []).map((br, idx) => {
      if (!br || typeof br !== "object") {
        throw new RestoreValidationError(`Enregistrement BilanRecip[${idx}] invalide.`);
      }
      const id = parseOptionalInt(br.id, "id", `BilanRecip[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        patientId: parseRequiredInt(br.patientId, "patientId", `BilanRecip[${idx}]`),
        consultationId: parseRequiredInt(
          br.consultationId,
          "consultationId",
          `BilanRecip[${idx}]`,
        ),
        createdAt: parseRequiredDate(br.createdAt, "createdAt", `BilanRecip[${idx}]`, true),
      };
    }),

    bilanItems: (data.bilanItems || []).map((bi, idx) => {
      if (!bi || typeof bi !== "object") {
        throw new RestoreValidationError(`Enregistrement BilanItem[${idx}] invalide.`);
      }
      const id = parseOptionalInt(bi.id, "id", `BilanItem[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        bilanRecipId: parseRequiredInt(bi.bilanRecipId, "bilanRecipId", `BilanItem[${idx}]`),
        bilanId: parseRequiredInt(bi.bilanId, "bilanId", `BilanItem[${idx}]`),
        resultat: parseOptionalString(bi.resultat),
        remarque: parseOptionalString(bi.remarque),
      };
    }),

    justifications: (data.justifications || []).map((j, idx) => {
      if (!j || typeof j !== "object") {
        throw new RestoreValidationError(`Enregistrement Justification[${idx}] invalide.`);
      }
      const id = parseOptionalInt(j.id, "id", `Justification[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        patientId: parseRequiredInt(j.patientId, "patientId", `Justification[${idx}]`),
        consultationId: parseOptionalInt(
          j.consultationId,
          "consultationId",
          `Justification[${idx}]`,
        ),
        titre: parseOptionalString(j.titre),
        texte: j.texte !== undefined && j.texte !== null ? String(j.texte) : "",
        dateDebut: parseOptionalDate(j.dateDebut, "dateDebut", `Justification[${idx}]`),
        dateFin: parseOptionalDate(j.dateFin, "dateFin", `Justification[${idx}]`),
        duree: parseOptionalString(j.duree),
        createdAt: parseRequiredDate(j.createdAt, "createdAt", `Justification[${idx}]`, true),
      };
    }),

    vaccinations: (data.vaccinations || []).map((v, idx) => {
      if (!v || typeof v !== "object") {
        throw new RestoreValidationError(`Enregistrement Vaccination[${idx}] invalide.`);
      }
      const id = parseOptionalInt(v.id, "id", `Vaccination[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        patientId: parseRequiredInt(v.patientId, "patientId", `Vaccination[${idx}]`),
        vaccineId: parseRequiredInt(v.vaccineId, "vaccineId", `Vaccination[${idx}]`),
        dateGiven: parseRequiredDate(v.dateGiven, "dateGiven", `Vaccination[${idx}]`, true),
        doseNumber: parseOptionalInt(v.doseNumber, "doseNumber", `Vaccination[${idx}]`),
        notes: parseOptionalString(v.notes),
        createdAt: parseRequiredDate(v.createdAt, "createdAt", `Vaccination[${idx}]`, true),
      };
    }),

    paiements: (data.paiements || []).map((p, idx) => {
      if (!p || typeof p !== "object") {
        throw new RestoreValidationError(`Enregistrement Paiement[${idx}] invalide.`);
      }
      const id = parseOptionalInt(p.id, "id", `Paiement[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        patientId: parseRequiredInt(p.patientId, "patientId", `Paiement[${idx}]`),
        montant: parseRequiredFloat(p.montant, "montant", `Paiement[${idx}]`),
        date: parseRequiredDate(p.date, "date", `Paiement[${idx}]`, true),
      };
    }),

    versements: (data.versements || []).map((v, idx) => {
      if (!v || typeof v !== "object") {
        throw new RestoreValidationError(`Enregistrement Versement[${idx}] invalide.`);
      }
      const id = parseOptionalInt(v.id, "id", `Versement[${idx}]`);
      const updatedAt = parseOptionalDate(v.updatedAt, "updatedAt", `Versement[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        montant: parseRequiredFloat(v.montant, "montant", `Versement[${idx}]`),
        date: parseRequiredDate(v.date, "date", `Versement[${idx}]`, true),
        note: parseOptionalString(v.note),
        patientId: parseRequiredInt(v.patientId, "patientId", `Versement[${idx}]`),
        consultationId: parseRequiredInt(
          v.consultationId,
          "consultationId",
          `Versement[${idx}]`,
        ),
        createdAt: parseRequiredDate(v.createdAt, "createdAt", `Versement[${idx}]`, true),
        ...(updatedAt ? { updatedAt } : {}),
      };
    }),

    depenses: (data.depenses || []).map((d, idx) => {
      if (!d || typeof d !== "object") {
        throw new RestoreValidationError(`Enregistrement Depense[${idx}] invalide.`);
      }
      const id = parseOptionalInt(d.id, "id", `Depense[${idx}]`);
      const updatedAt = parseOptionalDate(d.updatedAt, "updatedAt", `Depense[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        montant: parseRequiredFloat(d.montant, "montant", `Depense[${idx}]`),
        description: parseRequiredString(d.description, "description", `Depense[${idx}]`),
        date: parseRequiredDate(d.date, "date", `Depense[${idx}]`, true),
        createdAt: parseRequiredDate(d.createdAt, "createdAt", `Depense[${idx}]`, true),
        ...(updatedAt ? { updatedAt } : {}),
      };
    }),

    radios: (data.radios || []).map((r, idx) => {
      if (!r || typeof r !== "object") {
        throw new RestoreValidationError(`Enregistrement Radio[${idx}] invalide.`);
      }
      const id = parseOptionalInt(r.id, "id", `Radio[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        consultationId: parseOptionalInt(r.consultationId, "consultationId", `Radio[${idx}]`),
        patientId: parseOptionalInt(r.patientId, "patientId", `Radio[${idx}]`),
        description: parseOptionalString(r.description),
        fichier: parseOptionalString(r.fichier),
        createdAt: parseRequiredDate(r.createdAt, "createdAt", `Radio[${idx}]`, true),
      };
    }),

    bilanFiles: (data.bilanFiles || []).map((bf, idx) => {
      if (!bf || typeof bf !== "object") {
        throw new RestoreValidationError(`Enregistrement BilanFile[${idx}] invalide.`);
      }
      const id = parseOptionalInt(bf.id, "id", `BilanFile[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        consultationId: parseOptionalInt(
          bf.consultationId,
          "consultationId",
          `BilanFile[${idx}]`,
        ),
        patientId: parseOptionalInt(bf.patientId, "patientId", `BilanFile[${idx}]`),
        type: parseOptionalString(bf.type),
        description: parseOptionalString(bf.description),
        fichier: parseOptionalString(bf.fichier),
        createdAt: parseRequiredDate(bf.createdAt, "createdAt", `BilanFile[${idx}]`, true),
      };
    }),

    courbeInfos: (data.courbeInfos || []).map((ci, idx) => {
      if (!ci || typeof ci !== "object") {
        throw new RestoreValidationError(`Enregistrement CourbeInfo[${idx}] invalide.`);
      }
      const id = parseOptionalInt(ci.id, "id", `CourbeInfo[${idx}]`);
      const updatedAt = parseOptionalDate(ci.updatedAt, "updatedAt", `CourbeInfo[${idx}]`);
      return {
        ...(id !== null ? { id } : {}),
        patientId: parseRequiredInt(ci.patientId, "patientId", `CourbeInfo[${idx}]`),
        consultationId: parseOptionalInt(
          ci.consultationId,
          "consultationId",
          `CourbeInfo[${idx}]`,
        ),
        age: parseOptionalString(ci.age),
        poids: parseOptionalFloat(ci.poids, "poids", `CourbeInfo[${idx}]`),
        taille: parseOptionalFloat(ci.taille, "taille", `CourbeInfo[${idx}]`),
        perimetreCranien: parseOptionalFloat(
          ci.perimetreCranien,
          "perimetreCranien",
          `CourbeInfo[${idx}]`,
        ),
        createdAt: parseRequiredDate(ci.createdAt, "createdAt", `CourbeInfo[${idx}]`, true),
        ...(updatedAt ? { updatedAt } : {}),
      };
    }),
  };

  // Validate primary key IDs across all models
  const ids = {
    cabinets: collectAndCheckUniqueIds(normalized.cabinets, "Cabinet"),
    medicaments: collectAndCheckUniqueIds(normalized.medicaments, "Medicament"),
    bilans: collectAndCheckUniqueIds(normalized.bilans, "Bilan"),
    vaccines: collectAndCheckUniqueIds(normalized.vaccines, "Vaccine"),
    justificationTypes: collectAndCheckUniqueIds(
      normalized.justificationTypes,
      "JustificationType",
    ),
    bilanTypes: collectAndCheckUniqueIds(normalized.bilanTypes, "BilanType"),
    bilanTypeItems: collectAndCheckUniqueIds(normalized.bilanTypeItems, "BilanTypeItem"),
    recetteTypes: collectAndCheckUniqueIds(normalized.recetteTypes, "RecetteType"),
    recetteTypeItems: collectAndCheckUniqueIds(
      normalized.recetteTypeItems,
      "RecetteTypeItem",
    ),
    rendezVous: collectAndCheckUniqueIds(normalized.rendezVous, "RendezVous"),
    patients: collectAndCheckUniqueIds(normalized.patients, "Patient"),
    consultations: collectAndCheckUniqueIds(normalized.consultations, "Consultation"),
    ordonnances: collectAndCheckUniqueIds(normalized.ordonnances, "Ordonnance"),
    ordonnanceItems: collectAndCheckUniqueIds(normalized.ordonnanceItems, "OrdonnanceItem"),
    bilanRecips: collectAndCheckUniqueIds(normalized.bilanRecips, "BilanRecip"),
    bilanItems: collectAndCheckUniqueIds(normalized.bilanItems, "BilanItem"),
    justifications: collectAndCheckUniqueIds(normalized.justifications, "Justification"),
    vaccinations: collectAndCheckUniqueIds(normalized.vaccinations, "Vaccination"),
    paiements: collectAndCheckUniqueIds(normalized.paiements, "Paiement"),
    versements: collectAndCheckUniqueIds(normalized.versements, "Versement"),
    depenses: collectAndCheckUniqueIds(normalized.depenses, "Depense"),
    radios: collectAndCheckUniqueIds(normalized.radios, "Radio"),
    bilanFiles: collectAndCheckUniqueIds(normalized.bilanFiles, "BilanFile"),
    courbeInfos: collectAndCheckUniqueIds(normalized.courbeInfos, "CourbeInfo"),
  };

  // Validate unique constraints defined in schema.prisma
  checkUniqueStrings(normalized.patients, "nom", "Patient");
  checkUniqueStrings(normalized.medicaments, "nom", "Medicament");
  checkUniqueStrings(normalized.bilans, "nom", "Bilan");
  checkUniqueStrings(normalized.vaccines, "name", "Vaccine");
  checkUniqueStrings(normalized.justificationTypes, "nom", "JustificationType");
  checkUniqueStrings(normalized.ordonnances, "consultationId", "Ordonnance");
  checkUniqueStrings(normalized.bilanRecips, "consultationId", "BilanRecip");
  checkUniqueStrings(normalized.justifications, "consultationId", "Justification", true);
  checkUniqueStrings(normalized.courbeInfos, "consultationId", "CourbeInfo", true);

  // Validate all Foreign Key dependencies in payload before touching DB
  for (const bti of normalized.bilanTypeItems) {
    validateForeignKey(bti.bilanTypeId, ids.bilanTypes, "BilanTypeItem", "bilanTypeId", "BilanType");
    validateForeignKey(bti.bilanId, ids.bilans, "BilanTypeItem", "bilanId", "Bilan");
  }
  for (const rti of normalized.recetteTypeItems) {
    validateForeignKey(rti.recetteId, ids.recetteTypes, "RecetteTypeItem", "recetteId", "RecetteType");
    validateForeignKey(rti.medicamentId, ids.medicaments, "RecetteTypeItem", "medicamentId", "Medicament");
  }
  for (const c of normalized.consultations) {
    validateForeignKey(c.patientId, ids.patients, "Consultation", "patientId", "Patient");
    validateForeignKey(c.rendezVousId, ids.rendezVous, "Consultation", "rendezVousId", "RendezVous");
  }
  for (const o of normalized.ordonnances) {
    validateForeignKey(o.patientId, ids.patients, "Ordonnance", "patientId", "Patient");
    validateForeignKey(o.consultationId, ids.consultations, "Ordonnance", "consultationId", "Consultation");
  }
  for (const oi of normalized.ordonnanceItems) {
    validateForeignKey(oi.ordonnanceId, ids.ordonnances, "OrdonnanceItem", "ordonnanceId", "Ordonnance");
    validateForeignKey(oi.medicamentId, ids.medicaments, "OrdonnanceItem", "medicamentId", "Medicament");
  }
  for (const br of normalized.bilanRecips) {
    validateForeignKey(br.patientId, ids.patients, "BilanRecip", "patientId", "Patient");
    validateForeignKey(br.consultationId, ids.consultations, "BilanRecip", "consultationId", "Consultation");
  }
  for (const bi of normalized.bilanItems) {
    validateForeignKey(bi.bilanRecipId, ids.bilanRecips, "BilanItem", "bilanRecipId", "BilanRecip");
    validateForeignKey(bi.bilanId, ids.bilans, "BilanItem", "bilanId", "Bilan");
  }
  for (const j of normalized.justifications) {
    validateForeignKey(j.patientId, ids.patients, "Justification", "patientId", "Patient");
    validateForeignKey(j.consultationId, ids.consultations, "Justification", "consultationId", "Consultation");
  }
  for (const v of normalized.vaccinations) {
    validateForeignKey(v.patientId, ids.patients, "Vaccination", "patientId", "Patient");
    validateForeignKey(v.vaccineId, ids.vaccines, "Vaccination", "vaccineId", "Vaccine");
  }
  for (const p of normalized.paiements) {
    validateForeignKey(p.patientId, ids.patients, "Paiement", "patientId", "Patient");
  }
  for (const v of normalized.versements) {
    validateForeignKey(v.patientId, ids.patients, "Versement", "patientId", "Patient");
    validateForeignKey(v.consultationId, ids.consultations, "Versement", "consultationId", "Consultation");
  }
  for (const r of normalized.radios) {
    validateForeignKey(r.patientId, ids.patients, "Radio", "patientId", "Patient");
    validateForeignKey(r.consultationId, ids.consultations, "Radio", "consultationId", "Consultation");
  }
  for (const bf of normalized.bilanFiles) {
    validateForeignKey(bf.patientId, ids.patients, "BilanFile", "patientId", "Patient");
    validateForeignKey(bf.consultationId, ids.consultations, "BilanFile", "consultationId", "Consultation");
  }
  for (const ci of normalized.courbeInfos) {
    validateForeignKey(ci.patientId, ids.patients, "CourbeInfo", "patientId", "Patient");
    validateForeignKey(ci.consultationId, ids.consultations, "CourbeInfo", "consultationId", "Consultation");
  }

  return normalized;
}

// ============================================================================
// Transactional Batch Create & Verification Helpers
// ============================================================================

async function createBatchRecords(delegate, rows, batchSize = 500) {
  if (!rows || rows.length === 0) return 0;

  if (typeof delegate.createMany === "function") {
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      await delegate.createMany({ data: batch });
    }
    return rows.length;
  }

  for (const row of rows) {
    await delegate.create({ data: row });
  }
  return rows.length;
}

/**
 * Verifies exact row counts and referential integrity across all 24 models inside the transaction
 * before allowing commit.
 */
async function verifyRestoredDatabaseState(tx, expectedCounts) {
  const actualCounts = {};
  const countChecks = await Promise.all(
    MODEL_KEYS.map(async ({ dataKey, delegate }) => {
      const count = await tx[delegate].count();
      actualCounts[dataKey] = count;
      return { dataKey, expected: expectedCounts[dataKey], actual: count };
    }),
  );

  const countMismatches = countChecks.filter((c) => c.expected !== c.actual);
  if (countMismatches.length > 0) {
    const details = countMismatches
      .map((m) => `${m.dataKey} (attendu=${m.expected}, réel=${m.actual})`)
      .join(", ");
    throw new Error(`Vérification des comptages échouée: ${details}`);
  }

  // Verify foreign-key integrity on restored rows inside transaction
  const [
    patients,
    rendezVous,
    consultations,
    medicaments,
    bilans,
    vaccines,
    bilanTypes,
    recetteTypes,
    ordonnances,
    bilanRecips,
    bilanTypeItems,
    recetteTypeItems,
    ordonnanceItems,
    bilanItems,
    justifications,
    vaccinations,
    paiements,
    versements,
    radios,
    bilanFiles,
    courbeInfos,
  ] = await Promise.all([
    tx.patient.findMany({ select: { id: true } }),
    tx.rendezVous.findMany({ select: { id: true } }),
    tx.consultation.findMany({ select: { id: true, patientId: true, rendezVousId: true } }),
    tx.medicament.findMany({ select: { id: true } }),
    tx.bilan.findMany({ select: { id: true } }),
    tx.vaccine.findMany({ select: { id: true } }),
    tx.bilanType.findMany({ select: { id: true } }),
    tx.recetteType.findMany({ select: { id: true } }),
    tx.ordonnance.findMany({ select: { id: true, patientId: true, consultationId: true } }),
    tx.bilanRecip.findMany({ select: { id: true, patientId: true, consultationId: true } }),
    tx.bilanTypeItem.findMany({ select: { id: true, bilanTypeId: true, bilanId: true } }),
    tx.recetteTypeItem.findMany({ select: { id: true, recetteId: true, medicamentId: true } }),
    tx.ordonnanceItem.findMany({ select: { id: true, ordonnanceId: true, medicamentId: true } }),
    tx.bilanItem.findMany({ select: { id: true, bilanRecipId: true, bilanId: true } }),
    tx.justification.findMany({ select: { id: true, patientId: true, consultationId: true } }),
    tx.vaccination.findMany({ select: { id: true, patientId: true, vaccineId: true } }),
    tx.paiement.findMany({ select: { id: true, patientId: true } }),
    tx.versement.findMany({ select: { id: true, patientId: true, consultationId: true } }),
    tx.radio.findMany({ select: { id: true, patientId: true, consultationId: true, fichier: true } }),
    tx.bilanFile.findMany({ select: { id: true, patientId: true, consultationId: true, fichier: true } }),
    tx.courbeInfo.findMany({ select: { id: true, patientId: true, consultationId: true } }),
  ]);

  const patientIds = new Set(patients.map((x) => x.id));
  const rdvIds = new Set(rendezVous.map((x) => x.id));
  const consultIds = new Set(consultations.map((x) => x.id));
  const medIds = new Set(medicaments.map((x) => x.id));
  const bilanIds = new Set(bilans.map((x) => x.id));
  const vaccineIds = new Set(vaccines.map((x) => x.id));
  const bilanTypeIds = new Set(bilanTypes.map((x) => x.id));
  const recetteTypeIds = new Set(recetteTypes.map((x) => x.id));
  const ordonnanceIds = new Set(ordonnances.map((x) => x.id));
  const bilanRecipIds = new Set(bilanRecips.map((x) => x.id));

  for (const c of consultations) {
    if (!patientIds.has(c.patientId) || (c.rendezVousId !== null && !rdvIds.has(c.rendezVousId))) {
      throw new Error(`Intégrité référentielle invalide sur Consultation id=${c.id}`);
    }
  }
  for (const o of ordonnances) {
    if (!patientIds.has(o.patientId) || !consultIds.has(o.consultationId)) {
      throw new Error(`Intégrité référentielle invalide sur Ordonnance id=${o.id}`);
    }
  }
  for (const oi of ordonnanceItems) {
    if (!ordonnanceIds.has(oi.ordonnanceId) || !medIds.has(oi.medicamentId)) {
      throw new Error(`Intégrité référentielle invalide sur OrdonnanceItem id=${oi.id}`);
    }
  }
  for (const br of bilanRecips) {
    if (!patientIds.has(br.patientId) || !consultIds.has(br.consultationId)) {
      throw new Error(`Intégrité référentielle invalide sur BilanRecip id=${br.id}`);
    }
  }
  for (const bi of bilanItems) {
    if (!bilanRecipIds.has(bi.bilanRecipId) || !bilanIds.has(bi.bilanId)) {
      throw new Error(`Intégrité référentielle invalide sur BilanItem id=${bi.id}`);
    }
  }
  for (const bti of bilanTypeItems) {
    if (!bilanTypeIds.has(bti.bilanTypeId) || !bilanIds.has(bti.bilanId)) {
      throw new Error(`Intégrité référentielle invalide sur BilanTypeItem id=${bti.id}`);
    }
  }
  for (const rti of recetteTypeItems) {
    if (!recetteTypeIds.has(rti.recetteId) || !medIds.has(rti.medicamentId)) {
      throw new Error(`Intégrité référentielle invalide sur RecetteTypeItem id=${rti.id}`);
    }
  }
  for (const j of justifications) {
    if (!patientIds.has(j.patientId) || (j.consultationId !== null && !consultIds.has(j.consultationId))) {
      throw new Error(`Intégrité référentielle invalide sur Justification id=${j.id}`);
    }
  }
  for (const v of vaccinations) {
    if (!patientIds.has(v.patientId) || !vaccineIds.has(v.vaccineId)) {
      throw new Error(`Intégrité référentielle invalide sur Vaccination id=${v.id}`);
    }
  }
  for (const p of paiements) {
    if (!patientIds.has(p.patientId)) {
      throw new Error(`Intégrité référentielle invalide sur Paiement id=${p.id}`);
    }
  }
  for (const v of versements) {
    if (!patientIds.has(v.patientId) || !consultIds.has(v.consultationId)) {
      throw new Error(`Intégrité référentielle invalide sur Versement id=${v.id}`);
    }
  }
  for (const r of radios) {
    if (
      (r.patientId !== null && !patientIds.has(r.patientId)) ||
      (r.consultationId !== null && !consultIds.has(r.consultationId))
    ) {
      throw new Error(`Intégrité référentielle invalide sur Radio id=${r.id}`);
    }
  }
  for (const bf of bilanFiles) {
    if (
      (bf.patientId !== null && !patientIds.has(bf.patientId)) ||
      (bf.consultationId !== null && !consultIds.has(bf.consultationId))
    ) {
      throw new Error(`Intégrité référentielle invalide sur BilanFile id=${bf.id}`);
    }
  }
  for (const ci of courbeInfos) {
    if (!patientIds.has(ci.patientId) || (ci.consultationId !== null && !consultIds.has(ci.consultationId))) {
      throw new Error(`Intégrité référentielle invalide sur CourbeInfo id=${ci.id}`);
    }
  }

  return { actualCounts, radios, bilanFiles };
}

function verifyAttachmentsOnDisk(radios, bilanFiles, cabinets, writtenFilesCount) {
  const missingFiles = [];
  let verifiedOnDisk = 0;

  const checkRef = (model, id, ref) => {
    if (!ref) return;
    if (ref.startsWith("http://") || ref.startsWith("https://") || ref.startsWith("data:")) {
      verifiedOnDisk++;
      return;
    }
    const resolved = resolveUploadedFilePath(ref);
    if (resolved.exists && fs.existsSync(resolved.absolutePath)) {
      verifiedOnDisk++;
    } else {
      missingFiles.push({ model, id, fichier: ref });
    }
  };

  for (const r of radios) checkRef("Radio", r.id, r.fichier);
  for (const bf of bilanFiles) checkRef("BilanFile", bf.id, bf.fichier);
  for (const cab of cabinets) checkRef("Cabinet", cab.id, cab.logo);

  return {
    restoredFilesCount: writtenFilesCount,
    verifiedOnDisk,
    missingFiles,
  };
}

// ============================================================================
// POST /api/restore — Full Restore Only
// ============================================================================

export async function POST(req) {
  let fileRollbackJournal = null;
  let preRestoreBackup = null;

  try {
    let rawPayload = null;
    let password = null;

    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      let file =
        formData.get("file") ||
        formData.get("backupFile") ||
        formData.get("backup") ||
        formData.get("data");
      password = formData.get("password");

      if (!file) {
        for (const [, value] of formData.entries()) {
          if (value && typeof value === "object" && typeof value.text === "function") {
            file = value;
            break;
          }
        }
      }

      if (!file) {
        return NextResponse.json(
          { error: "Aucun fichier de sauvegarde fourni." },
          { status: 400 },
        );
      }

      const textContent = await file.text();
      try {
        rawPayload = JSON.parse(textContent);
      } catch {
        return NextResponse.json(
          { error: "Le fichier sélectionné n'est pas un JSON valide ou est corrompu." },
          { status: 400 },
        );
      }
    } else {
      const body = await req.json();
      if (body && body.envelope) {
        rawPayload = body.envelope;
        password = body.password;
      } else {
        rawPayload = body;
        password = body?.password;
      }
    }

    if (!rawPayload || typeof rawPayload !== "object") {
      return NextResponse.json(
        { error: "Données de sauvegarde invalides ou vides." },
        { status: 400 },
      );
    }

    // Decrypt and validate envelope (supports encrypted CABINET_SECURE_BACKUP & legacy JSON, enforces "pediatre")
    let parsedData;
    try {
      parsedData = decryptBackup(rawPayload, password, "pediatre");
    } catch (decryptErr) {
      return NextResponse.json(
        { error: decryptErr.message || "Échec du déchiffrement de la sauvegarde." },
        { status: 400 },
      );
    }

    const data = parsedData.data || parsedData;
    if (!data || typeof data !== "object") {
      return NextResponse.json(
        { error: "Structure de données de sauvegarde invalide." },
        { status: 400 },
      );
    }

    // 1. Strictly validate all records and relationships BEFORE touching DB or files
    const records = validateAndPrepareRecords(data);

    // 2. Create automatic pre-restore backup (encrypted DB dump + uploads snapshot)
    preRestoreBackup = await createPreRestoreBackup();

    // 3. Restore embedded physical attachments & normalize file references (with rollback journal)
    fileRollbackJournal = restorePhysicalAttachments(parsedData, data, records);

    // 4. Detect DB provider outside transaction to avoid failed-query tx aborts in PostgreSQL
    const dbProvider = await detectDatabaseProvider(prisma);

    const expectedCounts = {};
    for (const { dataKey } of MODEL_KEYS) {
      expectedCounts[dataKey] = records[dataKey].length;
    }

    let verificationResult = null;

    // 5. Execute FULL RESTORE atomically inside a Prisma transaction
    await prisma.$transaction(
      async (tx) => {
        // 5a. Delete all existing records in reverse Foreign Key dependency order
        // Level 3 (leaf items)
        await tx.ordonnanceItem.deleteMany({});
        await tx.bilanItem.deleteMany({});
        // Level 2 (consultation & patient dependents)
        await tx.ordonnance.deleteMany({});
        await tx.bilanRecip.deleteMany({});
        await tx.justification.deleteMany({});
        await tx.courbeInfo.deleteMany({});
        await tx.radio.deleteMany({});
        await tx.bilanFile.deleteMany({});
        await tx.versement.deleteMany({});
        // Level 1 (template items & direct patient/rdv dependents)
        await tx.bilanTypeItem.deleteMany({});
        await tx.recetteTypeItem.deleteMany({});
        await tx.consultation.deleteMany({});
        await tx.paiement.deleteMany({});
        await tx.vaccination.deleteMany({});
        // Level 0 (parent / independent roots)
        await tx.patient.deleteMany({});
        await tx.rendezVous.deleteMany({});
        await tx.bilanType.deleteMany({});
        await tx.recetteType.deleteMany({});
        await tx.justificationType.deleteMany({});
        await tx.vaccine.deleteMany({});
        await tx.bilan.deleteMany({});
        await tx.medicament.deleteMany({});
        await tx.cabinet.deleteMany({});
        await tx.depense.deleteMany({});

        // 5b. Restore all records in strict parent-to-child dependency order using create operations
        // Level 0 (independent roots)
        await createBatchRecords(tx.cabinet, records.cabinets);
        await createBatchRecords(tx.medicament, records.medicaments);
        await createBatchRecords(tx.bilan, records.bilans);
        await createBatchRecords(tx.vaccine, records.vaccines);
        await createBatchRecords(tx.justificationType, records.justificationTypes);
        await createBatchRecords(tx.bilanType, records.bilanTypes);
        await createBatchRecords(tx.recetteType, records.recetteTypes);
        await createBatchRecords(tx.rendezVous, records.rendezVous);
        await createBatchRecords(tx.patient, records.patients);
        await createBatchRecords(tx.depense, records.depenses);

        // Level 1 (depend on Level 0)
        await createBatchRecords(tx.bilanTypeItem, records.bilanTypeItems);
        await createBatchRecords(tx.recetteTypeItem, records.recetteTypeItems);
        await createBatchRecords(tx.consultation, records.consultations);
        await createBatchRecords(tx.paiement, records.paiements);
        await createBatchRecords(tx.vaccination, records.vaccinations);

        // Level 2 (depend on Level 1 & Level 0)
        await createBatchRecords(tx.ordonnance, records.ordonnances);
        await createBatchRecords(tx.bilanRecip, records.bilanRecips);
        await createBatchRecords(tx.justification, records.justifications);
        await createBatchRecords(tx.courbeInfo, records.courbeInfos);
        await createBatchRecords(tx.radio, records.radios);
        await createBatchRecords(tx.bilanFile, records.bilanFiles);
        await createBatchRecords(tx.versement, records.versements);

        // Level 3 (depend on Level 2 & Level 0)
        await createBatchRecords(tx.ordonnanceItem, records.ordonnanceItems);
        await createBatchRecords(tx.bilanItem, records.bilanItems);

        // 5c. Synchronize auto-increment sequences inside transaction
        await syncAutoIncrementSequences(tx, dbProvider);

        // 5d. Verify counts and referential integrity before committing
        verificationResult = await verifyRestoredDatabaseState(tx, expectedCounts);
      },
      {
        timeout: 120000,
      },
    );

    // 6. Post-commit sequence verification and physical attachment verification
    await syncAutoIncrementSequences(prisma, dbProvider);

    const attachmentVerification = verifyAttachmentsOnDisk(
      verificationResult.radios,
      verificationResult.bilanFiles,
      records.cabinets,
      fileRollbackJournal.writtenFiles.length,
    );

    const totalRestored = Object.values(verificationResult.actualCounts).reduce(
      (a, b) => a + b,
      0,
    );

    const resume = {
      ...verificationResult.actualCounts,
      total: totalRestored,
    };

    return NextResponse.json({
      success: true,
      message: "Base de données restaurée intégralement avec succès.",
      resume,
      preRestoreBackup: {
        file: preRestoreBackup.dbBackupFilename,
        uploadsSnapshotted: preRestoreBackup.uploadsBackedUpCount,
      },
      verification: {
        provider: dbProvider,
        integrityVerified: true,
        sequencesSynchronized: dbProvider === "postgresql" || dbProvider === "sqlite",
        attachments: attachmentVerification,
      },
    });
  } catch (error) {
    // Rollback any modified/created physical files on disk if transaction or validation failed
    if (fileRollbackJournal) {
      fileRollbackJournal.rollback();
    }

    console.error("Restore API Error:", error);

    const isValidationError = error instanceof RestoreValidationError;
    return NextResponse.json(
      {
        error: isValidationError
          ? error.message
          : "Échec de la restauration de la base de données: " + error.message,
        rolledBack: true,
        ...(preRestoreBackup
          ? {
              preRestoreBackup: {
                file: preRestoreBackup.dbBackupFilename,
                uploadsSnapshotted: preRestoreBackup.uploadsBackedUpCount,
              },
            }
          : {}),
      },
      { status: isValidationError ? 400 : 500 },
    );
  }
}
