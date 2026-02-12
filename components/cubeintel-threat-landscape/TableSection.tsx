"use client"

import Link from "next/link"
import { format } from "date-fns"
import type { ClaimListItem } from "./types"

function getBadgeClass(category: string): string {
  const lower = category.toLowerCase()
  if (lower.includes("ransomware")) return "breach"
  if (lower.includes("data breach")) return "breach"
  if (lower.includes("data leak")) return "leak"
  if (lower.includes("ddos")) return "defacement"
  if (lower.includes("defacement")) return "defacement"
  if (lower.includes("initial access")) return "access"
  return "breach"
}

function formatClaimDate(dateStr: string): string {
  try {
    return format(new Date(dateStr), "MMM d, yyyy")
  } catch {
    return dateStr
  }
}

const DEFAULT_ROWS: ClaimListItem[] = []

export default function TableSection({
  showToast,
  latestClaims,
  loading,
  onViewClaim,
}: {
  showToast: (msg: string) => void
  latestClaims?: ClaimListItem[]
  loading?: boolean
  onViewClaim?: (claim: ClaimListItem) => void
}) {
  const rows = latestClaims?.length ? latestClaims.slice(0, 10) : DEFAULT_ROWS

  return (
    <div className="table-section">
      <div className="table-header">
        <h3>Latest Adversary Claims</h3>
        <Link href="/cubeintel/threat-landscape" className="view-all-btn">
          View All Claims →
        </Link>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Category</th>
              <th>Threat Actor</th>
              <th>Victim</th>
              <th>Published</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && !loading ? (
              <tr>
                <td colSpan={6} className="text-center py-6 text-muted-foreground">
                  No claims in this period.
                </td>
              </tr>
            ) : rows.length === 0 && loading ? (
              <tr>
                <td colSpan={6} className="text-center py-6 text-muted-foreground">
                  Loading…
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  <td className="title-cell">{row.title}</td>
                  <td>
                    <span className={`badge ${getBadgeClass(row.category)}`}>{row.category}</span>
                  </td>
                  <td className="actor">{row.threatActor}</td>
                  <td>{row.victim}</td>
                  <td>{formatClaimDate(row.publishedDate)}</td>
                  <td>
                    {onViewClaim ? (
                      <button
                        type="button"
                        className="action-btn"
                        onClick={() => onViewClaim(row)}
                      >
                        View
                      </button>
                    ) : (
                      <Link
                        href={`/cubeintel/adversary-claims/${row.id}`}
                        className="action-btn"
                        style={{ textDecoration: "none" }}
                      >
                        View
                      </Link>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
