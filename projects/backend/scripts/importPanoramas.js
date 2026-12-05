import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../databases/db.js';
import AuditLog from '../databases/models/AuditLog.js';
import Location from '../databases/models/Location.js';
import Panorama from '../databases/models/Panorama.js';
import User from '../databases/models/User.js';
import { hashPassword } from '../microservices/authService.js';
import {
  approvePanorama,
  createPanorama,
  publishPanorama,
} from '../microservices/panorama/panoramaService.js';

const DEFAULT_MANIFEST =
  'C:/Users/nexxus/AppData/Local/Temp/opencode/falconsync-360/manifest.json';

const AUTHOR = 'Responsable del proyecto FalconSync';
const LICENSE = '© Responsable del proyecto FalconSync. Uso autorizado.';
const CREDIT = 'Fotografía: Responsable del proyecto FalconSync';
const RIGHTS_NOTES =
  'Autoría propia y autorización de publicación confirmadas por el responsable del proyecto el 2026-11-30.';
const CONSENT_NOTES =
  'El responsable del proyecto autoriza la publicación. No consta consentimiento individual de las personas visibles; revisar antes de difusión externa.';

function truncate(value, max) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

async function ensureActors() {
  const admin = await User.findOne({
    role: 'admin',
    isActive: true,
    mustChangePassword: false,
  });

  if (!admin) {
    throw new Error('No hay un administrador operativo para crear panoramas.');
  }

  let historian = await User.findOne({ role: 'historian', isActive: true });

  if (!historian) {
    historian = await User.create({
      name: 'Historiador de servicio',
      email: 'historian@falconsync.local',
      emailVerifiedAt: new Date(),
      accountStatus: 'active',
      passwordHash: await hashPassword(randomBytes(32).toString('hex')),
      role: 'historian',
      isActive: true,
      mustChangePassword: true,
    });
    console.log('[panoramas] Historiador de servicio creado para la curaduría.');
  }

  return { admin, historian };
}

async function audit(action, actor, panorama, summary) {
  await AuditLog.create({
    action,
    actor: actor._id,
    actorEmail: actor.email,
    entityType: 'Panorama',
    entityId: panorama.id,
    summary,
    metadata: {
      status: panorama.status,
      visibility: panorama.visibility,
      locationId: panorama.locationId ?? null,
      source: 'importPanoramas',
    },
    ip: 'batch-import',
    userAgent: 'FalconSync batch importer',
  });
}

async function importOne(entry, { admin, historian }, manifestDir) {
  const location = await Location.findOne({
    slug: entry.slug,
    status: 'published',
    deletedAt: null,
  }).select('_id title description');

  if (!location) {
    return { slug: entry.slug, status: 'missing-location' };
  }

  const title = truncate(`${location.title} — vista 360°`, 160);
  const existing = await Panorama.findOne({
    locationId: location._id,
    title,
  }).select('_id status');

  if (existing) {
    return { slug: entry.slug, status: 'exists', id: existing._id.toString() };
  }

  const imagePath = path.join(manifestDir, entry.file);
  const buffer = await readFile(imagePath);
  const description = truncate(
    `Escena 360° de ${location.title}. ${location.description ?? ''}`.trim(),
    2000,
  );

  const panorama = await createPanorama(
    {
      file: { buffer, mimetype: 'image/jpeg', originalname: entry.file },
      fields: {
        title,
        description,
        locationId: location._id.toString(),
        visibility: 'public',
        capturedAt: '',
        initialYaw: entry.initialYaw ?? 0,
        initialPitch: entry.initialPitch ?? 0,
        author: AUTHOR,
        license: LICENSE,
        licenseUrl: '',
        credit: CREDIT,
        rightsDocumented: true,
        permitDocumented: false,
        rightsNotes: RIGHTS_NOTES,
        peopleBlurred: false,
        consentDocumented: true,
        consentNotes: CONSENT_NOTES,
        fallbackAlt: `Vista panorámica de ${location.title}`,
        fallbackDescription: description,
        transcript: '',
        hotspots: [],
      },
    },
    admin,
  );

  await audit('panorama.created', admin, panorama, `Panorama «${panorama.title}» creado`);

  const approved = await approvePanorama(panorama.id, panorama.version, historian);
  await audit(
    'panorama.approved',
    historian,
    approved,
    `Panorama «${approved.title}» aprobado`,
  );

  const published = await publishPanorama(approved.id, approved.version, historian);
  await audit(
    'panorama.published',
    historian,
    published,
    `Panorama «${published.title}» publicado`,
  );

  return {
    slug: entry.slug,
    status: 'published',
    id: published.id,
    bytes: published.derivativeBytes ?? null,
  };
}

async function main() {
  const manifestPath = process.argv[2] ?? DEFAULT_MANIFEST;
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const manifestDir = path.dirname(manifestPath);

  await connectDB();

  try {
    console.log(
      `[panoramas] Conectado a ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`,
    );

    const actors = await ensureActors();
    const summary = [];

    for (const entry of manifest.images) {
      try {
        const result = await importOne(entry, actors, manifestDir);
        summary.push(result);
        console.log(
          `[panoramas] ${entry.slug}: ${result.status}${result.id ? ` (${result.id})` : ''}`,
        );
      } catch (error) {
        summary.push({ slug: entry.slug, status: 'error', error: error.message });
        console.error(`[panoramas] ${entry.slug}: ERROR ${error.message}`);
      }
    }

    const counts = summary.reduce((accumulator, item) => {
      accumulator[item.status] = (accumulator[item.status] ?? 0) + 1;
      return accumulator;
    }, {});

    console.log(`[panoramas] Resumen: ${JSON.stringify(counts)}`);
    console.log(`[panoramas] Detalle: ${JSON.stringify(summary)}`);
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error('[panoramas] Error:', error);
  process.exitCode = 1;
});
