import { expect, test } from '@playwright/test'

test('lands on the ticket list with sample data', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Tickets' })).toBeVisible()
  await expect(page.getByText('Showing 150 of 150 tickets')).toBeVisible()
})

test('adds a ticket that is still there after a refresh', async ({ page }) => {
  const subject = 'Till drawer will not open'
  await page.goto('/')
  await page.getByRole('link', { name: 'New ticket' }).click()
  await page.getByRole('combobox', { name: 'Customer' }).selectOption({ label: 'Sam Carter, Harbor & Pine' })
  await page.getByLabel('Subject').fill(subject)
  await page.getByLabel('What the customer said').fill('It has been stuck since lunch.')
  await page.getByRole('button', { name: 'Add ticket' }).click()
  await expect(page.getByRole('status')).toContainText('added')

  await page.reload()
  await page.getByLabel('Search').fill('till drawer')
  await page.getByLabel('Status').selectOption('new')
  await expect(page.getByRole('cell', { name: subject })).toBeVisible()
  await expect(page.getByText('Showing 1 of 151 tickets')).toBeVisible()
})
