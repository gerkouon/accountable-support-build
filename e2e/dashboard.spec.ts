import { expect, test } from '@playwright/test'

test('charts the sample tickets on the dashboard', async ({ page }) => {
  await page.goto('/dashboard')
  for (const title of [
    'Ticket volume by week',
    'Median time to first reply',
    'Median time to solve',
    'SLA breaches by priority',
    'Satisfaction score over time',
  ]) {
    const chart = page.getByRole('region', { name: title })
    await expect(chart.locator('.recharts-line-curve, .recharts-rectangle').first()).toBeVisible()
  }
})
