import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { after, before, beforeEach, describe, it } from "node:test";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI =
  process.env.MONGODB_URI_TEST ??
  "mongodb://127.0.0.1:27018/falconsync_seed_test?replicaSet=falconsyncTest";

const {
  COORDINATE_ADJUSTMENTS,
  seedLocations,
  syncLocations,
  syncEditorialContent,
  verifyLocations,
  locations,
} = await import("../seeders/seedLocations.js");
const { connectDB, disconnectDB } = await import("../databases/db.js");
const { default: Location } = await import("../databases/models/Location.js");

describe("Seed de POI", () => {
  before(async () => {
    await connectDB();
    await Location.init();
  });

  beforeEach(async () => {
    await Location.deleteMany({});
  });

  after(async () => {
    await Location.deleteMany({});
    await disconnectDB();
  });

  it("es idempotente, elimina Mirador del Pueblo e incorpora Gelatería El Sol al catálogo", async () => {
    await Location.create({
      ...locations[0],
      title: "Mirador del Pueblo",
      slug: "mirador-del-pueblo",
    });

    const first = await seedLocations();
    const second = await seedLocations();
    const verification = await verifyLocations();
    const count = await Location.countDocuments({});
    const gelateria = await Location.findOne({ slug: "heladeria-el-sol" });
    const removed = await Location.findOne({ slug: "mirador-del-pueblo" });

    assert.equal(first.inserted, locations.length);
    assert.equal(second.inserted, 0);
    assert.equal(second.existing, locations.length);
    assert.equal(count, locations.length);
    assert.equal(gelateria.title, "Gelatería El Sol");
    assert.equal(gelateria.isCatalogVisible, true);
    assert.deepEqual(gelateria.images, []);
    assert.deepEqual(gelateria.imageCredits, []);
    assert.equal(removed, null);
    assert.equal(verification.ok, true);

    await Location.create({
      ...locations[0],
      title: "Mirador del Pueblo",
      slug: "mirador-del-pueblo",
    });

    await Location.updateOne(
      { slug: "parque-nacional-medanos-de-coro" },
      {
        $set: {
          location: {
            type: "Point",
            coordinates: [-69.734390625, 11.6039625],
          },
        },
      },
    );
    await Location.updateOne(
      { slug: "catedral-de-coro" },
      {
        $set: {
          location: {
            type: "Point",
            coordinates: [-69.6777, 11.4076],
          },
        },
      },
    );

    await syncLocations();

    assert.equal(
      await Location.findOne({ slug: "mirador-del-pueblo" }),
      null,
    );
    const syncedPark = await Location.findOne({
      slug: "parque-nacional-medanos-de-coro",
    });
    const unchangedCathedral = await Location.findOne({
      slug: "catedral-de-coro",
    });
    assert.deepEqual(syncedPark.location.coordinates, [-69.6677, 11.437]);
    assert.equal(syncedPark.status, "published");
    assert.equal(syncedPark.isProvisional, false);
    assert.equal(syncedPark.verificationLevel, "unverified");
    assert.equal(syncedPark.checkInRadiusMeters, 200);
    assert.deepEqual(unchangedCathedral.location.coordinates, [-69.6777, 11.4076]);
    assert.equal(
      unchangedCathedral.historicalStory,
      locations.find((location) => location.slug === "catedral-de-coro")
        .historicalStory,
    );
  });

  it("acepta los ajustes de coordenadas documentados y alerta de cualquier otra desviación", async () => {
    await seedLocations();

    for (const [slug, adjustment] of COORDINATE_ADJUSTMENTS) {
      await Location.updateOne(
        { slug },
        {
          $set: {
            location: { type: "Point", coordinates: adjustment.coordinates },
          },
        },
      );
    }

    const accepted = await verifyLocations();

    assert.equal(accepted.ok, true);
    assert.deepEqual(accepted.issues, []);

    await Location.updateOne(
      { slug: "catedral-de-coro" },
      {
        $set: {
          location: {
            type: "Point",
            coordinates: [-69.7, 11.45],
          },
        },
      },
    );

    const rejected = await verifyLocations();

    assert.equal(rejected.ok, false);
    assert.ok(
      rejected.issues.some((issue) => issue.includes("catedral-de-coro")),
    );
  });

  it("asigna una cita bibliográfica verificable a cada ficha con fuente específica", () => {
    const expectedCitations = new Map([
      ["arco-de-la-federacion", "https://www.minube.com/rincon/arco-de-la-federacion-a3639968"],
      ["casa-balcon-de-los-arcaya", "https://www.minube.com/rincon/casa-balcon-de-los-arcaya-a3639985"],
      ["catedral-de-coro", "https://iamvenezuela.org/2017/02/catedral-de-coro/"],
      ["cruz-de-san-clemente", "https://iamvenezuela.org/2017/03/cruz-de-san-clemente/"],
      ["heladeria-el-sol", "https://www.tiktok.com/@pequenoedward/video/7465392730642910470"],
      ["iglesia-de-san-clemente", "https://iamvenezuela.org/2017/02/iglesia-de-san-clemente/"],
      ["iglesia-de-san-francisco", "https://www.instagram.com/reels/DE0fap7hPET/"],
      ["monumento-de-las-madres", "https://www.tiktok.com/@gomezoliverarubendario/video/7458473516397022470"],
      ["museo-alberto-henriquez", "https://iamvenezuela.org/2017/11/museo-alberto-henriquez-coro/"],
      ["museo-diocesano", "https://es.wikipedia.org/wiki/Museo_Diocesano_de_Coro_Lucas_Guillermo_Castillo"],
      ["parque-nacional-medanos-de-coro", "https://www.enyoivenezuela.com/spots/detail/parque-nacional-medanos-de-coro"],
      ["plaza-bolivar-de-coro", "https://www.minube.com/rincon/plaza-bolivar-a3639973"],
    ]);

    for (const [slug, url] of expectedCitations) {
      const location = locations.find((item) => item.slug === slug);
      assert.ok(location, `${slug} debe existir en el seed`);
      assert.ok(
        location.contentCitations?.length,
        `${slug} debe declarar al menos una cita bibliográfica`,
      );
      const citation = location.contentCitations.find((item) => item.url === url);
      assert.ok(citation, `${slug} debe citar ${url}`);
      assert.ok(citation.title?.trim(), `${slug} debe tener título de cita`);
      assert.ok(citation.publisher?.trim(), `${slug} debe tener editor de cita`);
      assert.ok(
        location.contentSources.includes(url),
        `${slug} debe incluir la cita en contentSources`,
      );
    }
  });

  it("mantiene los 25 POI publicados y deja Cataratas de Hueque como borrador fuera del catálogo", () => {
    const published = locations.filter((location) => location.status === "published");
    const hueque = locations.find((location) => location.slug === "cataratas-de-hueque");

    assert.equal(locations.length, 26);
    assert.equal(published.length, 25);
    assert.equal(
      locations.filter((location) => location.isProvisional).length,
      0,
    );
    assert.equal(hueque.status, "draft");
    assert.equal(hueque.isCatalogVisible, false);
    assert.equal(hueque.coordinateVerifiedAt, null);
    assert.equal(hueque.tags.includes("unesco"), false);

    for (const location of published) {
      assert.ok(
        location.coordinateVerifiedAt,
        `${location.title} debe tener fecha de revisión de coordenadas`,
      );
      assert.ok(
        ["single-source", "unverified"].includes(location.verificationLevel),
        `${location.title} debe declarar un nivel de verificación`,
      );
      assert.ok(
        location.whatIs?.length >= 100,
        `${location.title} debe tener una presentación «Qué es»`,
      );
      assert.ok(
        location.historicalStory?.length >= 100,
        `${location.title} debe tener una reseña editorial ampliada`,
      );
      assert.ok(
        location.contentReviewedAt instanceof Date,
        `${location.title} debe declarar la fecha de revisión editorial`,
      );
      assert.ok(
        location.interestingFacts?.length >= 2,
        `${location.title} debe tener datos de interés`,
      );
      assert.ok(
        location.interestingFacts.every((fact) => fact.length <= 280),
        `${location.title} tiene datos de interés que exceden el límite`,
      );
      assert.ok(
        location.visitorInfo?.length > 0,
        `${location.title} debe tener información para visitantes`,
      );
      assert.ok(
        location.contentSources?.every((source) => /^https?:\/\//i.test(source)),
        `${location.title} tiene fuentes con formato inválido`,
      );
    }

    const casaMuseo = locations.find(
      (location) => location.slug === "casa-museo-locos-de-la-vela",
    );
    assert.equal(casaMuseo.checkInRadiusMeters, 100);
  });

  it("no etiqueta como UNESCO los POI fuera del bien o sin designación verificada", () => {
    const slugs = [
      "catedral-de-coro",
      "plaza-bolivar-de-coro",
      "arco-de-la-federacion",
      "museo-de-arte-de-coro",
      "museo-alberto-henriquez",
      "museo-guadalupano",
      "museo-diocesano",
    ];

    for (const slug of slugs) {
      const location = locations.find((item) => item.slug === slug);
      assert.ok(location, `${slug} debe existir en el seed`);
      assert.equal(
        location.tags.includes("unesco"),
        false,
        `${slug} no debe llevar la etiqueta unesco`,
      );
    }

    assert.match(
      locations.find((location) => location.slug === "catedral-de-coro").description,
      /fuera de los límites actuales del bien/,
    );
  });

  it("sincroniza solo el contenido editorial vacío y no borra ni sobrescribe otros datos", async () => {
    for (const location of locations) {
      const base = { ...location };
      delete base.whatIs;
      delete base.historicalStory;
      delete base.contentReviewedAt;
      delete base.interestingFacts;
      delete base.visitorInfo;
      delete base.contentSources;
      delete base.contentCitations;
      await Location.create(base);
    }

    await Location.create({
      ...locations[0],
      title: "Mirador legado",
      slug: "mirador-legado",
      whatIs: undefined,
      historicalStory: undefined,
      contentReviewedAt: null,
      interestingFacts: [],
      visitorInfo: undefined,
      contentSources: [],
      contentCitations: [],
    });

    const result = await syncEditorialContent();
    const cathedral = await Location.findOne({ slug: "catedral-de-coro" });
    const legacy = await Location.findOne({ slug: "mirador-legado" });

    assert.equal(result.updated, locations.length);
    assert.equal(
      cathedral.whatIs,
      locations.find((location) => location.slug === "catedral-de-coro").whatIs,
    );
    assert.equal(
      cathedral.historicalStory,
      locations.find((location) => location.slug === "catedral-de-coro")
        .historicalStory,
    );
    assert.ok(cathedral.contentReviewedAt);
    assert.equal(cathedral.contentCitations.length, 1);
    assert.equal(
      cathedral.contentCitations[0].url,
      "https://iamvenezuela.org/2017/02/catedral-de-coro/",
    );
    assert.ok(legacy);
    assert.equal(legacy.historicalStory, undefined);
    assert.equal(
      await Location.countDocuments({}),
      locations.length + 1,
    );

    await Location.updateOne(
      { slug: "catedral-de-coro" },
      { $set: { historicalStory: "Contenido editorial propio" } },
    );
    await assert.rejects(syncEditorialContent(), /no sobrescribir contenido existente/);
    const preservedCathedral = await Location.findOne({
      slug: "catedral-de-coro",
    });
    assert.equal(preservedCathedral.historicalStory, "Contenido editorial propio");
  });

  it("solo publica imágenes locales con crédito verificado y excluye Mirador del Pueblo", () => {
    const catalogLocations = locations.filter(
      (location) => location.isCatalogVisible !== false,
    );

    assert.equal(locations.length, 26);
    assert.equal(catalogLocations.length, 25);
    assert.equal(
      locations.some((location) => location.slug === "mirador-del-pueblo"),
      false,
    );
    assert.deepEqual(
      locations.find(
        (location) => location.slug === "parque-nacional-medanos-de-coro",
      ).location.coordinates,
      [-69.6677, 11.437],
    );

    for (const location of catalogLocations) {
      for (const image of location.images) {
        const imagePath = new URL(
          `../../frontend/src/assets${image}`,
          import.meta.url,
        );
        assert.ok(existsSync(imagePath), `${location.title}: falta ${image}`);
        assert.ok(
          location.imageCredits.some((credit) => credit.url === image),
          `${location.title}: la imagen ${image} no tiene crédito verificado`,
        );
      }
    }

    assert.ok(
      catalogLocations.some((location) => location.images.length > 0),
      "El catálogo debe conservar las imágenes con derechos verificados",
    );
  });
});
