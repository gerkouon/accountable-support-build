import { expect, test } from '@playwright/test'

test('writes, finds and edits an article that is still there after a refresh', async ({ page }) => {
  await page.goto('/knowledge')
  await page.getByRole('link', { name: 'New article' }).click()
  await page.getByLabel('Title').fill('Restarting the card reader')
  await page.getByRole('combobox', { name: 'Category' }).fill('Payments')
  await page.getByLabel('Article').fill('Hold the side button until the light goes out.')
  await page.getByRole('button', { name: 'Save article' }).click()
  await expect(page.getByRole('status')).toHaveText('Article saved.')

  await page.getByRole('link', { name: 'Edit' }).click()
  await page.getByLabel('Title').fill('Restarting a frozen card reader')
  await page.getByRole('button', { name: 'Save article' }).click()
  await expect(page.getByRole('status')).toHaveText('Article saved.')

  await page.getByRole('link', { name: 'Back to the knowledge base' }).click()
  await page.getByLabel('Search').fill('light goes out')
  await page.reload()
  await page.getByRole('link', { name: /Restarting a frozen card reader/ }).click()
  await expect(page.getByRole('heading', { name: '0 linked tickets' })).toBeVisible()
})
