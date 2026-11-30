import type { ContractStatus } from '~/types/contracts'

export function getContractStatusBadgeAttrs(status: ContractStatus) {
  switch (status) {
    case 'ACTIVE':
      return { success: true }

    case 'PROPOSAL':
      return { info: true }

    case 'RENEWED':
      return { primary: true, outline: true }

    case 'CLOSED':
      return { warning: true }

    case 'CANCELED':
      return { danger: true, outline: true }

    case 'LOCKED':
      return { info: true, outline: true }

    default:
      return { outline: true }
  }
}

