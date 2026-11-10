import { AnimalGender, AnimalSpecies, AnimalSize, AnimalAgeRange } from '@/generated/prisma/enums'

export const speciesLabels: Record<AnimalSpecies, string> = {
  [AnimalSpecies.DOG]: 'Cachorro',
  [AnimalSpecies.CAT]: 'Gato',
  [AnimalSpecies.BIRD]: 'Pássaro',
  [AnimalSpecies.RABBIT]: 'Coelho',
  [AnimalSpecies.HAMSTER]: 'Hamster',
  [AnimalSpecies.FISH]: 'Peixe',
  [AnimalSpecies.OTHER]: 'Outro',
}

export const sizeLabels: Record<AnimalSize, string> = {
  [AnimalSize.SMALL]: 'Pequeno',
  [AnimalSize.MEDIUM]: 'Médio',
  [AnimalSize.LARGE]: 'Grande',
}

export const ageRangeLabels: Record<AnimalAgeRange, string> = {
  [AnimalAgeRange.PUPPY]: 'Filhote',
  [AnimalAgeRange.ADULT]: 'Adulto',
  [AnimalAgeRange.SENIOR]: 'Idoso',
}

export const speciesOptions = Object.entries(speciesLabels).map(([value, label]) => ({ value, label }))
export const sizeOptions = Object.entries(sizeLabels).map(([value, label]) => ({ value, label }))
export const ageRangeOptions = Object.entries(ageRangeLabels).map(([value, label]) => ({ value, label }))

export const genderLabels: Record<AnimalGender, string> = {
  MALE: 'Macho',
  FEMALE: 'Fêmea',
}

// ---------------------------------------------------------------------------
// Badge de status: mesmo tratamento em listagem (animal-card) e detalhe (animals/[slug]).
// FOSTERED usa outline + âmbar para distinguir dos outros com fill, mas com destaque.
export type StatusBadge = {
  label: string
  variant: 'default' | 'secondary' | 'outline'
  className?: string
}

export const statusBadgeConfig: Record<string, StatusBadge> = {
  AVAILABLE: { label: 'Disponível para adoção', variant: 'default' },
  ADOPTED: { label: 'Adotado', variant: 'secondary' },
  FOSTERED: {
    label: 'Lar Temporário',
    variant: 'outline',
    className: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700',
  },
}

// Labels "planas" derivadas do config de badge — fonte única nos relatórios.
export const statusLabels: Record<string, string> = Object.fromEntries(
  Object.entries(statusBadgeConfig).map(([value, badge]) => [value, badge.label]),
)

export const genderOptions = Object.entries(genderLabels).map(([value, label]) => ({ value, label }))
export const statusOptions = Object.entries(statusLabels).map(([value, label]) => ({ value, label }))
