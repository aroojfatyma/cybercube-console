"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

const keys = [
  { id: "key-001", label: "SOC Integration", lastUsed: "2025-02-18", status: "Active" },
  { id: "key-002", label: "CTI Export", lastUsed: "2025-02-12", status: "Active" },
]

export default function ApiKeysPage() {
  const [newKey, setNewKey] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  const generateKey = () => {
    setNewKey("cc_live_9f2b6a_2c1f_4f89_b8d0")
  }

  const closeModal = () => {
    setOpen(false)
    setNewKey(null)
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="API Keys"
        description="Manage access keys for integrations and automation."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">Create Key</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create API Key</DialogTitle>
                <DialogDescription>Keys are shown once. Save it securely.</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm text-muted-foreground">
                <Button onClick={generateKey}>Generate</Button>
                {newKey && (
                  <div className="rounded-lg border border-border bg-muted/20 p-3">
                    <p className="text-xs text-muted-foreground">Your new key</p>
                    <p className="font-mono text-xs text-foreground">{newKey}</p>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Warning: This key will not be shown again after closing.
                </p>
              </div>
              <DialogFooter>
                <Button variant="outline" className="bg-transparent" onClick={closeModal}>
                  Close
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        {keys.map((key) => (
          <Card key={key.id}>
            <CardContent className="flex items-center justify-between pt-6 text-sm">
              <div>
                <p className="font-medium">{key.label}</p>
                <p className="text-xs text-muted-foreground">Last used: {key.lastUsed}</p>
              </div>
              <Badge variant="secondary">{key.status}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
