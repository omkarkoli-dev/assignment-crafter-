import { test, expect } from '@playwright/test';

test('paste sample assignment, format, edit, and open export dialog', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'AssignCraft' })).toBeVisible();

  await page.getByRole('button', { name: 'Load sample assignment' }).click();
  await page.getByRole('button', { name: 'Format →' }).click();

  await expect(page).toHaveURL(/\/editor\//);
  await expect(page.getByRole('button', { name: 'Export' })).toBeVisible();

  await page.getByRole('button', { name: 'Export' }).click();
  await expect(page.getByRole('dialog', { name: 'Export Assignment' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download DOCX' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeVisible();
});
