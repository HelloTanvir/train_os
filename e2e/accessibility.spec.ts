import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

/**
 * The pages a signed-out visitor can reach, checked against WCAG A and AA.
 *
 * Automated rules catch contrast, labelling and landmark problems, which is most of what
 * goes wrong and all of what regresses quietly. They cannot judge whether the copy makes
 * sense or whether the tab order is sane, which is why the sign-in spec tabs through the
 * form by hand as well.
 */
const PAGES = [
  { path: '/sign-in', name: 'sign in' },
  { path: '/sign-up', name: 'sign up' },
  { path: '/sign-in?reason=blocked', name: 'blocked notice' },
]

for (const page of PAGES) {
  test(`${page.name} has no accessibility violations`, async ({ page: browserPage }) => {
    await browserPage.goto(page.path)

    const results = await new AxeBuilder({ page: browserPage })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()

    expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([])
  })
}

test('every page has exactly one first-level heading', async ({ page }) => {
  for (const target of PAGES) {
    await page.goto(target.path)
    await expect(page.locator('h1')).toHaveCount(1)
  }
})

test('the focus ring is visible on the primary action', async ({ page }) => {
  await page.goto('/sign-in')
  await page.getByRole('button', { name: 'Sign in' }).focus()

  const outlineWidth = await page
    .getByRole('button', { name: 'Sign in' })
    .evaluate((element) => getComputedStyle(element).outlineWidth)

  expect(parseFloat(outlineWidth)).toBeGreaterThan(0)
})
