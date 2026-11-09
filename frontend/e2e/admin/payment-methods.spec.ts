import { test, expect, request as playwrightRequest } from '@playwright/test'

test.describe('Admin Métodos de Pagamento (inline em /doacoes)', () => {
  test('carrega página de doações', async ({ page }) => {
    await page.goto('/doacoes')
    await expect(page.getByText(/doações/i).first()).toBeVisible()
  })

  test('exibe método PIX do seed', async ({ page }) => {
    await page.goto('/doacoes')
    await expect(page.getByText('PIX').first()).toBeVisible({ timeout: 15000 })
  })

  test('exibe botão Adicionar quando autenticado', async ({ page }) => {
    await page.goto('/doacoes')
    await expect(page.getByRole('button', { name: 'Adicionar', exact: true })).toBeVisible({ timeout: 10000 })
  })

  test('abre formulário de novo método via AdminSheet', async ({ page }) => {
    await page.goto('/doacoes')
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Novo método' })).toBeVisible({ timeout: 10000 })
    await expect(page.getByText('Tipo', { exact: true })).toBeVisible()
    await expect(page.getByRole('combobox').first()).toBeVisible()
    await expect(page.getByLabel(/label/i)).toBeVisible()
  })

  test('formulário de criação não tem campo de ordem', async ({ page }) => {
    await page.goto('/doacoes')
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Novo método' })).toBeVisible({ timeout: 10000 })
    await expect(page.getByLabel(/ordem/i)).not.toBeVisible()
  })

  test('cria método PIX via API e verifica na página', async ({ request, page }) => {
    const resp = await request.post('/api/payment-methods', {
      data: {
        type: 'PIX',
        keyType: 'CPF',
        label: 'PIX — CPF',
        instructions: 'Use a chave CPF para doar.',
        key: '529.982.247-25',
        receiverName: 'Ascesa Doação',
        receiverCity: 'São Paulo',
      },
    })
    expect(resp.status()).toBe(201)
    const body = await resp.json()
    expect(typeof body.order).toBe('number')

    await page.goto('/doacoes')
    await expect(page.getByText('PIX — CPF').first()).toBeVisible({ timeout: 10000 })
    // Chave salva sem máscara, exibida formatada
    await expect(page.getByText('529.982.247-25').first()).toBeVisible({ timeout: 10000 })

    await request.delete(`/api/payment-methods/${body.id}`)
  })

  test('cria método Transferência Bancária via API', async ({ request }) => {
    const resp = await request.post('/api/payment-methods', {
      data: {
        type: 'BANK_TRANSFER',
        label: 'Transferência BB',
        instructions: 'Faça a transferência para a conta abaixo.',
        bankName: 'Banco do Brasil',
        agency: '0001',
        account: '12345-6',
      },
    })
    expect(resp.status()).toBe(201)
    const body = await resp.json()
    expect(body.type).toBe('BANK_TRANSFER')
    expect(body.label).toBe('Transferência BB')
  })

  test('cria método Dinheiro via API', async ({ request }) => {
    const resp = await request.post('/api/payment-methods', {
      data: {
        type: 'CASH',
        label: 'Doação em Dinheiro',
        instructions: 'Entre em contato para combinar.',
      },
    })
    expect(resp.status()).toBe(201)
    const body = await resp.json()
    expect(body.type).toBe('CASH')
  })

  test('POST PIX sem chave retorna 400', async ({ request }) => {
    const resp = await request.post('/api/payment-methods', {
      data: {
        type: 'PIX',
        keyType: 'CPF',
        label: 'PIX inválido',
        receiverName: 'Ascesa',
        receiverCity: 'Guarujá',
      },
    })
    expect(resp.status()).toBe(400)
  })

  test('POST PIX com CPF inválido retorna 400', async ({ request }) => {
    const resp = await request.post('/api/payment-methods', {
      data: {
        type: 'PIX',
        keyType: 'CPF',
        label: 'PIX CPF inválido',
        key: '123.456.789-00',
        receiverName: 'Ascesa',
        receiverCity: 'Guarujá',
      },
    })
    expect(resp.status()).toBe(400)
  })

  test('POST PIX com CNPJ inválido retorna 400', async ({ request }) => {
    const resp = await request.post('/api/payment-methods', {
      data: {
        type: 'PIX',
        keyType: 'CNPJ',
        label: 'PIX CNPJ inválido',
        key: '12.345.678/0001-99',
        receiverName: 'Ascesa',
        receiverCity: 'Guarujá',
      },
    })
    expect(resp.status()).toBe(400)
  })

  test('POST PIX com tipo de chave divergente retorna 400', async ({ request }) => {
    const resp = await request.post('/api/payment-methods', {
      data: {
        type: 'PIX',
        keyType: 'EMAIL',
        label: 'PIX divergente',
        key: '52998224725',
        receiverName: 'Ascesa',
        receiverCity: 'Guarujá',
      },
    })
    expect(resp.status()).toBe(400)
  })

  test('POST PIX com e-mail e chave aleatória inválidos retorna 400', async ({ request }) => {
    for (const data of [
      { type: 'PIX', keyType: 'EMAIL', label: 'PIX email ruim', key: 'nao-e-email', receiverName: 'A', receiverCity: 'G' },
      { type: 'PIX', keyType: 'EVP', label: 'PIX evp ruim', key: 'quase-um-uuid', receiverName: 'A', receiverCity: 'G' },
    ]) {
      const resp = await request.post('/api/payment-methods', { data })
      expect(resp.status()).toBe(400)
    }
  })

  test('cria PIX telefone, e-mail e aleatória (normaliza e persiste keyType)', async ({ request }) => {
    const cases = [
      { keyType: 'PHONE', key: '(13) 98824-4433', stored: '13988244433' },
      { keyType: 'EMAIL', key: 'Doacoes@Ascesa.org', stored: 'doacoes@ascesa.org' },
      { keyType: 'EVP', key: '123E4567-E89B-42D3-A456-426614174000', stored: '123e4567-e89b-42d3-a456-426614174000' },
      { keyType: 'CNPJ', key: '11.222.333/0001-81', stored: '11222333000181' },
    ] as const
    for (const [i, c] of cases.entries()) {
      const resp = await request.post('/api/payment-methods', {
        data: {
          type: 'PIX',
          keyType: c.keyType,
          label: `ZZZ PIX ${c.keyType} ${i}`,
          key: c.key,
          receiverName: 'Ascesa',
          receiverCity: 'Guarujá',
        },
      })
      expect(resp.status()).toBe(201)
      const { id } = await resp.json()
      const get = await request.get(`/api/payment-methods/${id}`)
      const method = await get.json()
      expect(method.pixConfig.keyType).toBe(c.keyType)
      expect(method.pixConfig.key).toBe(c.stored)
      await request.delete(`/api/payment-methods/${id}`)
    }
  })

  test('POST transferência sem banco/agência/conta retorna 400', async ({ request }) => {
    const resp = await request.post('/api/payment-methods', {
      data: { type: 'BANK_TRANSFER', label: 'Banco inválido' },
    })
    expect(resp.status()).toBe(400)
  })

  test('POST sem autenticação retorna 401', async () => {
    // newContext() herda o storageState do projeto; é preciso limpar explicitamente
    const anon = await playwrightRequest.newContext({ baseURL: 'http://localhost:3000', storageState: undefined })
    try {
      const resp = await anon.post('/api/payment-methods', {
        data: {
          type: 'CASH',
          label: 'Tentativa anônima',
        },
      })
      expect(resp.status()).toBe(401)
    } finally {
      await anon.dispose()
    }
  })

  test('GET /api/payment-methods retorna lista', async ({ request }) => {
    const resp = await request.get('/api/payment-methods')
    expect(resp.ok()).toBeTruthy()
    const body = await resp.json()
    expect(body.data).toBeInstanceOf(Array)
  })

  test('GET /api/payment-methods retorna lista em ordem crescente', async ({ request }) => {
    const resp = await request.get('/api/payment-methods')
    expect(resp.ok()).toBeTruthy()
    const body = await resp.json()
    const orders = body.data.map((m: { order: number }) => m.order)
    const sorted = [...orders].sort((a, b) => a - b)
    expect(orders).toEqual(sorted)
  })

  test('GET /api/payment-methods/:id com id inexistente retorna 404', async ({ request }) => {
    const resp = await request.get('/api/payment-methods/id-que-nao-existe')
    expect(resp.status()).toBe(404)
  })

  test('GET /api/payment-methods/:id retorna método específico', async ({ request }) => {
    const list = await request.get('/api/payment-methods')
    const body = await list.json()
    const id = body.data?.[0]?.id
    expect(id).toBeTruthy()

    const resp = await request.get(`/api/payment-methods/${id}`)
    expect(resp.ok()).toBeTruthy()
  })

  test('PUT /api/payment-methods/:id atualiza método', async ({ request }) => {
    const createResp = await request.post('/api/payment-methods', {
      data: {
        type: 'PIX',
        keyType: 'CPF',
        label: 'PIX Para Editar',
        key: '12345678909',
        receiverName: 'Teste',
        receiverCity: 'Rio',
      },
    })
    expect(createResp.status()).toBe(201)
    const { id } = await createResp.json()

    const updateResp = await request.put(`/api/payment-methods/${id}`, {
      data: {
        label: 'PIX Editado E2E',
        key: '12345678909',
        receiverName: 'Teste',
        receiverCity: 'Rio',
      },
    })
    expect(updateResp.ok()).toBeTruthy()
    const updated = await updateResp.json()
    expect(updated.label).toBe('PIX Editado E2E')
  })

  test('PUT atualiza só o label (parcial, sem reenviar config)', async ({ request }) => {
    const createResp = await request.post('/api/payment-methods', {
      data: {
        type: 'PIX',
        keyType: 'CPF',
        label: 'PIX Update Parcial',
        key: '98765432100',
        receiverName: 'Parcial',
        receiverCity: 'Santos',
      },
    })
    expect(createResp.status()).toBe(201)
    const { id } = await createResp.json()

    const updateResp = await request.put(`/api/payment-methods/${id}`, {
      data: { label: 'PIX Parcial Renomeado' },
    })
    expect(updateResp.ok()).toBeTruthy()

    const getResp = await request.get(`/api/payment-methods/${id}`)
    const method = await getResp.json()
    expect(method.label).toBe('PIX Parcial Renomeado')
    expect(method.pixConfig.key).toBe('98765432100')

    await request.delete(`/api/payment-methods/${id}`)
  })

  test('PUT com chave inválida para o tipo retorna 400', async ({ request }) => {
    const createResp = await request.post('/api/payment-methods', {
      data: {
        type: 'PIX',
        keyType: 'CPF',
        label: 'ZZZ PIX Chave Ruim',
        key: '11144477735',
        receiverName: 'Ascesa',
        receiverCity: 'Guarujá',
      },
    })
    expect(createResp.status()).toBe(201)
    const { id } = await createResp.json()

    const updateResp = await request.put(`/api/payment-methods/${id}`, {
      data: { key: '000.000.000-00' },
    })
    expect(updateResp.status()).toBe(400)

    await request.delete(`/api/payment-methods/${id}`)
  })

  test('PUT ignora tentativa de troca de tipo (tipo é imutável)', async ({ request }) => {
    const createResp = await request.post('/api/payment-methods', {
      data: {
        type: 'PIX',
        keyType: 'CPF',
        label: 'PIX Tipo Imutável',
        key: '11144477735',
        receiverName: 'Imutável',
        receiverCity: 'Guarujá',
      },
    })
    expect(createResp.status()).toBe(201)
    const { id } = await createResp.json()

    const updateResp = await request.put(`/api/payment-methods/${id}`, {
      data: {
        label: 'PIX Tipo Imutável Editado',
        bankName: 'Banco X',
        agency: '0001',
        account: '99999-9',
      },
    })
    expect(updateResp.ok()).toBeTruthy()

    const getResp = await request.get(`/api/payment-methods/${id}`)
    const method = await getResp.json()
    expect(method.type).toBe('PIX')
    expect(method.label).toBe('PIX Tipo Imutável Editado')
    expect(method.bankConfig).toBeNull()

    await request.delete(`/api/payment-methods/${id}`)
  })

  test('PUT com id inexistente retorna 404', async ({ request }) => {
    const resp = await request.put('/api/payment-methods/id-que-nao-existe', {
      data: { label: 'Fantasma' },
    })
    expect(resp.status()).toBe(404)
  })

  test('DELETE com id inexistente retorna 404', async ({ request }) => {
    const resp = await request.delete('/api/payment-methods/id-que-nao-existe')
    expect(resp.status()).toBe(404)
  })

  test('DELETE /api/payment-methods/:id remove método', async ({ request }) => {
    const createResp = await request.post('/api/payment-methods', {
      data: {
        type: 'CASH',
        label: 'Método Para Deletar',
      },
    })
    expect(createResp.status()).toBe(201)
    const { id } = await createResp.json()

    const deleteResp = await request.delete(`/api/payment-methods/${id}`)
    expect(deleteResp.status()).toBe(204)
  })

  test('PATCH /api/payment-methods/reorder reordena e persiste', async ({ request }) => {
    const a = await request.post('/api/payment-methods', {
      data: { type: 'CASH', label: 'ZZZ Reorder Alfa' },
    })
    expect(a.status()).toBe(201)
    const b = await request.post('/api/payment-methods', {
      data: { type: 'CASH', label: 'ZZZ Reorder Beta' },
    })
    expect(b.status()).toBe(201)
    const idA = (await a.json()).id as string
    const idB = (await b.json()).id as string

    try {
      const before = await request.get('/api/payment-methods')
      const idsBefore = (await before.json()).data.map((m: { id: string }) => m.id) as string[]
      expect(idsBefore.indexOf(idA)).toBeLessThan(idsBefore.indexOf(idB))

      // Troca só o par criado (reorder parcial é suportado)
      const list = await request.get('/api/payment-methods')
      const current = (await list.json()).data as { id: string; order: number }[]
      const orderA = current.find((m) => m.id === idA)!.order
      const orderB = current.find((m) => m.id === idB)!.order
      const resp = await request.patch('/api/payment-methods/reorder', {
        data: {
          items: [
            { id: idA, order: orderB },
            { id: idB, order: orderA },
          ],
        },
      })
      expect(resp.ok()).toBeTruthy()

      const after = await request.get('/api/payment-methods')
      const idsAfter = (await after.json()).data.map((m: { id: string }) => m.id) as string[]
      expect(idsAfter.indexOf(idB)).toBeLessThan(idsAfter.indexOf(idA))
    } finally {
      await request.delete(`/api/payment-methods/${idA}`)
      await request.delete(`/api/payment-methods/${idB}`)
    }
  })

  test('PATCH reorder com id desconhecido retorna 404', async ({ request }) => {
    const resp = await request.patch('/api/payment-methods/reorder', {
      data: { items: [{ id: 'id-que-nao-existe', order: 0 }] },
    })
    expect(resp.status()).toBe(404)
  })

  test('PATCH reorder com lista vazia retorna 400', async ({ request }) => {
    const resp = await request.patch('/api/payment-methods/reorder', {
      data: { items: [] },
    })
    expect(resp.status()).toBe(400)
  })

  test('PATCH reorder com ids duplicados retorna 400', async ({ request }) => {
    const list = await request.get('/api/payment-methods')
    const body = await list.json()
    const id = body.data?.[0]?.id
    if (!id) test.skip()

    const resp = await request.patch('/api/payment-methods/reorder', {
      data: {
        items: [
          { id, order: 0 },
          { id, order: 1 },
        ],
      },
    })
    expect(resp.status()).toBe(400)
  })

  test('exibe alças de reordenar quando há 2+ métodos e autenticado', async ({ request, page }) => {
    const list = await request.get('/api/payment-methods')
    const count = (await list.json()).data?.length ?? 0
    if (count < 2) test.skip()

    await page.goto('/doacoes')
    await expect(page.getByRole('button', { name: /reordenar/i }).first()).toBeVisible({ timeout: 10000 })
  })

  test('novos métodos anexam no fim e a página reflete a ordem', async ({ request, page }) => {
    const first = await request.post('/api/payment-methods', {
      data: { type: 'CASH', label: 'ZZZ Ordem Primeiro' },
    })
    expect(first.status()).toBe(201)
    const second = await request.post('/api/payment-methods', {
      data: { type: 'CASH', label: 'ZZZ Ordem Segundo' },
    })
    expect(second.status()).toBe(201)
    const idFirst = (await first.json()).id as string
    const idSecond = (await second.json()).id as string

    try {
      const list = await request.get('/api/payment-methods')
      const ids = (await list.json()).data.map((m: { id: string }) => m.id) as string[]
      expect(ids.indexOf(idFirst)).toBeLessThan(ids.indexOf(idSecond))

      await page.goto('/doacoes')
      await expect(page.getByText('ZZZ Ordem Primeiro').first()).toBeVisible({ timeout: 10000 })
      await expect(page.getByText('ZZZ Ordem Segundo').first()).toBeVisible({ timeout: 10000 })
      const html = await page.content()
      expect(html.indexOf('ZZZ Ordem Primeiro') < html.indexOf('ZZZ Ordem Segundo')).toBeTruthy()
    } finally {
      await request.delete(`/api/payment-methods/${idFirst}`)
      await request.delete(`/api/payment-methods/${idSecond}`)
    }
  })

  test('drag-and-drop reordena os cards na página', async ({ request, page }) => {
    const a = await request.post('/api/payment-methods', {
      data: { type: 'CASH', label: 'ZZZ Drag Alfa' },
    })
    expect(a.status()).toBe(201)
    const b = await request.post('/api/payment-methods', {
      data: { type: 'CASH', label: 'ZZZ Drag Beta' },
    })
    expect(b.status()).toBe(201)
    const idA = (await a.json()).id as string
    const idB = (await b.json()).id as string

    try {
      await page.goto('/doacoes')
      await page.waitForLoadState('networkidle')
      await expect(page.getByText('ZZZ Drag Beta').first()).toBeVisible({ timeout: 10000 })

      const gripBeta = page.getByRole('button', { name: 'Reordenar ZZZ Drag Beta' })
      await expect(gripBeta).toBeVisible()
      const cardAlfa = page.locator('.grid > div', { hasText: 'ZZZ Drag Alfa' }).first()
      await expect(cardAlfa).toBeVisible()
      await cardAlfa.scrollIntoViewIfNeeded()

      const gripBox = await gripBeta.boundingBox()
      const cardBox = await cardAlfa.boundingBox()
      expect(gripBox).toBeTruthy()
      expect(cardBox).toBeTruthy()

      // Arrastar manual (dnd-kit PointerSensor exige movimento real do ponteiro)
      await page.mouse.move(gripBox!.x + gripBox!.width / 2, gripBox!.y + gripBox!.height / 2)
      await page.mouse.down()
      await page.mouse.move(cardBox!.x + cardBox!.width / 2, cardBox!.y + cardBox!.height / 2, { steps: 25 })
      // Arrasto ativado: card arrastado fica translúcido
      await expect(page.locator('.opacity-50').first()).toBeVisible({ timeout: 5000 })
      await page.mouse.up()

      // Beta passa a aparecer antes de Alfa no DOM
      await expect.poll(async () => {
        const html = await page.content()
        return html.indexOf('ZZZ Drag Beta') < html.indexOf('ZZZ Drag Alfa')
      }, { timeout: 15000 }).toBeTruthy()
    } finally {
      await request.delete(`/api/payment-methods/${idA}`)
      await request.delete(`/api/payment-methods/${idB}`)
    }
  })

  test('cria método Dinheiro via formulário', async ({ page }) => {
    await page.goto('/doacoes')
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Novo método' })).toBeVisible({ timeout: 10000 })

    await page.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'Dinheiro' }).click()
    await page.getByLabel(/label/i).fill('ZZZ Form Dinheiro')
    await page.getByRole('button', { name: 'Adicionar método' }).click()

    await expect(page.getByText('ZZZ Form Dinheiro').first()).toBeVisible({ timeout: 10000 })
  })

  test('formulário PIX rejeita CPF inválido com erro inline', async ({ page }) => {
    await page.goto('/doacoes')
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Novo método' })).toBeVisible({ timeout: 10000 })

    await page.getByLabel(/label/i).fill('ZZZ Form CPF Ruim')
    await page.getByLabel(/chave pix/i).fill('12345678900')
    await page.getByLabel(/recebedor/i).fill('Ascesa')
    await page.getByLabel(/cidade/i).fill('Guarujá')
    await page.getByRole('button', { name: 'Adicionar método' }).click()

    await expect(page.getByText(/CPF inválido/i)).toBeVisible({ timeout: 10000 })
  })

  test('deleta método via DeleteDialog no card', async ({ page }) => {
    await page.request.post('/api/payment-methods', {
      data: {
        type: 'CASH',
        label: 'Dinheiro Para Deletar E2E',
      },
    })

    await page.goto('/doacoes')
    await expect(page.getByText('Dinheiro Para Deletar E2E').first()).toBeVisible({ timeout: 10000 })

    const card = page.locator('.group, [class*="card"]', { hasText: 'Dinheiro Para Deletar E2E' }).first()
    const deleteBtn = card.locator('button.text-destructive')
    if (await deleteBtn.isVisible({ timeout: 5000 })) {
      await deleteBtn.click()
      await expect(page.getByText(/tem certeza/i).or(page.getByRole('heading', { name: /excluir/i }))).toBeVisible()
      await page.getByRole('button', { name: /excluir/i }).last().click()
      await expect(page.getByText('Dinheiro Para Deletar E2E')).not.toBeVisible({ timeout: 10000 })
    }
  })
})
