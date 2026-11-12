import { test, expect } from '@playwright/test'

test.describe('Admin Notas Fiscais', () => {
  test('carrega página de notas fiscais', async ({ page }) => {
    await page.goto('/admin/fiscal-notes')
    await expect(page.getByText(/notas fiscais/i).first()).toBeVisible()
  })

  test('cria nota fiscal tipo Chave de Acesso via API e exibe na tabela', async ({ page }) => {
    const resp = await page.request.post('/api/fiscal-notes', {
      data: {
        type: 'ACCESS_KEY',
        accessKey: '12345678901234567890123456789012345678901234',
      },
    })
    expect(resp.ok()).toBeTruthy()

    await page.goto('/admin/fiscal-notes')
    await expect(page.getByText('12345678901234567890123456789012345678901234').first()).toBeVisible({
      timeout: 10000,
    })
  })

  test('cria nota fiscal tipo Nota Detalhada via API', async ({ page }) => {
    // CNPJ válido canônico (11.222.333/0001-81) — a validação rejeita dígitos
    // repetidos (ex.: 00.000.000/0000-00), então não pode ser usado aqui.
    const resp = await page.request.post('/api/fiscal-notes', {
      data: {
        type: 'DETAILED',
        cnpj: '11.222.333/0001-81',
        coo: '123456',
        amount: 1500.0,
      },
    })
    expect(resp.ok()).toBeTruthy()
    // A tabela exibe o CNPJ como está no banco (só dígitos, sem máscara).
    await page.goto('/admin/fiscal-notes')
    await expect(page.getByText('11222333000181').first()).toBeVisible({ timeout: 10000 })
  })

  test('valida chave de acesso com 44 dígitos via API', async ({ page }) => {
    const resp = await page.request.post('/api/fiscal-notes', {
      data: { type: 'ACCESS_KEY', accessKey: 'curta' },
    })
    expect(resp.status()).toBe(400)
    const body = await resp.json()
    expect(JSON.stringify(body)).toMatch(/44 dígitos/)
  })

  test('valida campos obrigatórios DETAILED via API', async ({ page }) => {
    const resp = await page.request.post('/api/fiscal-notes', {
      data: { type: 'DETAILED' },
    })
    expect(resp.status()).toBe(400)
  })

  test('deleta nota fiscal via API', async ({ page }) => {
    const createResp = await page.request.post('/api/fiscal-notes', {
      data: {
        type: 'ACCESS_KEY',
        accessKey: '99999999999999999999999999999999999999999999',
      },
    })
    expect(createResp.status()).toBe(201)
    const { id } = await createResp.json()

    const deleteResp = await page.request.delete(`/api/fiscal-notes/${id}`)
    expect(deleteResp.status()).toBe(204)
  })

  test('deleta nota fiscal via DeleteDialog', async ({ page }) => {
    await page.request.post('/api/fiscal-notes', {
      data: {
        type: 'ACCESS_KEY',
        accessKey: '88888888888888888888888888888888888888888888',
      },
    })

    await page.goto('/admin/fiscal-notes')
    const deleteButton = page.locator('tbody tr').first().locator('td:last-child button.text-destructive')
    await expect(deleteButton).toBeVisible({ timeout: 5000 })
    await deleteButton.click()
    await expect(page.getByRole('heading', { name: /excluir nota fiscal/i })).toBeVisible()
    await page.getByRole('button', { name: /excluir/i }).last().click()
    await expect(page.getByRole('heading', { name: /excluir nota fiscal/i })).not.toBeVisible({ timeout: 10000 })
  })
})
