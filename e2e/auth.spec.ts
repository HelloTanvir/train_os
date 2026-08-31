import { expect, test } from '@playwright/test'

test.describe('signed out', () => {
  test('is sent to sign-in from anywhere in the app', async ({ page }) => {
    await page.goto('/today')
    await expect(page).toHaveURL(/\/sign-in$/)
  })

  test('the sign-in screen is labelled and reachable by keyboard', async ({ page }) => {
    await page.goto('/sign-in')

    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
    await expect(page.getByLabel('Email')).toBeVisible()
    await expect(page.getByLabel('Password')).toBeVisible()

    await page.getByLabel('Email').focus()
    await page.keyboard.press('Tab')
    await expect(page.getByLabel('Password')).toBeFocused()
  })

  test('rejects an address that is not an email, in the app’s own words', async ({ page }) => {
    await page.goto('/sign-in')
    await page.getByLabel('Email').fill('not-an-email')
    await page.getByLabel('Password').fill('longenoughpassword')
    await page.getByRole('button', { name: 'Sign in' }).click()

    await expect(page.getByText("That doesn't look like an email address.")).toBeVisible()
  })

  test('rejects a password under eight characters', async ({ page }) => {
    await page.goto('/sign-in')
    await page.getByLabel('Email').fill('lifter@example.com')
    await page.getByLabel('Password').fill('short')
    await page.getByRole('button', { name: 'Sign in' }).click()

    await expect(page.getByText('Password needs at least 8 characters.')).toBeVisible()
  })

  test('swaps between sign-in and sign-up', async ({ page }) => {
    await page.goto('/sign-in')
    await page.getByRole('link', { name: 'Create one' }).click()

    await expect(page).toHaveURL(/\/sign-up$/)
    await expect(page.getByRole('heading', { name: 'Set up your account' })).toBeVisible()
    await expect(page.getByLabel('Name')).toBeVisible()

    await page.getByRole('link', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(/\/sign-in$/)
  })

  test('a blocked account is told why, and told its history is intact', async ({ page }) => {
    await page.goto('/sign-in?reason=blocked')
    await expect(page.getByText(/This account has been blocked/)).toBeVisible()
    await expect(page.getByText(/history is intact/)).toBeVisible()
  })
})
