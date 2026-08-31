import { expect, test } from '@playwright/test'

test('the app boots and sends the root straight into the training week', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/today$/)
})
