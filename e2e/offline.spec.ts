import { expect, test, type Page } from '@playwright/test'

/**
 * The service worker itself, signed out: these tests have no Supabase, so a stand-in copy takes
 * the place of a signed-in page. What goes into a real copy is covered in copies.test.ts.
 */
test.describe('with no signal', () => {
  test.beforeEach(async ({ page }) => {
    // Any page of the origin will do, except sign-in: opening that deletes the copies.
    await page.goto('/sw.js')
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready
    })
  })

  const keep = (page: Page, path: string) =>
    page.evaluate(async (key) => {
      const cache = await caches.open('ledger-pages')
      const headers = { 'Content-Type': 'text/html' }
      await cache.put(key, new Response(`<h1>Copy of ${key}</h1>`, { headers }))
    }, path)

  test('opens Today from the phone, from the home page too', async ({ page, context }) => {
    await keep(page, '/today')
    await context.setOffline(true)

    await page.goto('/today')
    await expect(page.getByRole('heading', { name: 'Copy of /today' })).toBeVisible()
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Copy of /today' })).toBeVisible()
  })

  test('a screen that is not kept leads back to the open session', async ({ page, context }) => {
    await keep(page, '/today')
    await keep(page, '/session/abc')
    await context.setOffline(true)

    await page.goto('/library')
    await expect(page.getByRole('heading', { name: 'This screen needs signal' })).toBeVisible()
    await page.getByRole('link', { name: 'Back to your session' }).click()
    await expect(page.getByRole('heading', { name: 'Copy of /session/abc' })).toBeVisible()
  })

  test('the network wins over a copy when it answers', async ({ page }) => {
    await keep(page, '/today')
    await page.goto('/today')
    await expect(page).toHaveURL(/\/sign-in$/)
  })

  test('reaching the sign-in page deletes the copies', async ({ page }) => {
    await keep(page, '/today')
    await page.goto('/sign-in')
    await expect.poll(() => page.evaluate(() => caches.keys())).toEqual([])
  })
})
