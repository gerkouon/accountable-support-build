import { expect, test } from '@playwright/test'

test('a solved ticket can be rated, and the rating shows in the list', async ({ page }) => {
  await page.goto('/?status=solved&sort=rating&order=asc')
  // Unrated tickets sort last and offer their satisfaction page.
  const link = page.getByRole('link', { name: 'Rating page' }).first()
  const number = await page.getByRole('row').filter({ has: link }).first().getByRole('cell').first().innerText()
  await link.click()

  await page.getByRole('radio', { name: /Very good/ }).check()
  await page.getByLabel('Comment (optional)').fill('Quick fix, thank you.')
  await page.getByRole('button', { name: 'Send rating' }).click()
  await expect(page.getByRole('status')).toContainText('5 out of 5')
  await page.reload()
  await expect(page.getByRole('status')).toContainText('5 out of 5')

  await page.goto('/?status=solved')
  const row = page.getByRole('row').filter({ hasText: number })
  await expect(row.getByRole('img', { name: 'Rated 5 out of 5' })).toBeVisible()
  await expect(row).toContainText('Quick fix, thank you.')

  await row.getByRole('cell').nth(1).getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'Customer rating' })).toBeVisible()
  await expect(page.getByText('Quick fix, thank you.')).toBeVisible()
})
