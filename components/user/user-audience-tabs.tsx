"use client"

import { TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { User, Users } from "lucide-react"

const tabTriggerClass = cn(
  "flex flex-1 items-center justify-center gap-2 rounded-md border border-transparent px-4 py-2.5 text-sm font-medium shadow-none transition-colors",
  "data-[state=active]:border-primary data-[state=active]:bg-primary/10 data-[state=active]:text-foreground",
  "data-[state=inactive]:bg-transparent data-[state=inactive]:text-muted-foreground hover:text-foreground",
)

export function UserAudienceTabsList({ className }: { className?: string }) {
  return (
    <TabsList
      className={cn(
        "inline-flex h-auto w-full max-w-lg gap-0 rounded-lg border border-border/70 bg-card/50 p-1 shadow-none",
        className,
      )}
    >
      <TabsTrigger value="client" className={tabTriggerClass}>
        <User className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        Client Users
      </TabsTrigger>
      <TabsTrigger value="internal" className={tabTriggerClass}>
        <Users className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        Internal Users
      </TabsTrigger>
    </TabsList>
  )
}
