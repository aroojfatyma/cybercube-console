"use client"

import { useEffect, useMemo, useState } from "react"
import {
  DEFAULT_TABLE_PAGE_SIZE,
  getPageSlice,
  getPaginationRange,
  getTotalPages,
} from "@/lib/client-table-pagination"

type UseClientTablePaginationOptions = {
  pageSize?: number
  /** When any value changes, reset to page 1 (e.g. filter state). */
  resetDeps?: readonly unknown[]
}

export function useClientTablePagination<T>(
  items: T[],
  options: UseClientTablePaginationOptions = {},
) {
  const pageSize = options.pageSize ?? DEFAULT_TABLE_PAGE_SIZE
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    setCurrentPage(1)
  }, [items.length, ...(options.resetDeps ?? [])])

  const totalItems = items.length
  const totalPages = getTotalPages(totalItems, pageSize)

  const { startItem, endItem, safePage } = useMemo(
    () => getPaginationRange(currentPage, totalItems, pageSize),
    [currentPage, totalItems, pageSize],
  )

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

  const paginatedItems = useMemo(
    () => getPageSlice(items, safePage, pageSize),
    [items, safePage, pageSize],
  )

  return {
    paginatedItems,
    currentPage: safePage,
    setCurrentPage,
    totalItems,
    totalPages,
    pageSize,
    startItem,
    endItem,
  }
}
