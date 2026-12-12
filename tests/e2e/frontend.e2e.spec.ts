import { test, expect } from '@playwright/test'

test.describe('Frontend', () => {
  test('головна відкривається і веде до каталогу', async ({ page }) => {
    await page.goto('http://localhost:3000')

    await expect(page).toHaveTitle(/Leopolis SV Auto/)
    await expect(page.locator('h1').first()).toBeVisible()

    await page.getByRole('link', { name: 'Авто в наявності' }).first().click()
    await expect(page).toHaveURL(/\/avto/)
    await expect(page.getByRole('heading', { level: 1, name: 'Авто в наявності' })).toBeVisible()
  })
})
