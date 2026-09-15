# 03 — "Colunas" da Tabela Exibindo Nomes de Variável (Inglês)

## Problema

- No Sheet "Ver voluntários" (`/admin/projects` → `ProjectVolunteersSheet`), o menu **Colunas**
  lista `volunteerName`, `volunteerEmail`, `volunteerPhone`, `message`, `status` em vez de
  Nome, Email, Telefone, Mensagem, Status.
- O mesmo defeito é latente em TODA tabela que usa `DataTable` com colunas só-`accessorKey`
  (ex. `volunteers-content.tsx:51-77` — `name`, `email`, `phone`, `createdAt` — também sem `id`).

## Causa raiz

`src/components/data-table.tsx:179-183`:

```ts
function getColumnLabel(columnId: string): string {
  const col = columns.find((c) => 'id' in c && c.id === columnId)
  if (col && 'header' in col && typeof col.header === 'string') return col.header
  return columnId // <-- cai aqui sempre que a coluna não tem `id` explícito
}
```

A busca só considera colunas com `id` explícito. Colunas definidas só com `accessorKey`
(nosso padrão em todos os `ColumnDef` de listagem) nunca casam, então o dropdown e o
CSV exportado usam o `columnId` cru (= nome da variável). O header da tabela renderiza certo
porque usa `flexRender(header...)` direto — só o dropdown "Colunas" e o "Exportar" estão errados.

Afeta também `exportToCSV()` (linha 188), que usa `getColumnLabel` pros headers do CSV.

## Diagnóstico (referências)

| Arquivo:linha | Estado |
|---|---|
| `data-table.tsx:179-183` | `getColumnLabel` — ponto único do bug |
| `data-table.tsx:230-244` | dropdown "Colunas" chama `getColumnLabel(column.id)` |
| `data-table.tsx:185-205` | `exportToCSV` usa `getColumnLabel` (mesmo fix cobre) |
| `project-volunteers-sheet.tsx:100-191` | colunas `volunteerName/volunteerEmail/volunteerPhone/message/status/actions` — `status` e `actions` têm `id`, o resto só `accessorKey` |
| `volunteers-content.tsx:51-80` | mesmo padrão (só `actions` tem `id`) |

## Implementação (correção global, 1 ponto)

Em `src/components/data-table.tsx`, casar também por `accessorKey`:

```ts
function getColumnLabel(columnId: string): string {
  const col = columns.find(
    (c) => ('id' in c && c.id === columnId) || ('accessorKey' in c && c.accessorKey === columnId),
  )
  if (col && 'header' in col && typeof col.header === 'string') return col.header
  return columnId
}
```

Por que aqui e não `id:` em cada coluna:
- Corrige o Sheet + todas as tabelas presentes e futuras de uma vez.
- Adicionar `id` manualmente em cada `ColumnDef` é frágil (esquecimento recorrente — foi exatamente
  assim que o bug nasceu: alguém "corrigiu" uma tabela e as outras ficaram).
- Sem mudança de API do componente; `ColumnDef` com `accessorKey` continua válido.

Casos não cobertos de propósito:
- `header` como função/componente (não-string) → mantém fallback `columnId` (comportamento atual).
- Coluna `select` (row selection) → já filtrada no CSV (`col.id !== 'select'`); no dropdown ela tem
  `enableHiding: false`, então nem aparece.

## Arquivos a modificar

- `src/components/data-table.tsx` (só `getColumnLabel`)

## Verificação

```bash
npx tsc --noEmit
npm run lint
```

Checklist:
- [ ] Abrir "Ver voluntários" → menu Colunas mostra Nome, Email, Telefone, Mensagem, Status
- [ ] "Exportar" no Sheet gera CSV com headers PT (não `volunteerName,...`)
- [ ] `/admin/volunteers` → Colunas mostra Nome, Email, Telefone, Cadastro
- [ ] Alternar visibilidade continua funcionando (toggle esconde/mostra a coluna certa)
- [ ] E2E existente verde (nenhum teste cobre o dropdown hoje — verificação manual)
