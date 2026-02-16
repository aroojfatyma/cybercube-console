"use client"

/** Severity colors: Critical=Red, High=Orange, Medium=Yellow, Low=Green */
const categories = [
  { label: "Network & Infrastructure", count: 156, severity: "critical", color: "bg-destructive", width: "70%" },
  { label: "Web & Application", count: 82, severity: "high", color: "bg-orange-500", width: "45%" },
  { label: "Encryption & Trust", count: 43, severity: "medium", color: "bg-yellow-500", width: "25%" },
  { label: "Email Communication", count: 12, severity: "low", color: "bg-green-500", width: "10%" },
]

export function CategoryDistribution() {
  return (
    <div className="dashboard-card h-full flex flex-col min-w-0">
      <h3 className="mb-4 text-lg font-semibold text-foreground">Issue Dist. by Category</h3>
      <div className="flex-1 flex flex-col justify-center gap-5 min-h-0">
        {categories.map((cat, i) => (
          <div key={i} className="group">
            <div className="flex justify-between mb-1 text-xs text-muted-foreground">
              <span className="group-hover:text-foreground transition-colors">{cat.label}</span>
              <span className="font-mono tabular-nums group-hover:text-foreground transition-colors">{cat.count}</span>
            </div>
            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full ${cat.color} transition-all duration-300 ease-out`}
                style={{ width: cat.width }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
