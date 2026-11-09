'use client'

import type { ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AdminActions } from '@/components/admin/admin-actions'
import { DocumentCard } from './document-card'
import { EmptyState } from '@/components/empty-state'
import type { DocumentWithCategory } from '@/types'

type DocumentSectionProps = {
  icon: ReactNode
  title: string
  description: string
  documents: DocumentWithCategory[]
  isAuthenticated?: boolean
  onAdd?: () => void
  onEdit?: (doc: DocumentWithCategory) => void
  onDelete?: (doc: DocumentWithCategory) => void
  onEditCategory?: () => void
  onDeleteCategory?: () => void
}

export function DocumentSection({
  icon,
  title,
  description,
  documents,
  isAuthenticated,
  onAdd,
  onEdit,
  onDelete,
  onEditCategory,
  onDeleteCategory,
}: DocumentSectionProps) {
  return (
    <section>
      {/* Header local: título encostado no ícone, ações agrupadas à direita, tudo
          centrado verticalmente. (SectionHeading é próprio para títulos
          centralizados — aqui ele desalinhava o row.) */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="min-w-0 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            {icon}
          </div>
          <div className="min-w-0">
            <h2 className="text-2xl font-semibold">{title}</h2>
            {description && <p className="text-muted-foreground">{description}</p>}
          </div>
        </div>
        {isAuthenticated && (
          <div className="flex shrink-0 items-center gap-2">
            {onAdd && (
              <Button size="sm" onClick={onAdd}>
                <Plus className="h-4 w-4 mr-2" />
                Adicionar
              </Button>
            )}
            {(onEditCategory || onDeleteCategory) && (
              <AdminActions onEdit={onEditCategory} onDelete={onDeleteCategory!} />
            )}
          </div>
        )}
      </div>
      {documents.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 animate-in fade-in-0 duration-500">
          {documents.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              isAuthenticated={isAuthenticated}
              onEdit={() => onEdit?.(doc)}
              onDelete={() => onDelete?.(doc)}
            />
          ))}
        </div>
      ) : (
        <EmptyState title={`Nenhum documento em "${title}".`} />
      )}
    </section>
  )
}
