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

test.describe('reportes histórico-documentales', () => {
  test.setTimeout(240_000);

  test('un historiador reporta, otro acepta y la propuesta aprobada resuelve el reporte', async ({
    page,
  }) => {
    const stamp = Date.now();
    const reportTitle = `Fecha documental E2E ${stamp}`;
    const reportDescription =
      'La fecha publicada no coincide con la fuente citada en la ficha y requiere contraste.';
    const story = `Historia documental E2E ${stamp}.`;
    const summary = `Corrige la historia de la Casa del Sol tras el reporte documental ${stamp}.`;

    await login(page, HISTORIAN1_EMAIL, HISTORIAN_PASSWORD);
    await page.goto('/contenido/reportes');
    await page.getByRole('button', { name: 'Nuevo reporte' }).click();
    await page.locator('#report-location').selectOption({ label: 'Casa del Sol' });
    await page.locator('#report-category').selectOption('date');
    await page.locator('#report-priority').selectOption('high');
    await page.locator('#report-title').fill(reportTitle);
    await page.locator('#report-description').fill(reportDescription);
    await page
      .locator('#report-sources')
      .fill(`Fuente E2E | https://example.org/reporte-documental-${stamp}`);
    await page.getByRole('button', { name: 'Crear reporte' }).click();

    await expect(page.getByText(`Reporte «${reportTitle}» creado.`)).toBeVisible();
    const row = page.locator('tr').filter({ hasText: reportTitle });
    await expect(row).toHaveCount(1);
    await row.getByRole('link', { name: 'Abrir' }).click();
    await expect(page).toHaveURL(/\/contenido\/reportes\/[a-f0-9]{24}$/);
    const reportUrl = page.url();
    await expect(page.getByRole('heading', { name: reportTitle })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Revisar reporte' })).toHaveCount(0);
    await logout(page);

    // Otro historiador revisa y acepta el reporte.
    await login(page, HISTORIAN2_EMAIL, HISTORIAN_PASSWORD);
    await page.goto('/contenido/reportes');
    await page.getByRole('tab', { name: 'Por revisar' }).click();
    const reviewRow = page.locator('tr').filter({ hasText: reportTitle });
    await expect(reviewRow).toHaveCount(1);
    await reviewRow.getByRole('link', { name: 'Revisar' }).click();
    await expect(page).toHaveURL(reportUrl);
    await page.getByRole('button', { name: 'Revisar reporte' }).click();
    await page
      .locator('#report-review-comment')
      .fill('La fuente aportada permite corregir la fecha de la ficha.');
    await page.getByRole('button', { name: 'Aceptar reporte' }).click();
    await expect(page.getByText('Reporte aceptado.')).toBeVisible();
    await logout(page);

    // La autora prepara la propuesta editorial desde el reporte aceptado.
    await login(page, HISTORIAN1_EMAIL, HISTORIAN_PASSWORD);
    await page.goto(reportUrl);
    await page.getByRole('link', { name: 'Crear propuesta editorial' }).click();
    await expect(page).toHaveURL(/\/contenido\/nuevo\?reporte=[a-f0-9]{24}$/);
    await expect(page.getByRole('heading', { name: 'Reporte documental vinculado' })).toBeVisible();
    await expect(page.locator('#content-story')).not.toHaveValue('');
    await page.locator('#content-story').fill(story);
    await page.locator('#content-summary').fill(summary);
    await page.getByRole('button', { name: 'Guardar y enviar a revisión' }).click();

    await expect(page).toHaveURL(/\/contenido\/[a-f0-9]{24}(?:\?.*)?$/);
    await expect(page.getByText('Propuesta enviada.')).toBeVisible();
    const proposalUrl = page.url().split('?')[0];
    await logout(page);

    // El segundo historiador aprueba la propuesta y el reporte se resuelve.
    await login(page, HISTORIAN2_EMAIL, HISTORIAN_PASSWORD);
    await page.goto('/contenido');
    await page.getByRole('tab', { name: 'Por revisar' }).click();
    const proposalRow = page.locator('tr').filter({ hasText: summary });
    await expect(proposalRow).toHaveCount(1);
    await proposalRow.getByRole('link', { name: 'Revisar' }).click();
    await expect(page).toHaveURL(proposalUrl);
    await page
      .locator('#content-review-comment')
      .fill('La corrección cita la fuente del reporte y mantiene la ficha coherente.');
    await page.getByRole('button', { name: 'Aprobar y aplicar' }).click();
    await expect(page.getByText('Propuesta aprobada.')).toBeVisible();
    await logout(page);

    // La ficha pública y el reporte reflejan el cierre del circuito.
    await page.goto('/lugares/casa-del-sol');
    await expect(page.getByText(story)).toBeVisible();

    await login(page, HISTORIAN1_EMAIL, HISTORIAN_PASSWORD);
    await page.goto(reportUrl);
    await expect(page.locator('.conservation-badge').first()).toContainText('Resuelto');
    await expect(
      page.getByText('Este reporte quedó resuelto al aprobarse la propuesta editorial vinculada.'),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Abrir propuesta' })).toBeVisible();
    await logout(page);
  });
});
