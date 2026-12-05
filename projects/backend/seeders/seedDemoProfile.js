import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../databases/db.js';
import { config } from '../helpers/env.js';
import Adventure from '../databases/models/Adventure.js';
import AdventureStop from '../databases/models/AdventureStop.js';
import CheckIn from '../databases/models/CheckIn.js';
import Location from '../databases/models/Location.js';
import User from '../databases/models/User.js';
import UserAchievement from '../databases/models/UserAchievement.js';
import { validateEmail, validatePassword } from '../helpers/validation.js';
import { reconcileUserAchievements } from '../microservices/achievementService.js';
import { hashPassword, verifyPassword } from '../microservices/authService.js';
import { generateUniqueUsername } from '../microservices/usernameService.js';

const APPLY = process.argv.includes('--apply');
const ALLOW_PRODUCTION = process.argv.includes('--allow-production');
const RESET_PASSWORD = process.argv.includes('--reset-password');
const FORCE_ROLE = process.argv.includes('--force-role');

const DAY_MS = 24 * 60 * 60 * 1000;

const DEMO = {
  name: process.env.DEMO_PROFILE_NAME?.trim() || 'Angel',
  surname: process.env.DEMO_PROFILE_SURNAME?.trim() || 'Villanueva',
  email: (process.env.DEMO_PROFILE_EMAIL || '').trim().toLowerCase(),
  password: process.env.DEMO_PROFILE_PASSWORD || '',
  bio:
    process.env.DEMO_PROFILE_BIO?.trim() ||
    'Explorador del patrimonio de Santa Ana de Coro.',
  role: 'user',
};

function assertSafeTarget() {
  if (config.nodeEnv === 'production' && !ALLOW_PRODUCTION) {
    throw new Error(
      'El seed del perfil de demostración no se ejecuta en producción sin --allow-production.',
    );
  }

  if (!DEMO.email || !DEMO.password) {
    throw new Error(
      'Define DEMO_PROFILE_EMAIL y DEMO_PROFILE_PASSWORD antes de ejecutar el seed del perfil de demostración.',
    );
  }

  const emailIssues = validateEmail(DEMO.email);

  if (emailIssues.length > 0) {
    throw new Error(
      `El correo de demostración no es válido: ${emailIssues.join('; ')}`,
    );
  }

  const passwordIssues = validatePassword(DEMO.password);

  if (passwordIssues.length > 0) {
    throw new Error(
      `La contraseña de demostración no es válida: ${passwordIssues.join('; ')}`,
    );
  }
}

function activeLocationFilter() {
  return {
    status: 'published',
    deletedAt: null,
    isProvisional: { $ne: true },
    isCatalogVisible: { $ne: false },
  };
}

function activeAdventureFilter() {
  return {
    status: 'published',
    deletedAt: null,
  };
}

async function printPlan() {
  const user = await User.findOne({ email: DEMO.email })
    .select('role username')
    .lean();
  const [locations, adventures, checkIns, achievements] = await Promise.all([
    Location.countDocuments(activeLocationFilter()),
    Adventure.countDocuments(activeAdventureFilter()),
    user ? CheckIn.countDocuments({ user: user._id }) : 0,
    user ? UserAchievement.countDocuments({ user: user._id }) : 0,
  ]);

  console.log(
    `[seed:demo-profile] Base: ${mongoose.connection.name} · modo: simulación (usa --apply para escribir)`,
  );
  console.log(
    `[seed:demo-profile] Cuenta objetivo: ${DEMO.email} (${
      user ? `existente, rol ${user.role}` : 'nueva, rol user/Turista'
    })`,
  );
  console.log(
    `[seed:demo-profile] Se prepararían ${locations} visitas y ${achievements} insignias actuales; ${adventures} recorridos publicados.`,
  );

  if (user) {
    console.log(
      `[seed:demo-profile] La cuenta ya tiene ${checkIns} check-in(s). La contraseña no se modifica sin --reset-password.`,
    );
  }

  console.log(
    '[seed:demo-profile] No se escribió nada. Revisa el resultado y vuelve a ejecutar con --apply.',
  );
}

async function ensureDemoUser() {
  let user = await User.findOne({ email: DEMO.email }).select('+passwordHash');
  let created = false;
  let passwordApplied = false;

  if (!user) {
    const username = await generateUniqueUsername(DEMO);
    const passwordHash = await hashPassword(DEMO.password);

    user = await User.create({
      name: DEMO.name,
      surname: DEMO.surname,
      email: DEMO.email,
      username,
      passwordHash,
      bio: DEMO.bio,
      role: DEMO.role,
      isActive: true,
      mustChangePassword: false,
    });

    created = true;
    passwordApplied = true;

    console.log(
      `[seed:demo-profile] Cuenta creada: ${user.email} · @${user.username} · rol ${user.role} (Turista).`,
    );

    return { user, created, passwordApplied };
  }

  if (user.role !== DEMO.role && !FORCE_ROLE) {
    throw new Error(
      `La cuenta ${user.email} ya existe con rol ${user.role}. Usa --force-role si realmente quieres convertirla en Turista.`,
    );
  }

  user.name = DEMO.name;
  user.surname = DEMO.surname;
  user.role = DEMO.role;
  user.isActive = true;
  user.mustChangePassword = false;

  if (!user.bio) {
    user.bio = DEMO.bio;
  }

  if (!user.username) {
    user.username = await generateUniqueUsername({
      ...DEMO,
      excludeUserId: user._id,
    });
  }

  if (RESET_PASSWORD) {
    user.passwordHash = await hashPassword(DEMO.password);
    passwordApplied = true;
  }

  await user.save();

  console.log(
    `[seed:demo-profile] Cuenta actualizada: ${user.email} · @${user.username} · rol ${user.role} (Turista).`,
  );

  if (!passwordApplied) {
    console.log(
      '[seed:demo-profile] La contraseña existente se conservó; usa --reset-password para reemplazarla.',
    );
  }

  return { user, created, passwordApplied };
}

async function ensureCheckIns(user, locations) {
  const now = Date.now();
  let inserted = 0;
  let existing = 0;

  for (const [index, location] of locations.entries()) {
    const coordinates = location.location?.coordinates;

    if (!Array.isArray(coordinates) || coordinates.length !== 2) {
      console.warn(
        `[seed:demo-profile] Se omite ${location.slug}: no tiene coordenadas válidas.`,
      );
      continue;
    }

    const createdAt = new Date(
      now - (locations.length - 1 - index) * DAY_MS,
    );
    const result = await CheckIn.updateOne(
      { user: user._id, location: location._id },
      {
        $setOnInsert: {
          user: user._id,
          location: location._id,
          coordinates: { type: 'Point', coordinates },
          distanceMeters: 5,
          tokenVersion: user.tokenVersion ?? 0,
          photo: null,
          createdAt,
        },
      },
      {
        upsert: true,
        timestamps: false,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    if (result.upsertedCount > 0) {
      inserted += 1;
    } else {
      existing += 1;
    }
  }

  console.log(
    `[seed:demo-profile] Visitas: ${inserted} nuevas, ${existing} ya existentes.`,
  );

  return { inserted, existing };
}

async function alignLocationAwardDates(user) {
  const [checkIns, achievements] = await Promise.all([
    CheckIn.find({ user: user._id }).select('location createdAt').lean(),
    UserAchievement.find({ user: user._id, type: 'location' }),
  ]);
  const dateByLocation = new Map(
    checkIns.map((checkIn) => [
      checkIn.location.toString(),
      checkIn.createdAt,
    ]),
  );
  let updated = 0;

  for (const achievement of achievements) {
    const awardedAt = dateByLocation.get(achievement.sourceId.toString());

    if (
      awardedAt &&
      achievement.awardedAt?.getTime() !== awardedAt.getTime()
    ) {
      achievement.awardedAt = awardedAt;
      await achievement.save();
      updated += 1;
    }
  }

  if (updated > 0) {
    console.log(
      `[seed:demo-profile] Fechas de ${updated} insignias de lugar alineadas con la visita.`,
    );
  }
}

async function ensureAdventureAchievements(user) {
  const [adventures, latestCheckIn] = await Promise.all([
    Adventure.find(activeAdventureFilter()).select('title slug badge'),
    CheckIn.findOne({ user: user._id })
      .sort({ createdAt: -1 })
      .select('createdAt')
      .lean(),
  ]);
  const awardedAt = latestCheckIn?.createdAt ?? new Date();
  let inserted = 0;

  for (const adventure of adventures) {
    if (!adventure.badge?.name) {
      console.warn(
        `[seed:demo-profile] El recorrido ${adventure.slug} no tiene insignia; se omite.`,
      );
      continue;
    }

    const stops = await AdventureStop.find({ adventure: adventure._id })
      .select('location')
      .lean();
    const visitedStops = await CheckIn.countDocuments({
      user: user._id,
      location: { $in: stops.map((stop) => stop.location) },
    });

    if (stops.length === 0 || visitedStops !== stops.length) {
      console.warn(
        `[seed:demo-profile] El recorrido ${adventure.slug} no está completo (${visitedStops}/${stops.length} paradas); no se otorga su insignia.`,
      );
      continue;
    }

    const result = await UserAchievement.updateOne(
      {
        user: user._id,
        type: 'adventure',
        sourceId: adventure._id,
      },
      {
        $setOnInsert: {
          user: user._id,
          type: 'adventure',
          sourceId: adventure._id,
          sourceSlug: adventure.slug,
          name: adventure.badge.name,
          description: adventure.badge.description ?? '',
          image: adventure.badge.image ?? null,
          category: null,
          awardedAt,
          sourceCheckIn: null,
        },
      },
      { upsert: true, runValidators: true },
    );

    if (result.upsertedCount > 0) {
      inserted += 1;
    }
  }

  console.log(
    `[seed:demo-profile] Insignias de recorrido: ${inserted} nuevas de ${adventures.length} publicadas.`,
  );

  return { inserted };
}

async function summarize(user) {
  const [checkIns, achievements, locationAchievements, adventureAchievements] =
    await Promise.all([
      CheckIn.countDocuments({ user: user._id }),
      UserAchievement.countDocuments({ user: user._id }),
      UserAchievement.countDocuments({ user: user._id, type: 'location' }),
      UserAchievement.countDocuments({ user: user._id, type: 'adventure' }),
    ]);

  console.log(
    `[seed:demo-profile] Resumen: ${checkIns} check-in(s) · ${locationAchievements} insignias de lugar · ${adventureAchievements} de recorrido · ${achievements} total.`,
  );

  const freshUser = await User.findById(user._id).select('+passwordHash');
  const passwordOk = await verifyPassword(DEMO.password, freshUser.passwordHash);

  if (!passwordOk) {
    throw new Error(
      'La contraseña de demostración no coincide con la almacenada. Ejecuta de nuevo con --reset-password.',
    );
  }

  console.log(
    '[seed:demo-profile] Credenciales verificadas: el acceso con la contraseña de demostración funciona.',
  );
}

async function main() {
  assertSafeTarget();
  await connectDB();

  try {
    if (!APPLY) {
      await printPlan();
      return;
    }

    await Promise.all([
      User.init(),
      Location.init(),
      Adventure.init(),
      AdventureStop.init(),
      CheckIn.init(),
      UserAchievement.init(),
    ]);

    console.log(
      `[seed:demo-profile] Base: ${mongoose.connection.name} · modo: aplicar`,
    );

    const { user, created, passwordApplied } = await ensureDemoUser();
    const locations = await Location.find(activeLocationFilter())
      .select('title slug category location')
      .sort({ title: 1 });

    await ensureCheckIns(user, locations);

    const { locationAwards } = await reconcileUserAchievements(user._id);
    console.log(
      `[seed:demo-profile] Insignias de lugar otorgadas en esta ejecución: ${locationAwards.length}.`,
    );

    await alignLocationAwardDates(user);
    await ensureAdventureAchievements(user);
    await summarize(user);

    console.log(
      `[seed:demo-profile] Listo. ${created ? 'Cuenta nueva' : 'Cuenta existente'}; contraseña ${
        passwordApplied ? 'aplicada' : 'sin cambios'
      }.`,
    );
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error('[seed:demo-profile] Error:', error.message);
  process.exitCode = 1;
});
