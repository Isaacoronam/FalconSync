import { APIRequestContext, Page, expect, test } from '@playwright/test';
import { registerVerifiedUser } from './helpers/registration';

const ADMIN_EMAIL = 'admin@e2e.local';
const ADMIN_PASSWORD = 'AdminE2E12345';
const EXPLORER_PASSWORD = 'ExploradorE2E123';

const BACKEND_URL = 'http://127.0.0.1:3101';

type Ubicacion = {
  locationId: string;
  token: string;
  latitude: number;
  longitude: number;
};

type UsuarioE2E = {
  email: string;
  password: string;
};

type LocationApi = {
  id: string;
  slug: string;
  title: string;
  location: { type: string; coordinates: [number, number] };
};

test.use({ permissions: ['geolocation'] });

async function crearUsuario(request: APIRequestContext): Promise<UsuarioE2E> {
  const email = `explorador-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@e2e.local`;

  await registerVerifiedUser(request, {
    name: 'Explorador',
    surname: 'Visitante',
    email,
    password: EXPLORER_PASSWORD,
  });

  return { email, password: EXPLORER_PASSWORD };
}

async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/$/);
}

async function abrirCheckIn(page: Page, ubicacion: Ubicacion): Promise<void> {
  await page.context().setGeolocation({
    latitude: ubicacion.latitude,
    longitude: ubicacion.longitude,
    accuracy: 10,
  });

  await page.goto('/checkin');
  await expect(page.locator('h1')).toContainText('Escanear QR');
  await page.locator('#escaner-contenido').fill(
    JSON.stringify({
      type: 'falconsync-check-in',
      locationId: ubicacion.locationId,
      token: ubicacion.token,
    }),
  );
  await page.getByRole('button', { name: 'Abrir check-in' }).click();

  await expect(page).toHaveURL(new RegExp(`/checkin/${ubicacion.locationId}$`));
  await expect(page.locator('.checkin__token')).toContainText('QR verificado');
}

async function registrarCheckIn(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Registrar check-in' }).click();
  await expect(page.locator('.checkin-exito')).toBeVisible();
  await expect(page.locator('.form-message--success').first()).toContainText('Visita confirmada');
}

async function visitarLugar(page: Page, ubicacion: Ubicacion): Promise<void> {
  await abrirCheckIn(page, ubicacion);
  await registrarCheckIn(page);
}

async function configurarEntorno(request: APIRequestContext): Promise<{
  cathedral: Ubicacion;
  ventanas: Ubicacion;
}> {
  const loginAdmin = await request.post(`${BACKEND_URL}/api/auth/login`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(loginAdmin.ok(), 'login admin').toBeTruthy();

  const token = (await loginAdmin.json()).data.accessToken;
  const headers = { Authorization: `Bearer ${token}` };

  const locations = (await (await request.get(`${BACKEND_URL}/api/locations`)).json())
    .data as LocationApi[];
  const porSlug = (nom: string) => locations.find((l) => l.slug === nom);

  const catedralLoc = porSlug('catedral-de-coro');
  const ventanasLoc = porSlug('casa-de-las-ventanas-de-hierro');

  expect(catedralLoc).toBeDefined();
  expect(ventanasLoc).toBeDefined();

  const rotarQR = async (locationId: string): Promise<string> => {
    const respuesta = await request.post(
      `${BACKEND_URL}/api/admin/locations/${locationId}/qr/rotate?format=svg`,
      { headers },
    );
    expect(respuesta.ok(), `rotar QR ${locationId}`).toBeTruthy();
    const { data } = await respuesta.json();
    return data.token;
  };

  const aUbicacion = async (loc: LocationApi): Promise<Ubicacion> => ({
    locationId: loc.id,
    token: await rotarQR(loc.id),
    latitude: loc.location.coordinates[1],
    longitude: loc.location.coordinates[0],
  });

  return {
    cathedral: await aUbicacion(catedralLoc),
    ventanas: await aUbicacion(ventanasLoc),
  };
}

async function adminHeaders(request: APIRequestContext): Promise<Record<string, string>> {
  const loginAdmin = await request.post(`${BACKEND_URL}/api/auth/login`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(loginAdmin.ok(), 'login admin').toBeTruthy();
  const token = (await loginAdmin.json()).data.accessToken;

  return { Authorization: `Bearer ${token}` };
}

async function generarQr(
  request: APIRequestContext,
  headers: Record<string, string>,
  locationId: string,
  format: 'svg' | 'png' = 'svg',
) {
  const respuesta = await request.post(
    `${BACKEND_URL}/api/admin/locations/${locationId}/qr?format=${format}`,
    { headers },
  );
  expect(respuesta.ok(), `generar QR ${locationId}`).toBeTruthy();

  return respuesta.json();
}

test('el escáner manual abre login sin exponer el token en la URL', async ({ page, request }) => {
  const { cathedral } = await configurarEntorno(request);
  const usuario = await crearUsuario(request);

  await page.goto('/checkin');
  await expect(page.locator('h1')).toContainText('Escanear QR');
  await page.locator('#escaner-contenido').fill(
    JSON.stringify({
      type: 'falconsync-check-in',
      locationId: cathedral.locationId,
      token: cathedral.token,
    }),
  );
  await page.getByRole('button', { name: 'Abrir check-in' }).click();

  await expect(page).toHaveURL(/\/login/);
  const loginUrl = new URL(page.url());
  expect(loginUrl.searchParams.get('returnUrl')).toBe(`/checkin/${cathedral.locationId}`);
  expect(page.url()).not.toContain(cathedral.token);
  await expect(page.locator('#login-title')).toContainText('Inicia sesión');

  await page.locator('#login-email').fill(usuario.email);
  await page.locator('#login-password').fill(usuario.password);
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL(new RegExp(`/checkin/${cathedral.locationId}$`));
  await expect(page.locator('.checkin__token')).toContainText('QR verificado');
});

test('un enlace heredado con token se limpia y conserva el acceso tras el login', async ({
  page,
  request,
}) => {
  const { cathedral } = await configurarEntorno(request);
  const usuario = await crearUsuario(request);

  await page.goto(`/checkin/${cathedral.locationId}?token=${encodeURIComponent(cathedral.token)}`);
  await expect(page).toHaveURL(/\/login/);

  const loginUrl = new URL(page.url());
  expect(loginUrl.searchParams.get('returnUrl')).toBe(`/checkin/${cathedral.locationId}`);
  expect(page.url()).not.toContain(cathedral.token);

  await page.locator('#login-email').fill(usuario.email);
  await page.locator('#login-password').fill(usuario.password);
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL(new RegExp(`/checkin/${cathedral.locationId}$`));
  await expect(page.locator('.checkin__token')).toContainText('QR verificado');
});

test('login vuelve al check-in con el token conservado en memoria', async ({ page, request }) => {
  const { cathedral } = await configurarEntorno(request);
  const usuario = await crearUsuario(request);

  await login(page, usuario.email, usuario.password);
  await abrirCheckIn(page, cathedral);

  await expect(page.locator('h1')).toContainText('Registrar visita');
  await expect(page.locator('.checkin__token')).toContainText('QR verificado');
  await expect(page).not.toHaveURL(/token=/);
});

test('check-in válido felicita, otorga insignia y enlaza la ficha del lugar', async ({
  page,
  request,
}) => {
  const { cathedral } = await configurarEntorno(request);
  const usuario = await crearUsuario(request);

  await login(page, usuario.email, usuario.password);
  await visitarLugar(page, cathedral);
  const celebration = page.getByRole('dialog', { name: /Felicidades/i });
  await expect(celebration).toBeVisible();
  await expect(celebration).toContainText('¡Un lugar más descubierto en nuestro hermoso Falcón!');
  await expect(celebration.locator('.celebration__bubble--one')).toHaveCSS('opacity', '1');
  await page.screenshot({ path: 'test-results/checkin-celebration-phase1.png', fullPage: false });

  await page.getByRole('button', { name: 'Saltar animación' }).click();
  await expect(celebration).toContainText('¡Has ganado una insignia!');
  await expect(celebration).toContainText('Catedral de Coro');
  await expect(celebration.locator('.celebration__bubble--two')).toHaveCSS('opacity', '1');
  await expect(celebration.locator('.celebration__actions')).toHaveCSS('opacity', '1');
  await expect(celebration.locator('.celebration__badge-image')).toHaveAttribute(
    'src',
    /images\/badges\/pois\/catedral-de-coro\.png$/,
  );
  await expect
    .poll(() =>
      celebration
        .locator('.celebration__badge-image')
        .evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0),
    )
    .toBe(true);

  await page.screenshot({ path: 'test-results/checkin-celebration.png', fullPage: false });
  await page.getByRole('button', { name: 'Seguir explorando' }).click();
  await expect(celebration).toBeHidden();

  const earnedBadge = page.locator('.checkin-logro').filter({ hasText: 'Catedral de Coro' });
  await expect(earnedBadge).toBeVisible();
  await expect(earnedBadge.locator('.checkin-logro__icono')).toHaveAttribute(
    'src',
    /images\/badges\/pois\/catedral-de-coro\.png$/,
  );
  await expect(page.locator('.checkin-chivito')).toContainText('Catedral de Coro');
  await page.getByRole('link', { name: 'Volver a la historia del lugar' }).click();
  await expect(page).toHaveURL(/\/lugares\/catedral-de-coro$/);
  await expect(page.locator('h1')).toContainText('Catedral de Coro');
  await expect(page.locator('.lugar-article__badge img')).toHaveAttribute(
    'src',
    /images\/badges\/pois\/catedral-de-coro\.png$/,
  );
});

test('la celebración de insignia se adapta a móvil', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  const { cathedral } = await configurarEntorno(request);
  const usuario = await crearUsuario(request);

  await login(page, usuario.email, usuario.password);
  await visitarLugar(page, cathedral);

  const celebration = page.getByRole('dialog', { name: /Felicidades/i });
  await expect(celebration).toBeVisible();
  await expect(page.getByRole('button', { name: 'Saltar animación' })).toBeVisible();
  await expect(celebration.locator('.celebration__bubble--one')).toHaveCSS('opacity', '1');

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  await page.screenshot({
    path: 'test-results/checkin-celebration-mobile-phase1.png',
    fullPage: false,
  });

  await page.getByRole('button', { name: 'Saltar animación' }).click();
  await expect(celebration.locator('.celebration__bubble--two')).toHaveCSS('opacity', '1');
  await expect(celebration.locator('.celebration__actions')).toHaveCSS('opacity', '1');
  await expect(celebration.locator('.celebration__badge-image')).toBeVisible();
  await page.screenshot({
    path: 'test-results/checkin-celebration-mobile-phase2.png',
    fullPage: false,
  });

  await page.getByRole('button', { name: 'Seguir explorando' }).click();
  await expect(celebration).toBeHidden();
});

test('check-in duplicado y fuera de radio rechazados', async ({ page, request }) => {
  const { cathedral, ventanas } = await configurarEntorno(request);
  const usuario = await crearUsuario(request);

  await login(page, usuario.email, usuario.password);
  await visitarLugar(page, cathedral);

  await abrirCheckIn(page, cathedral);
  await page.getByRole('button', { name: 'Registrar check-in' }).click();
  await expect(page.locator('.form-message--error')).toContainText(
    'Ya registraste un check-in en este punto de interés.',
  );
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await abrirCheckIn(page, ventanas);
  await page.context().setGeolocation({
    latitude: 0,
    longitude: 0,
    accuracy: 10,
  });
  await page.getByRole('button', { name: 'Registrar check-in' }).click();
  await expect(page.locator('.form-message--error')).toContainText(
    'demasiado lejos del punto de interés',
  );
});

test('catálogo muestra lugares y las URL heredadas de rutas vuelven al catálogo', async ({
  page,
}) => {
  await page.goto('/lugares');
  await expect(page.locator('h1')).toContainText('Explora los lugares de Coro');
  await expect(page.getByRole('heading', { name: 'Catedral de Coro', exact: true })).toBeVisible();

  await page.goto('/aventuras/una-ruta-antigua/progreso');
  await expect(page).toHaveURL(/\/lugares$/);
  await expect(page.locator('h1')).toContainText('Explora los lugares de Coro');
});

test('reimprimir el QR no invalida el código que ya está colocado', async ({ page, request }) => {
  const { cathedral } = await configurarEntorno(request);
  const headers = await adminHeaders(request);

  const first = await generarQr(request, headers, cathedral.locationId, 'svg');
  const second = await generarQr(request, headers, cathedral.locationId, 'png');

  expect(first.data.token).toBe(second.data.token);
  expect(first.data.tokenVersion).toBe(second.data.tokenVersion);

  const usuario = await crearUsuario(request);
  await login(page, usuario.email, usuario.password);
  await abrirCheckIn(page, { ...cathedral, token: first.data.token });
  await registrarCheckIn(page);
});

test('subir una foto del QR abre el check-in sin usar la cámara en vivo', async ({
  page,
  request,
}) => {
  const { cathedral } = await configurarEntorno(request);
  const headers = await adminHeaders(request);
  const respuesta = await request.post(
    `${BACKEND_URL}/api/admin/locations/${cathedral.locationId}/qr/rotate?format=png`,
    { headers },
  );
  expect(respuesta.ok(), 'QR PNG').toBeTruthy();
  const { data } = await respuesta.json();
  const buffer = Buffer.from(data.qrDataUrl.split(',')[1], 'base64');
  const usuario = await crearUsuario(request);

  await login(page, usuario.email, usuario.password);
  await page.goto('/checkin');
  await page.locator('#escaner-foto-input').setInputFiles({
    name: 'qr-catedral.png',
    mimeType: 'image/png',
    buffer,
  });

  await expect(page).toHaveURL(new RegExp(`/checkin/${cathedral.locationId}$`));
  await expect(page.locator('.checkin__token')).toContainText('QR verificado');
});

test('el admin reimprime el QR desde la ficha y la invalidación pide confirmación', async ({
  page,
  request,
}) => {
  const { cathedral } = await configurarEntorno(request);

  await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.goto(`/admin/locations/${cathedral.locationId}/qr`);

  await expect(page.getByRole('heading', { name: 'QR de check-in del lugar' })).toBeVisible();
  await expect(page.locator('.qr-preview img')).toBeVisible();
  await expect(page.locator('.form-success')).toContainText('Reimprimir o descargar no cambia');

  await page.getByRole('button', { name: 'Invalidar QR actual' }).click();
  await expect(page.locator('.qr-peligro__aviso')).toContainText(
    'todas las copias impresas dejarán de funcionar',
  );
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('button', { name: 'Invalidar QR actual' })).toBeVisible();
});
