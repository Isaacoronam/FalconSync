import { Page, expect, test } from '@playwright/test';

const HISTORIAN1_EMAIL = 'historian@e2e.local';
const HISTORIAN2_EMAIL = 'historian2@e2e.local';
const HISTORIAN_PASSWORD = 'HistorianE2E123';

async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/$/);
}

async function logout(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page.getByRole('link', { name: 'Iniciar sesión' })).toBeVisible();
}

async function openArea(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Áreas', exact: true }).click();
  const menu = page.locator('#areas-menu');
  await expect(menu).toBeVisible();
  await menu.getByRole('link', { name, exact: true }).click();
}

test.describe('mesa editorial', () => {
  test.setTimeout(180_000);

  test('un historiador propone, otro revisa y la ficha pública se actualiza', async ({ page }) => {
    const stamp = Date.now();
    const story = `Historia editorial E2E ${stamp}.`;
    const summary = `Corrige la historia de la Casa del Sol con evidencia E2E ${stamp}.`;

    await login(page, HISTORIAN1_EMAIL, HISTORIAN_PASSWORD);
    await openArea(page, 'Contenido');
    await expect(page).toHaveURL(/\/contenido$/);
    await page.getByRole('link', { name: 'Nueva propuesta' }).click();
    await expect(page).toHaveURL(/\/contenido\/nuevo$/);

    await page.locator('#content-location').selectOption({ label: 'Casa del Sol' });
    await expect(page.locator('#content-story')).not.toHaveValue('');
    await page.locator('#content-story').fill(story);
    await page.locator('#content-summary').fill(summary);
    await page.getByRole('button', { name: 'Guardar y enviar a revisión' }).click();

    await expect(page).toHaveURL(/\/contenido\/[a-f0-9]{24}(?:\?.*)?$/);
    await expect(page.getByText('Propuesta enviada.')).toBeVisible();
    const proposalUrl = page.url().split('?')[0];
    await logout(page);

    // Otra persona con capacidad editorial revisa y aprueba.
    await login(page, HISTORIAN2_EMAIL, HISTORIAN_PASSWORD);
    await openArea(page, 'Contenido');
    await page.getByRole('tab', { name: 'Por revisar' }).click();

    const row = page.locator('tr').filter({ hasText: summary });
    await expect(row).toHaveCount(1);
    await row.getByRole('link', { name: 'Revisar' }).click();

    await expect(page).toHaveURL(proposalUrl);
    await expect(page.getByRole('heading', { name: 'Cambios propuestos' })).toBeVisible();
    await expect(
      page.locator('.content-diff').filter({ hasText: 'Historia del lugar' }),
    ).toContainText(story);

    await page.locator('#content-review-comment').fill('La fuente y la redacción son correctas.');
    await page.getByRole('button', { name: 'Aprobar y aplicar' }).click();

    await expect(page.getByText('Propuesta aprobada.')).toBeVisible();
    await expect(page.locator('.conservation-badge').first()).toContainText('Aprobada');
    await logout(page);

    // La ficha pública refleja el contenido aprobado.
    await page.goto('/lugares/casa-del-sol');
    await expect(page.getByText(story)).toBeVisible();
  });
});
