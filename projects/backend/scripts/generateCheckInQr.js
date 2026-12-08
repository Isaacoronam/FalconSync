import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { connectDB, disconnectDB } from "../databases/db.js";
import AuditLog from "../databases/models/AuditLog.js";
import Location from "../databases/models/Location.js";
import User from "../databases/models/User.js";
import {
  createStableCheckInToken,
  hashCheckInToken,
} from "../microservices/checkInTokenService.js";
import { renderCheckInQr } from "../microservices/qrService.js";

const APPLY = process.argv.includes("--apply");
const FORCE = process.argv.includes("--force") || process.argv.includes("--rotate");
const OUTPUT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "assets",
  "qr-codes",
);

async function findAuditActor() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();

  if (!email) {
    return null;
  }

  return User.findOne({ email, role: "admin" });
}

async function recordAudit(actor, location, action) {
  if (!actor) {
    return;
  }

  try {
    await AuditLog.create({
      action,
      actor: actor._id,
      actorEmail: actor.email,
      entityType: "Location",
      entityId: location._id,
      summary:
        action === "location.qr.rotated"
          ? `Invalidó y regeneró el QR de check-in del POI «${location.title}»`
          : `Generó el QR de check-in del POI «${location.title}»`,
      metadata: {
        slug: location.slug,
        tokenVersion: location.checkInTokenVersion,
        stable: true,
        source: "generateCheckInQr",
      },
    });
  } catch (error) {
    console.warn(
      "[qr:generate] No se pudo registrar la auditoría:",
      error.message,
    );
  }
}

function decodeDataUrl(dataUrl) {
  const [header, payload] = dataUrl.split(",");
  const match = /^data:([^;]+);base64$/.exec(header);

  if (!match || !payload) {
    throw new Error("La imagen QR no tiene el formato data URL esperado");
  }

  return Buffer.from(payload, "base64");
}

async function generateQrCodes() {
  const actor = await findAuditActor();

  if (!actor) {
    console.warn(
      "[qr:generate] No se encontró un administrador para la auditoría; se continuará sin registrar auditoría.",
    );
  }

  const candidates = await Location.find({
    status: "published",
    deletedAt: null,
    isCatalogVisible: { $ne: false },
  })
    .select("+checkInTokenHash")
    .sort({ title: 1 });

  const items = [];
  let generatedCount = 0;
  let reprinted = 0;
  let rotated = 0;

  for (const location of candidates) {
    const currentVersion = location.checkInTokenVersion ?? 0;
    const hasToken = Boolean(location.checkInTokenHash) || currentVersion > 0;
    const mustRotate = FORCE && hasToken;
    const mustGenerate = !hasToken;
    const mode = mustRotate ? "rotated" : mustGenerate ? "generated" : "reprinted";

    if (!APPLY) {
      console.log(
        `[qr:generate:dry-run] ${
          mode === "rotated"
            ? "Invalidaría"
            : mode === "generated"
              ? "Generaría"
              : "Reimprimiría"
        } el QR de: ${location.slug} (v${
          mustRotate ? currentVersion + 1 : Math.max(currentVersion, 1)
        })`,
      );
      items.push({
        slug: location.slug,
        title: location.title,
        locationId: location._id.toString(),
        tokenVersion: mustRotate
          ? currentVersion + 1
          : Math.max(currentVersion, 1),
        rotatedAt: null,
        mode,
        file: `${location.slug}.svg`,
        dryRun: true,
      });

      if (mode === "rotated") {
        rotated += 1;
      } else if (mode === "generated") {
        generatedCount += 1;
      } else {
        reprinted += 1;
      }
      continue;
    }

    if (mustRotate || mustGenerate) {
      const nextVersion = currentVersion < 1 ? 1 : currentVersion + 1;
      const token = createStableCheckInToken({
        locationId: location._id,
        version: nextVersion,
      });

      location.checkInTokenVersion = nextVersion;
      location.checkInTokenHash = hashCheckInToken(token);
      location.checkInTokenRotatedAt = new Date();
      location.updatedBy = actor?._id ?? location.updatedBy;
      await location.save();

      await recordAudit(
        actor,
        location,
        mustRotate ? "location.qr.rotated" : "location.qr.generated",
      );
    } else if (!location.checkInTokenHash) {
      // Repara un lugar con versión pero sin hash (datos incompletos).
      location.checkInTokenHash = hashCheckInToken(
        createStableCheckInToken({
          locationId: location._id,
          version: Math.max(currentVersion, 1),
        }),
      );
      location.checkInTokenRotatedAt =
        location.checkInTokenRotatedAt ?? new Date();
      location.updatedBy = actor?._id ?? location.updatedBy;
      await location.save();
    }

    const token = createStableCheckInToken({
      locationId: location._id,
      version: location.checkInTokenVersion,
    });
    const qr = await renderCheckInQr({
      locationId: location._id,
      token,
      format: "svg",
    });
    const file = `${location.slug}.svg`;

    await writeFile(path.join(OUTPUT_DIR, file), decodeDataUrl(qr.dataUrl));

    items.push({
      slug: location.slug,
      title: location.title,
      locationId: location._id.toString(),
      tokenVersion: location.checkInTokenVersion,
      rotatedAt: location.checkInTokenRotatedAt?.toISOString() ?? null,
      mode,
      file,
    });

    if (mode === "rotated") {
      rotated += 1;
    } else if (mode === "generated") {
      generatedCount += 1;
    } else {
      reprinted += 1;
    }

    if (mode !== "reprinted") {
      console.log(
        `[qr:generate] QR ${mode === "rotated" ? "invalidado y regenerado" : "generado"}: ${location.slug} (v${location.checkInTokenVersion})`,
      );
    }
  }

  if (APPLY && items.length > 0) {
    await mkdir(OUTPUT_DIR, { recursive: true });
    await writeFile(
      path.join(OUTPUT_DIR, "manifest.json"),
      `${JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          count: items.length,
          items,
        },
        null,
        2,
      )}\n`,
      "utf8",
    );
  }

  console.log(
    `[qr:generate] ${
      APPLY ? generatedCount : items.length
    } ${APPLY ? "generados" : "por procesar"}, ${reprinted} reimpresos, ${rotated} invalidados y regenerados.`,
  );

  if (!APPLY) {
    console.log(
      "[qr:generate] Modo simulación. Ejecuta con --apply para generar o reimprimir. Usa --force solo si quieres invalidar los QR existentes.",
    );
    return { items, generatedCount, reprinted, rotated };
  }

  if (items.length > 0) {
    console.log(`[qr:generate] Archivos en: ${OUTPUT_DIR}`);
    console.log(
      "[qr:generate] No commitees esta carpeta: los SVG contienen tokens de check-in.",
    );
  }

  return { items, generatedCount, reprinted, rotated };
}

async function main() {
  await connectDB();

  try {
    if (APPLY) {
      await mkdir(OUTPUT_DIR, { recursive: true });
    }

    await generateQrCodes();
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error("[qr:generate] Error:", error);
  process.exitCode = 1;
});
