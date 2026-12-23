import { expect, test } from '@playwright/test'

test('replies to a ticket and solves it, and it is all still there after a refresh', async ({
  page,
}) => {
  await page.goto('/?status=new')
  await page.locator('tbody .subject a').first().click()
  const conversation = page.getByRole('region', { name: 'Conversation' })
  const assignee = page.getByRole('combobox', { name: 'Assignee' })
  await assignee.selectOption({ index: 1 })
  await expect(assignee).toBeEnabled()

  await expect(page.getByRole('heading', { name: 'SLA targets' })).toBeVisible()

  await page.getByRole('textbox').fill('We are looking into it now.')
  await page.getByRole('button', { name: 'Add reply' }).click()
  await expect(conversation.getByText('We are looking into it now.')).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Status' })).toHaveValue('open')
  await page.getByRole('combobox', { name: 'Status' }).selectOption('solved')
  await expect(conversation.getByText('Status changed from Open to Solved')).toBeVisible()

  await page.reload()
  await expect(conversation.getByText('We are looking into it now.')).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Status' })).toHaveValue('solved')

  await page.getByRole('link', { name: '← Tickets' }).click()
  await expect(page).toHaveURL(/\?status=new$/)
})
