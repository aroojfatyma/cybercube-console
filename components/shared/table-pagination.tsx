"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { getVisiblePageNumbers } from "@/lib/client-table-pagination"

export type TablePaginationProps = {
  currentPage: number
  totalPages: number
  totalItems: number
  startItem: number
  endItem: number
  onPageChange: (page: number) => void
  itemLabel?: string
  loading?: boolean
  className?: string
}

export function TablePagination({
  currentPage,
  totalPages,
  totalItems,
  startItem,
  endItem,
  onPageChange,
  itemLabel = "records",
  loading = false,
  className,
}: TablePaginationProps) {
  if (totalItems === 0) return null

  const pageNumbers = getVisiblePageNumbers(currentPage, totalPages)

  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <p className="text-xs text-muted-foreground sm:text-sm">
        Showing {startItem}–{endItem} of {totalItems.toLocaleString()} {itemLabel}
      </p>

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-1 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 bg-transparent px-3 text-xs sm:text-sm"
            disabled={currentPage <= 1 || loading}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          >
            Previous
          </Button>

          {pageNumbers.map((page) => (
            <Button
              key={page}
              type="button"
              variant={page === currentPage ? "default" : "outline"}
              size="sm"
              className={cn(
                "h-8 min-w-8 px-2 text-xs sm:text-sm",
                page !== currentPage && "bg-transparent",
              )}
              disabled={loading}
              onClick={() => onPageChange(page)}
              aria-current={page === currentPage ? "page" : undefined}
            >
              {page}
            </Button>
          ))}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 bg-transparent px-3 text-xs sm:text-sm"
            disabled={currentPage >= totalPages || loading}
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  )
}
