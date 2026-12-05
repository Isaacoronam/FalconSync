import { expect, test } from '@playwright/test';

test('la SPA carga sin violaciones de CSP', async ({ page }) => {
  const violations: string[] = [];

  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      /Content Security Policy|inline event handler|Refused to/i.test(
        message.text(),
      )
    ) {
      violations.push(message.text());
    }
  });

  await page.goto('/');
  await expect(page).toHaveTitle(/FalconSync/i);
  await page.waitForTimeout(1_500);

  expect(violations).toEqual([]);
});
