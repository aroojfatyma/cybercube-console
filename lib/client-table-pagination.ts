export const DEFAULT_TABLE_PAGE_SIZE = 25

export function getTotalPages(totalItems: number, pageSize: number): number {
  if (totalItems <= 0) return 1
  return Math.ceil(totalItems / pageSize)
}

export function getPageSlice<T>(items: T[], currentPage: number, pageSize: number): T[] {
  const totalPages = getTotalPages(items.length, pageSize)
  const safePage = Math.min(Math.max(1, currentPage), totalPages)
  const start = (safePage - 1) * pageSize
  return items.slice(start, start + pageSize)
}

/** Up to `max` consecutive page numbers centered on the current page. */
export function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number,
  max = 5,
): number[] {
  if (totalPages <= 0) return [1]
  if (totalPages <= max) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }

  const half = Math.floor(max / 2)
  let start = Math.max(1, currentPage - half)
  let end = start + max - 1

  if (end > totalPages) {
    end = totalPages
    start = Math.max(1, end - max + 1)
  }

  return Array.from({ length: end - start + 1 }, (_, i) => start + i)
}

export function getPaginationRange(
  currentPage: number,
  totalItems: number,
  pageSize: number,
): { startItem: number; endItem: number; totalPages: number; safePage: number } {
  const totalPages = getTotalPages(totalItems, pageSize)
  const safePage = Math.min(Math.max(1, currentPage), totalPages)

  if (totalItems === 0) {
    return { startItem: 0, endItem: 0, totalPages: 1, safePage: 1 }
  }

  const startItem = (safePage - 1) * pageSize + 1
  const endItem = Math.min(safePage * pageSize, totalItems)
  return { startItem, endItem, totalPages, safePage }
}
