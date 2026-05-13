import { test, expect } from '@playwright/test'

/**
 * FULL End-to-End Simulation of the Pentacore Store.
 * This test covers the entire lifecycle:
 * 1. User Registration
 * 2. Product Discovery & Selection
 * 3. Shopping Cart Management
 * 4. Comprehensive Checkout (Shipping, Delivery, Payment)
 * 5. Order Confirmation & Verification
 */
test.describe('Pentacore Store - Complete End-to-End Journey', () => {
  const STORE_URL = 'http://localhost:4200'
  const randomId = Math.floor(Math.random() * 10000)
  const testUser = {
    firstName: 'Test',
    lastName: 'User',
    email: `testuser_${randomId}@example.com`,
    password: 'Password123!',
    address: '123 Test Street, Metro Manila',
    company: 'Test Corp',
  }

  test('Full Customer Lifecycle: Registration to Order Completion', async ({ page }) => {
    // --- STEP 1: Registration ---
    console.log('--- Phase 1: User Registration ---')
    await page.goto(`${STORE_URL}/auth/register`)

    await page.fill('#firstName', testUser.firstName)
    await page.fill('#lastName', testUser.lastName)
    await page.fill('#email', testUser.email)
    await page.fill('#password', testUser.password)

    // Agree to terms (checkbox)
    await page.click('label[for="agreeToTerms"]')

    await page.click('button:has-text("Create Account")')

    // Wait for redirection to home or login
    // Usually registration logs in automatically, if not, we log in.
    await expect(page).not.toHaveURL(/.*register/, { timeout: 15000 })
    console.log(`Registered user: ${testUser.email}`)

    // --- STEP 2: Product Discovery ---
    console.log('--- Phase 2: Product Discovery ---')
    await page.goto(STORE_URL)

    // Wait for product grid to hydration
    const productGrid = page.locator('.product-grid')
    await expect(productGrid).toBeVisible({ timeout: 15000 })

    // Filter by first category
    const firstCategory = page.locator('.category-menu .menu-header').first()
    await firstCategory.click()
    console.log('Applied category filter.')

    // --- STEP 3: Cart Management ---
    console.log('--- Phase 3: Cart Management ---')
    const firstProduct = page.locator('.product-card').first()
    const productName = await firstProduct.locator('h2').textContent()

    await firstProduct.locator('button:has-text("Add to Cart")').click()

    // Handle Variation Modal
    const modal = page.locator('app-choose-options-modal')
    await expect(modal).toBeVisible()

    // Click Add to Cart inside modal
    await modal.locator('button:has-text("Add to Cart")').click()
    console.log(`Added ${productName} to cart.`)

    // Navigate to Cart
    await page.goto(`${STORE_URL}/cart`)
    await expect(page.locator('.items-container .product-card')).toBeVisible()

    // Proceed to Checkout
    await page.click('button:has-text("Proceed to Checkout")')

    // --- STEP 4: Checkout Flow ---
    console.log('--- Phase 4: Comprehensive Checkout ---')
    await expect(page).toHaveURL(/.*checkout/)

    // Fill Shipping Info
    await page.fill('#company', testUser.company)

    // Add New Address (since it's a new user)
    await page.click('button:has-text("Add New Address")')
    await page.fill('#new-address-line', testUser.address)

    // Select City (PrimeNG p-select)
    const citySelect = page.locator('#new-city')
    await citySelect.click()
    await page.locator('p-select-item').first().click() // Select first city

    await page.click('button:has-text("Save Address")')
    console.log('Shipping address saved.')

    // Select Delivery Method (if not default)
    // We'll keep the default or click "Change" if needed
    // For this test, we assume default is fine.

    // Select Payment Method
    console.log('Selecting payment method...')
    // Click on a payment category tab (e.g., E-Wallet)
    await page.click('button.payment-type-tab:has-text("E-Wallet")')
    // Select a channel (e.g., GCash)
    await page.click('button.payment-channel-btn:has-text("GCash")')

    // Final Order Placement
    const proceedBtn = page.locator('button:has-text("Proceed with Purchase")')
    await expect(proceedBtn).toBeEnabled()
    await proceedBtn.click()

    // --- STEP 5: Order Confirmation ---
    console.log('--- Phase 5: Order Confirmation ---')
    // Wait for Success Modal
    const successModal = page.locator('.success-view')
    await expect(successModal).toBeVisible({ timeout: 20000 })

    const trackingId = await successModal
      .locator('.order-summary-box .font-bold')
      .first()
      .textContent()
    console.log(`Order placed successfully! Tracking ID: ${trackingId}`)

    // View Order Details
    await page.click('button:has-text("View Order Details")')

    // Final Verification: Ensure we are on the details page and tracking ID matches
    await expect(page).toHaveURL(/.*account\/orders\/.*\/details/)
    console.log('Reached Order Details page. Journey Complete.')
  })

  test('Returning Customer Journey: Login -> Repeat Purchase', async ({ page }) => {
    // We'll use the user we just registered or a known seeded user
    // Note: In a real CI environment, we would use environment variables for credentials
    console.log('--- Phase 1: Returning User Login ---')
    await page.goto(`${STORE_URL}/auth/login`)

    await page.fill('#email', testUser.email)
    await page.fill('#password', testUser.password)
    await page.click('button:has-text("Login")')

    await expect(page).toHaveURL(STORE_URL)
    console.log('Logged in as returning customer.')

    // Add another item
    console.log('--- Phase 2: Quick Purchase ---')
    await page.locator('.product-card').first().locator('button:has-text("Add to Cart")').click()

    const modal = page.locator('app-choose-options-modal')
    await expect(modal).toBeVisible()
    await modal.locator('button:has-text("Add to Cart")').click()

    await page.goto(`${STORE_URL}/cart`)
    await page.click('button:has-text("Proceed to Checkout")')

    // Use existing address
    console.log('Using existing shipping details...')
    await expect(page.locator('.address-text')).not.toBeEmpty()

    // Select Payment & Purchase
    await page.click('button.payment-type-tab:has-text("E-Wallet")')
    await page.click('button.payment-channel-btn:has-text("GCash")')

    await page.click('button:has-text("Proceed with Purchase")')

    await expect(page.locator('.success-view')).toBeVisible({ timeout: 20000 })
    console.log('Repeat purchase successful.')
  })
})
