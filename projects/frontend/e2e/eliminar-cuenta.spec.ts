import { expect, test } from '@playwright/test';
import { BACKEND_URL, registerVerifiedUser } from './helpers/registration';

const PASSWORD = 'EliminarE2E123';

test('elimina la cuenta con contraseña y libera el correo', async ({ page, request }) => {
  const email = `eliminar-${Date.now()}@example.com`;

  await registerVerifiedUser(request, {
    name: 'Eliminar',
    surname: 'Cuenta',
    email,
    password: PASSWORD,
  });

  await page.goto('/login');
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/perfil');
  await page.getByRole('link', { name: 'Eliminar mi cuenta' }).click();
  await expect(page).toHaveURL(/\/eliminar-cuenta$/);

  await page.locator('#delete-account-password').fill('Incorrecta123');
  await page.locator('#delete-account-confirmation').fill('ELIMINAR');
  await page.locator('#delete-account-understand').check();
  await page.getByRole('button', { name: 'Eliminar mi cuenta' }).click();

  await expect(page.getByRole('alert')).toContainText(
    'La contraseña actual no es correcta',
  );
  await expect(page).toHaveURL(/\/eliminar-cuenta$/);

  await page.locator('#delete-account-password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Eliminar mi cuenta' }).click();

  await expect(page.locator('#delete-account-title')).toContainText(
    'Cuenta eliminada',
  );
  await expect(page.getByRole('status')).toContainText(
    'Tu cuenta y su contenido personal fueron eliminados',
  );

  const reRegistered = await request.post(`${BACKEND_URL}/api/auth/register`, {
    data: {
      name: 'Nueva',
      surname: 'Cuenta',
      email,
      password: PASSWORD,
    },
  });

  expect(reRegistered.status(), 'el correo debe quedar libre').toBe(201);
});
