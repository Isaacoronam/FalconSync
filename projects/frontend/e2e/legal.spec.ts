import { expect, test } from '@playwright/test';
import { BACKEND_URL, readVerificationToken } from './helpers/registration';

const PASSWORD = 'LegalE2E12345';

test('publica los documentos legales y navega entre ellos sin recargar', async ({ page }) => {
  await page.goto('/legal/terminos');

  await expect(page.locator('#legal-title')).toContainText('Términos y Condiciones');
  await expect(page.locator('.legal-paper__meta')).toContainText('1.0.0');
  await expect(page.getByRole('heading', { name: '5. Uso aceptable' })).toBeVisible();
  await expect(page.locator('.legal-paper__footer')).toContainText('falconsyncgroup@gmail.com');

  const footer = page.locator('.site-footer__legal');
  await footer.getByRole('link', { name: 'Privacidad', exact: true }).click();

  await expect(page).toHaveURL(/\/legal\/privacidad$/);
  await expect(page.locator('#legal-title')).toContainText('Política de Privacidad');
  await expect(page.getByRole('heading', { name: '2. Datos que recopilamos' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '10. Tus derechos' })).toBeVisible();

  const legalNav = page.locator('.legal-nav');
  await legalNav.getByRole('link', { name: 'Política de Cookies', exact: true }).click();

  await expect(page).toHaveURL(/\/legal\/cookies$/);
  await expect(page.locator('#legal-title')).toContainText('Política de Cookies');
  await expect(page.locator('body')).toContainText('falconsync_refresh');

  await footer.getByRole('link', { name: 'Reembolsos', exact: true }).click();

  await expect(page).toHaveURL(/\/legal\/reembolsos$/);
  await expect(page.locator('#legal-title')).toContainText('Política de Reembolsos');
  await expect(page.getByRole('heading', { name: '1. Servicio gratuito' })).toBeVisible();
  await expect(
    legalNav.getByRole('link', { name: 'Política de Reembolsos', exact: true }),
  ).toHaveAttribute('aria-current', 'page');

  await legalNav.getByRole('link', { name: 'Aviso legal', exact: true }).click();

  await expect(page).toHaveURL(/\/legal\/aviso-legal$/);
  await expect(page.locator('#legal-title')).toContainText('Aviso legal');

  await page.goBack();
  await expect(page).toHaveURL(/\/legal\/reembolsos$/);
  await expect(page.locator('#legal-title')).toContainText('Política de Reembolsos');
});

test('la verificación exige dos casillas separadas y activa la cuenta', async ({
  page,
  request,
}) => {
  const email = `legal-consent-${Date.now()}@example.com`;
  const registered = await request.post(`${BACKEND_URL}/api/auth/register`, {
    data: {
      name: 'Consentimiento',
      surname: 'Legal',
      email,
      password: PASSWORD,
    },
  });

  expect(registered.status()).toBe(201);

  const token = await readVerificationToken(email);
  await page.goto(`/verificar-correo?token=${encodeURIComponent(token)}`);

  await expect(page.locator('#verify-title')).toContainText('Correo verificado');
  await expect(page).toHaveURL(/\/verificar-correo$/);

  const terms = page.locator('#consent-terms');
  const privacy = page.locator('#consent-privacy');
  const submit = page.getByRole('button', { name: 'Aceptar y activar mi cuenta' });

  await expect(terms).not.toBeChecked();
  await expect(privacy).not.toBeChecked();
  await expect(submit).toBeDisabled();

  await terms.check();
  await expect(submit).toBeDisabled();

  await privacy.check();
  await expect(submit).toBeEnabled();
  await submit.click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.site-nav__user')).toContainText('Consentimiento Legal');
});

test('un enlace de verificación usado no se puede reutilizar', async ({ page, request }) => {
  const email = `legal-replay-${Date.now()}@example.com`;
  const registered = await request.post(`${BACKEND_URL}/api/auth/register`, {
    data: {
      name: 'Replay',
      surname: 'Legal',
      email,
      password: PASSWORD,
    },
  });

  expect(registered.status()).toBe(201);

  const token = await readVerificationToken(email);
  await page.goto(`/verificar-correo?token=${encodeURIComponent(token)}`);
  await expect(page.locator('#verify-title')).toContainText('Correo verificado');

  await page.goto(`/verificar-correo?token=${encodeURIComponent(token)}`);
  await expect(page.locator('#verify-title')).toContainText('No pudimos verificar');
  await expect(page.locator('.form-error')).toContainText('no es válido o ha expirado');
});
