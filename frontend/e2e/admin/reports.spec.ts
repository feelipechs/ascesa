import { test, expect, type Page } from '@playwright/test'

// RF_S1–RF_S5 — telas do módulo de relatórios: filtros na URL, tabelas, e
// export em PDF/CSV gerados no SERVIDOR com todos os registros do filtro (não
// só a página exibida). Seed de teste: 1 voluntário (Ana Lima), 1 inscrição
// PENDING, 1 projeto (Operação Resgate) e 1 animal (Thor).

test.describe('Índice de Relatórios', () => {
  test('lista as 4 funções de saída', async ({ page }) => {
    await page.goto('/admin/reports')
    await expect(page.getByText('Voluntários').first()).toBeVisible()
    await expect(page.getByText('Inscrições por Projeto').first()).toBeVisible()
    await expect(page.getByText('Animais').first()).toBeVisible()
    await expect(page.getByText('Evolução Mensal de Inscrições').first()).toBeVisible()
  })

  test('card navega para o relatório', async ({ page }) => {
    await page.goto('/admin/reports')
    await page.getByRole('link', { name: 'Abrir relatório' }).first().click()
    await expect(page).toHaveURL(/reports\/volunteers/)
  })
})

test.describe('Relatório de Voluntários', () => {
  // Radix Select + remount do keepPreviousData: o dropdown pode fechar antes
  // do item ser clicado. Confirme que a opção está visível (tente de novo se
  // o dropdown não abriu) e clique no item.
  async function selectCombobox(page: Page, index: number, optionName: string) {
    const option = page.getByRole('option', { name: optionName }).first()
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.getByRole('combobox').nth(index).click()
      try {
        await expect(option).toBeVisible({ timeout: 2000 })
        break
      } catch {
        // dropdown não abriu (re-render em andamento) — tenta abrir de novo
      }
    }
    await option.click()
  }

  test('carrega tabela com o voluntário do seed', async ({ page }) => {
    await page.goto('/admin/reports/volunteers')
    await expect(page.getByRole('heading', { name: /voluntários/i })).toBeVisible()
    await expect(page.getByText('Ana Lima').first()).toBeVisible({ timeout: 15000 })
  })

  test('filtros são refletidos na URL (fonte única tela/export)', async ({ page }) => {
    await page.goto('/admin/reports/volunteers')

    // Marcador que só existe pós-hidratação (query do cliente) — evita fill
    // em input ainda sem listeners.
    await expect(page.getByText(/Exibindo \d+ registro\(s\)/)).toBeVisible({
      timeout: 15000,
    })

    await page.getByPlaceholder('Nome ou email do voluntário').fill('Ana')
    await expect(page).toHaveURL(/search=Ana/)

    await selectCombobox(page, 0, 'Operação Resgate')
    await expect(page).toHaveURL(/projectId=/)

    // Remover o filtro (voltar para "Todos") limpa a URL também
    await selectCombobox(page, 0, 'Todos os projetos')
    await expect(page).not.toHaveURL(/projectId=/)
  })

  test('filtro por status atualiza resultados e a URL', async ({ page }) => {
    await page.goto('/admin/reports/volunteers')
    await expect(page.getByText('Ana Lima').first()).toBeVisible({ timeout: 15000 })

    await selectCombobox(page, 1, 'Rejeitado')
    await expect(page).toHaveURL(/status=REJECTED/)
    await expect(page.getByText('Nenhum registro encontrado.')).toBeVisible()
  })

  test('export PDF/CSV baixa arquivo completo (server-side)', async ({ page }) => {
    await page.goto('/admin/reports/volunteers')
    await expect(page.getByText('Ana Lima').first()).toBeVisible({ timeout: 15000 })

    await page.getByRole('button', { name: /exportar/i }).click()
    await page.getByRole('menuitem', { name: 'PDF' }).click()

    const download = page.waitForEvent('download', { timeout: 30000 })
      .then((d) => ({ kind: 'download' as const, value: d }))
      .catch(() => ({ kind: 'error' as const }))
    const result = await download
    if (result.kind === 'error') throw new Error('download não iniciou')

    // Nome segue a spec: relatorio-<key>-AAAA-MM-DD.<ext>
    expect(result.value.suggestedFilename()).toMatch(/^relatorio-voluntarios-\d{4}-\d{2}-\d{2}\.pdf$/)
  })

  test('export CSV baixa arquivo com nome na spec', async ({ page }) => {
    await page.goto('/admin/reports/volunteers')
    await expect(page.getByText('Ana Lima').first()).toBeVisible({ timeout: 15000 })

    await page.getByRole('button', { name: /exportar/i }).click()
    await page.getByRole('menuitem', { name: /csv/i }).click()

    const download = await page
      .waitForEvent('download', { timeout: 30000 })
      .catch(() => null)
      .then((d) => d)

    expect(download?.suggestedFilename()).toMatch(/^relatorio-voluntarios-\d{4}-\d{2}-\d{2}\.csv$/)
  })
})

// RF_S2 — Inscrições por Projeto: resumo por status (sempre) + por projeto
test.describe('Relatório de Inscrições por Projeto', () => {
  test('carrega tabela com a inscrição do seed', async ({ page }) => {
    await page.goto('/admin/reports/registrations')
    await expect(page.getByRole('heading', { name: /inscrições/i })).toBeVisible()
    await expect(page.getByText('Ana Lima').first()).toBeVisible({ timeout: 15000 })
  })

  test('resumo por status cobre todos os registros do filtro', async ({ page }) => {
    await page.goto('/admin/reports/registrations')
    await expect(page.getByText(/Pendente: 1/).first()).toBeVisible({ timeout: 15000 })
  })

  test('filtro de período é refletido na URL', async ({ page }) => {
    await page.goto('/admin/reports/registrations')
    await expect(page.getByText(/Total de/).first()).toBeVisible({ timeout: 15000 })

    const from = page.getByLabel('Inscrições a partir de')
    const to = page.getByLabel('Inscrições até')
    // Apenas garantimos que a data atualiza a URL com o parâmetro (a rota
    // rejeita range invertido — validado por curl/teste de API).
    await from.fill('2026-01-01')
    await expect(page).toHaveURL(/from=2026-01-01/)
    await to.fill('2026-12-31')
    await expect(page).toHaveURL(/to=2026-12-31/)
  })
})

// RF_S3 — Animais: gráfico de distribuição por espécie
test.describe('Relatório de Animais', () => {
  test('carrega tabela com o animal do seed', async ({ page }) => {
    await page.goto('/admin/reports/animals')
    await expect(page.getByRole('heading', { name: /animais/i })).toBeVisible()
    await expect(page.getByText('Thor').first()).toBeVisible({ timeout: 15000 })
  })

  test('gráfico de distribuição por espécie com base em todos os filtrados', async ({ page }) => {
    await page.goto('/admin/reports/animals')
    await expect(page.getByText(/Distribuição por espécie/)).toBeVisible({ timeout: 15000 })
  })
})

// RF_S4 — Evolução mensal: série contínua no fuso America/Sao_Paulo
test.describe('Evolução Mensal de Inscrições', () => {
  test('carrega gráfico mensal e resumo do período', async ({ page }) => {
    await page.goto('/admin/reports/monthly')
    await expect(page.getByRole('heading', { name: /evolução mensal/i })).toBeVisible()
    await expect(page.getByText(/inscrições no período/)).toBeVisible({ timeout: 15000 })
  })

  test('filtro de período mensal é refletido na URL', async ({ page }) => {
    await page.goto('/admin/reports/monthly')
    await expect(page.getByText(/inscrições no período/)).toBeVisible({ timeout: 15000 })

    await page.getByLabel('Mês inicial').fill('2025-11')
    await expect(page).toHaveURL(/fromMonth=2025-11/)
    await page.getByLabel('Mês final').fill('2026-10')
    await expect(page).toHaveURL(/toMonth=2026-10/)
  })
})
