"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface PaginationProps {
  currentPage: number
  totalPages: number
  totalResults: number
  itemsPerPage: number
  onPageChange: (page: number) => void
  loading?: boolean
  itemLabel?: string
}

export function Pagination({
  currentPage,
  totalPages,
  totalResults,
  itemsPerPage,
  onPageChange,
  loading = false,
  itemLabel = "items",
}: PaginationProps) {
  const [pageInput, setPageInput] = useState("")

  if (totalPages <= 1) return null

  const startItem = ((currentPage - 1) * itemsPerPage) + 1
  const endItem = Math.min(currentPage * itemsPerPage, totalResults)

  const handlePageInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      const pageNum = parseInt(pageInput || String(currentPage), 10)
      if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
        onPageChange(pageNum)
        setPageInput("")
      } else {
        setPageInput("")
      }
    }
  }

  return (
    <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="text-xs sm:text-sm text-muted-foreground text-center sm:text-left">
        Showing {startItem}-{endItem} of {totalResults.toLocaleString()} {itemLabel}
      </div>
      <div className="flex items-center gap-2 w-full sm:w-auto justify-center">
        <Button
          onClick={() => {
            onPageChange(Math.max(1, currentPage - 1))
            setPageInput("")
          }}
          disabled={currentPage === 1 || loading}
          variant="outline"
          className="text-sm px-3 sm:px-4"
        >
          Previous
        </Button>
        <div className="flex items-center gap-1 sm:gap-2 px-2 sm:px-4">
          <span className="text-xs sm:text-sm text-muted-foreground hidden sm:inline">Page</span>
          <Input
            type="number"
            min={1}
            max={totalPages}
            value={pageInput !== "" ? pageInput : currentPage}
            onChange={(e) => setPageInput(e.target.value)}
            onKeyDown={handlePageInputKeyDown}
            onBlur={() => setPageInput("")}
            disabled={loading}
            className="w-12 sm:w-16 h-8 text-center text-xs sm:text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          <span className="text-xs sm:text-sm text-muted-foreground">of {totalPages}</span>
        </div>
        <Button
          onClick={() => {
            onPageChange(Math.min(totalPages, currentPage + 1))
            setPageInput("")
          }}
          disabled={currentPage === totalPages || loading}
          className="text-sm px-3 sm:px-4"
        >
          Next
        </Button>
      </div>
    </div>
  )
}

