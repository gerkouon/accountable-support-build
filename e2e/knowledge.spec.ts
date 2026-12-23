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

test('links an article to a ticket, and the article shows the ticket', async ({ page }) => {
  await page.goto('/tickets/1001')
  const panel = page.getByRole('region', { name: 'Articles' })
  await panel.getByLabel('Find an article to link').fill('restoring a file from backup')
  const link = panel.getByRole('button', { name: 'Link Restoring a file from backup' })
  const unlink = panel.getByRole('button', { name: 'Unlink Restoring a file from backup' })
  // The sample data may have linked it already.
  await expect(link.or(unlink).first()).toBeVisible()
  if (await link.isVisible()) await link.click()

  await page.reload()
  await expect(unlink).toBeVisible()
  await panel.getByRole('link', { name: 'Restoring a file from backup' }).click()
  await expect(page.getByRole('cell', { name: '#1001' })).toBeVisible()
})
