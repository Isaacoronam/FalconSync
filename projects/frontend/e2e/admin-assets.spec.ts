import { Page, expect, test } from '@playwright/test';

const ADMIN_EMAIL = 'admin@e2e.local';
const ADMIN_PASSWORD = 'AdminE2E12345';

async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe('activos patrimoniales', () => {
  test.setTimeout(120_000);

  test('el admin edita la ficha técnica, conserva la versión y ve el historial', async ({
    page,
  }) => {
    const stamp = Date.now();
    const address = `Calle Zamora, Plaza Antillana E2E ${stamp}`;
    const reason = `Corrige la dirección de la Plaza Antillana según la ficha oficial ${stamp}.`;

    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.getByRole('link', { name: 'Admin', exact: true }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await page.getByRole('link', { name: 'Activos patrimoniales' }).click();
    await expect(page).toHaveURL(/\/admin\/activos$/);
    await expect(page.getByRole('heading', { name: 'Activos patrimoniales' })).toBeVisible();

    const row = page.locator('tr').filter({ hasText: 'Plaza Antillana' });
    await expect(row).toHaveCount(1);
    await row.getByRole('link', { name: 'Editar' }).click();
    await expect(page).toHaveURL(/\/admin\/activos\/[a-f0-9]{24}\/editar$/);
    await expect(page.getByRole('heading', { name: 'Editar activo patrimonial' })).toBeVisible();
    await expect(page.locator('#asset-name')).toHaveValue('Plaza Antillana');

    await page.locator('#asset-address').fill(address);
    await page.locator('#asset-change-reason').fill(reason);
    await page.getByRole('button', { name: 'Guardar nueva versión' }).click();

    await expect(page.getByText(/Activo actualizado a la versión \d+\./)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Historial de versiones' })).toBeVisible();
    await expect(page.getByText('Versión 1', { exact: true })).toBeVisible();
    await expect(page.getByText(reason)).toBeVisible();
    await expect(page.getByText(/Campos: Dirección/)).toBeVisible();

    await page.getByRole('link', { name: 'Volver al listado' }).click();
    await expect(page).toHaveURL(/\/admin\/activos$/);
    const updatedRow = page.locator('tr').filter({ hasText: address });
    await expect(updatedRow).toHaveCount(1);

    await page.reload();
    await expect(page.locator('tr').filter({ hasText: address })).toHaveCount(1);
  });
});
