"use client"

const categories = ["Network", "Web & App", "Encryption", "Email"]
/** Severity semantics: Critical=Red, High=Orange, Medium=Yellow, Low=Green, Info=Cyan */
const issueTypes = [
  { label: "Vulnerability", color: "text-destructive", bg: "bg-destructive/10" },
  { label: "Exposure", color: "text-orange-500", bg: "bg-orange-500/10" },
  { label: "Misconfig", color: "text-yellow-500", bg: "bg-yellow-500/10" },
  { label: "Hygiene", color: "text-green-500", bg: "bg-green-500/10" },
]

function getCount(row: number, col: number) {
  const seed = (row + 1) * (col + 1) * 7
  return seed % 12
}

export function RiskMatrix() {
  return (
    <div className="dashboard-card h-full flex flex-col min-w-0">
      <h3 className="mb-4 text-lg font-semibold text-foreground">Category × Issue Type Matrix</h3>
      <div className="grid grid-cols-5 gap-y-2 gap-x-2 text-xs">
        <div className="col-span-1" aria-hidden />
        {issueTypes.map((type, i) => (
          <div key={i} className={`flex items-center justify-center font-semibold uppercase tracking-wider text-muted-foreground ${type.color}`}>
            {type.label}
          </div>
        ))}
        {categories.map((cat, rowIdx) => (
          <div className="contents" key={rowIdx}>
            <div className="col-span-1 flex items-center text-muted-foreground font-medium">
              {cat}
            </div>
            {issueTypes.map((type, colIdx) => {
              const count = getCount(rowIdx, colIdx)
              const isZero = count === 0
              return (
                <div
                  key={colIdx}
                  className={`
                    h-12 rounded-lg flex items-center justify-center font-mono text-lg font-semibold tabular-nums transition-colors hover:bg-muted/30 cursor-default
                    ${isZero ? "bg-muted/50 text-muted-foreground/50" : `${type.bg} ${type.color} border border-border`}
                  `}
                >
                  {count}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
