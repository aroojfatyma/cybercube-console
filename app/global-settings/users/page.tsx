"use client"

import { useMemo, useState, useEffect, useCallback, useRef } from "react"
import { AuditLogTimeline } from "@/components/audit-log-timeline"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { ShieldCheck, Users, Loader2 } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { toast } from "sonner"

interface User {
  id?: number
  firstname?: string
  lastname?: string
  username?: string
  email?: string
  userType?: string
  type?: string
  role?: string
  status?: string
  isTotpEnabled?: boolean
  mfa?: boolean
  phone?: string
  linkedin?: string
  subscription?: string
  scopeSummary?: string
  scopes?: string[]
  organization?: any
  name?: string // Added for mapped display name
}

const subscriptions = [
  { id: "sub-1", name: "Northwind Global", status: "Active", seatsUsed: 18, seatsTotal: 25 },
  { id: "sub-2", name: "Blue Harbor Annual", status: "Active", seatsUsed: 3, seatsTotal: 3 },
  { id: "sub-3", name: "Sable Health Enterprise", status: "Suspended", seatsUsed: 0, seatsTotal: 12 },
]

const roleSummary = {
  "View-Only": "Read-only access to findings and reports.",
  Custom: "Granular permissions scoped per module.",
  Admin: "Manage users in subscription and view credit usage.",
}

const internalSteps = ["Basic Info", "Role", "Security Settings", "Review & Invite"]
const clientSteps = ["Identity", "Role", "Scope & Module Access", "Review & Invite"]

export default function GlobalUsersPage() {
  const [activeTab, setActiveTab] = useState("internal")
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState("All")
  const [statusFilter, setStatusFilter] = useState("All")
  const [typeFilter, setTypeFilter] = useState("All")
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [userType, setUserType] = useState<"internal" | "client" | "">("")
  const [stepIndex, setStepIndex] = useState(0)
  const [allUsers, setAllUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const fetchingUsersRef = useRef(false)
  const [viewingUser, setViewingUser] = useState<User | null>(null)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editUserRole, setEditUserRole] = useState("")
  const [isSavingEdit, setIsSavingEdit] = useState(false)

  const fetchUsers = useCallback(async () => {
    // Prevent duplicate calls
    if (fetchingUsersRef.current) {
      return
    }
    
    fetchingUsersRef.current = true
    setIsLoading(true)
    
    try {
      const response = await apiClient.get<User[]>('/users')
      
      if (response.error) {
        toast.error(response.error || 'Failed to fetch users')
        setAllUsers([])
      } else {
        const userList = extractArrayData(response).map(user => ({
          ...user,
          name: user.firstname && user.lastname 
            ? `${user.firstname} ${user.lastname}` 
            : user.firstname || user.lastname || user.username || user.email || 'Unknown',
          type: user.userType || user.type || 'Client',
          status: user.status || (user.isTotpEnabled ? 'Active' : 'Inactive'),
          mfa: user.isTotpEnabled || false,
          subscription: user.subscription || 'N/A',
          scopeSummary: user.scopeSummary || 'N/A',
          scopes: user.scopes || [],
        }))
        setAllUsers(userList)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch users')
      setAllUsers([])
    } finally {
      setIsLoading(false)
      fetchingUsersRef.current = false
    }
  }, [])

  useEffect(() => {
    fetchUsers()
  }, [fetchUsers])

  const [internalEmail, setInternalEmail] = useState("")
  const [internalName, setInternalName] = useState("")
  const [internalRole, setInternalRole] = useState("Security Analyst")
  const [internalSsoOnly, setInternalSsoOnly] = useState(false)

  const [clientSubscription, setClientSubscription] = useState(subscriptions[0]?.name ?? "")
  const [clientEmail, setClientEmail] = useState("")
  const [clientPhone, setClientPhone] = useState("")
  const [clientFullName, setClientFullName] = useState("")
  const [clientRole, setClientRole] = useState("View-Only")
  const [clientDesignation, setClientDesignation] = useState("")
  const [clientSocials, setClientSocials] = useState([
    { id: "linkedin", label: "LinkedIn", value: "" },
    { id: "twitter", label: "X / Twitter", value: "" },
  ])
  const [customActions, setCustomActions] = useState({
    easm_rescan: true,
    easm_add_asset: true,
    easm_comment: true,
    drp_takedown: true,
    drp_custom_analysis: false,
    drp_comment: true,
  })
  const [scopeAllOrgs, setScopeAllOrgs] = useState(true)
  const [moduleBindings, setModuleBindings] = useState<Record<string, boolean>>({
    "CubeSight/Threat Surface": true,
    "CubeSight/Monitoring": true,
    "CubeX/Threat Hub": true,
    "CubeX/Workspace": true,
    "CubeIntel/Threat Landscape": false,
  })

  const selectedSubscription = subscriptions.find((sub) => sub.name === clientSubscription)
  const seatAvailable = selectedSubscription ? selectedSubscription.seatsUsed < selectedSubscription.seatsTotal : false

  // Filter users by type (internal vs client)
  const users = useMemo(() => {
    if (activeTab === "internal") {
      return allUsers.filter(user => {
        const userType = user.userType || user.type || ''
        return userType.toLowerCase() === 'internal' || userType.toLowerCase().includes('internal')
      })
    } else {
      return allUsers.filter(user => {
        const userType = user.userType || user.type || ''
        return userType.toLowerCase() === 'client' || (!userType.toLowerCase().includes('internal') && userType !== '')
      })
    }
  }, [allUsers, activeTab])

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return users.filter((user) => {
      const name = user.name || ''
      const email = user.email || ''
      const matchesQuery =
        !query || email.toLowerCase().includes(query) || name.toLowerCase().includes(query)
      const matchesRole = roleFilter === "All" || (user.role || '').toLowerCase() === roleFilter.toLowerCase()
      const matchesStatus = statusFilter === "All" || (user.status || '').toLowerCase() === statusFilter.toLowerCase()
      const matchesType = typeFilter === "All" || (user.type || '').toLowerCase() === typeFilter.toLowerCase()
      return matchesQuery && matchesRole && matchesStatus && matchesType
    })
  }, [users, roleFilter, searchQuery, statusFilter, typeFilter])

  const steps = userType === "client" ? clientSteps : internalSteps

  const resetWizard = () => {
    setUserType("")
    setStepIndex(0)
  }

  const goNext = () => setStepIndex((prev) => Math.min(steps.length - 1, prev + 1))
  const goBack = () => setStepIndex((prev) => Math.max(0, prev - 1))

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Users className="h-5 w-5" />
        <h1 className="text-3xl font-bold">Users</h1>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by name or email..."
              className="h-10 w-[280px]"
            />
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="h-10 w-[180px]">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                {["All", "Trainee", "Security Analyst", "Super Admin", "View-Only", "Custom", "Admin"].map((role) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-10 w-[160px]">
                <SelectValue placeholder="User Type" />
              </SelectTrigger>
              <SelectContent>
                {["All", "Internal", "Client"].map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-10 w-[160px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {["All", "Invited", "Active", "Suspended"].map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            onClick={() => {
              setIsCreateOpen(true)
              setUserType(activeTab === "internal" ? "internal" : "client")
              setStepIndex(0)
            }}
          >
            Create User
          </Button>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="internal">Internal Users</TabsTrigger>
          <TabsTrigger value="client">Client Users</TabsTrigger>
        </TabsList>

        <TabsContent value="internal" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <CardTitle>Internal Users</CardTitle>
                <p className="text-sm text-muted-foreground">Internal users are global and MFA-enforced.</p>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-border bg-card/60">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>User Type</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Subscription / Scope</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>MFA</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center p-8">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                        </TableCell>
                      </TableRow>
                    ) : filteredUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center p-8 text-muted-foreground">
                          {allUsers.length === 0 ? 'No users found' : 'No users match your filters'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredUsers.map((user) => {
                        const userName = user.name || user.email || 'Unknown'
                        const initials = userName.split(" ").map((part) => part[0]).join("").toUpperCase().slice(0, 2)
                        return (
                          <TableRow key={user.id || user.email} className="h-16 text-sm">
                            <TableCell className="font-semibold text-foreground">
                              <div className="flex items-center gap-3">
                                <Avatar className="h-9 w-9">
                                  <AvatarFallback>
                                    {initials}
                                  </AvatarFallback>
                                </Avatar>
                                <div>
                                  <p className="text-sm font-semibold text-foreground">{userName}</p>
                                  <p className="text-xs text-muted-foreground">{user.email || 'N/A'}</p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{user.type || 'N/A'}</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant={(user.role || '').includes("Admin") ? "default" : "secondary"}>
                                {user.role || 'N/A'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              <div className="space-y-1">
                                <p>{user.subscription || 'N/A'}</p>
                                <p className="text-xs text-muted-foreground">{user.scopeSummary || 'N/A'}</p>
                                {user.scopes && user.scopes.length > 0 && (
                                  <Popover>
                                    <PopoverTrigger asChild>
                                      <button className="text-xs text-muted-foreground underline-offset-4 hover:underline">
                                        View access
                                      </button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-64">
                                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Access Scope
                                      </p>
                                      <div className="mt-2 flex flex-wrap gap-2">
                                        {user.scopes.map((scope, idx) => (
                                          <Badge key={idx} variant="outline">
                                            {scope}
                                          </Badge>
                                        ))}
                                      </div>
                                    </PopoverContent>
                                  </Popover>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant={user.status === "Active" ? "default" : "secondary"}>
                                {user.status || 'N/A'}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                                {user.mfa ? "Enforced" : "Optional"}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-2">
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  className="bg-transparent"
                                  onClick={() => {
                                    setViewingUser(user)
                                    setIsViewDialogOpen(true)
                                  }}
                                >
                                  View
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  className="bg-transparent"
                                  onClick={() => {
                                    setEditingUser(user)
                                    // Map display role to API enum value
                                    let roleValue = ''
                                    if (user.type?.toLowerCase() === 'internal') {
                                      if (user.role === 'Trainee') roleValue = 'internal_trainee'
                                      else if (user.role === 'Security Analyst') roleValue = 'internal_security_analyst'
                                      else if (user.role === 'Super Admin') roleValue = 'internal_super_admin'
                                      else roleValue = user.role || 'internal_security_analyst'
                                    } else {
                                      if (user.role === 'View-Only') roleValue = 'client_view_only'
                                      else if (user.role === 'Custom') roleValue = 'client_custom'
                                      else if (user.role === 'Admin') roleValue = 'client_admin'
                                      else roleValue = user.role || 'client_view_only'
                                    }
                                    setEditUserRole(roleValue)
                                    setIsEditDialogOpen(true)
                                  }}
                                >
                                  Edit
                                </Button>
                                <Button size="sm" variant="ghost">
                                  Suspend
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
              <AuditLogTimeline
                title="Recent Admin Actions"
                entries={[
                  {
                    id: "audit-internal-1",
                    actor: "Security Lead",
                    action: "user.role.updated",
                    time: "2025-10-01 09:10",
                    requiresReason: true,
                  },
                  {
                    id: "audit-internal-2",
                    actor: "Security Lead",
                    action: "user.suspended",
                    time: "2025-10-02 14:22",
                    requiresReason: true,
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="client" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <CardTitle>Client Users</CardTitle>
                <p className="text-sm text-muted-foreground">Client users are scoped by subscription.</p>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-border bg-card/60">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>User Type</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Subscription / Scope</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>MFA</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center p-8">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                        </TableCell>
                      </TableRow>
                    ) : filteredUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center p-8 text-muted-foreground">
                          {allUsers.length === 0 ? 'No users found' : 'No users match your filters'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredUsers.map((user) => {
                        const userName = user.name || user.email || 'Unknown'
                        const initials = userName.split(" ").map((part) => part[0]).join("").toUpperCase().slice(0, 2)
                        return (
                          <TableRow key={user.id || user.email} className="h-16 text-sm">
                            <TableCell className="font-semibold text-foreground">
                              <div className="flex items-center gap-3">
                                <Avatar className="h-9 w-9">
                                  <AvatarFallback>
                                    {initials}
                                  </AvatarFallback>
                                </Avatar>
                                <div>
                                  <p className="text-sm font-semibold text-foreground">{userName}</p>
                                  <p className="text-xs text-muted-foreground">{user.email || 'N/A'}</p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{user.type || 'N/A'}</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant={user.role === "Admin" ? "default" : "secondary"}>
                                {user.role || 'N/A'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              <div className="space-y-1">
                                <p>{user.subscription || 'N/A'}</p>
                                <p className="text-xs text-muted-foreground">{user.scopeSummary || 'N/A'}</p>
                                {user.scopes && user.scopes.length > 0 && (
                                  <Popover>
                                    <PopoverTrigger asChild>
                                      <button className="text-xs text-muted-foreground underline-offset-4 hover:underline">
                                        View access
                                      </button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-64">
                                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Access Scope
                                      </p>
                                      <div className="mt-2 flex flex-wrap gap-2">
                                        {user.scopes.map((scope, idx) => (
                                          <Badge key={idx} variant="outline">
                                            {scope}
                                          </Badge>
                                        ))}
                                      </div>
                                    </PopoverContent>
                                  </Popover>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant={user.status === "Active" ? "default" : "secondary"}>
                                {user.status || 'N/A'}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                                {user.mfa ? "Enforced" : "Optional"}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-2">
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  className="bg-transparent"
                                  onClick={() => {
                                    setViewingUser(user)
                                    setIsViewDialogOpen(true)
                                  }}
                                >
                                  View
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  className="bg-transparent"
                                  onClick={() => {
                                    setEditingUser(user)
                                    // Map display role to API enum value
                                    let roleValue = ''
                                    if (user.type?.toLowerCase() === 'internal') {
                                      if (user.role === 'Trainee') roleValue = 'internal_trainee'
                                      else if (user.role === 'Security Analyst') roleValue = 'internal_security_analyst'
                                      else if (user.role === 'Super Admin') roleValue = 'internal_super_admin'
                                      else roleValue = user.role || 'internal_security_analyst'
                                    } else {
                                      if (user.role === 'View-Only') roleValue = 'client_view_only'
                                      else if (user.role === 'Custom') roleValue = 'client_custom'
                                      else if (user.role === 'Admin') roleValue = 'client_admin'
                                      else roleValue = user.role || 'client_view_only'
                                    }
                                    setEditUserRole(roleValue)
                                    setIsEditDialogOpen(true)
                                  }}
                                >
                                  Edit
                                </Button>
                                <Button size="sm" variant="ghost">
                                  Suspend
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
              <AuditLogTimeline
                title="Recent Client Actions"
                entries={[
                  {
                    id: "audit-client-1",
                    actor: "Account Admin",
                    action: "client.user.role.updated",
                    time: "2025-10-01 11:05",
                    requiresReason: true,
                  },
                  {
                    id: "audit-client-2",
                    actor: "Account Admin",
                    action: "client.user.suspended",
                    time: "2025-10-02 16:40",
                    requiresReason: true,
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog
        open={isCreateOpen}
        onOpenChange={(open) => {
          setIsCreateOpen(open)
          if (!open) resetWizard()
        }}
      >
        <DialogContent className="w-[98vw] max-w-[1440px]">
          <DialogHeader>
            <DialogTitle>Create User</DialogTitle>
          </DialogHeader>

          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-4">
              {steps.map((step, index) => (
                <div key={step} className="space-y-2">
                  <div className={cn("h-1 rounded-full", index <= stepIndex ? "bg-foreground" : "bg-muted")} />
                  <p className={cn("text-xs font-semibold", index === stepIndex ? "text-foreground" : "text-muted-foreground")}>
                    {index + 1}. {step}
                  </p>
                </div>
              ))}
            </div>

            {userType === "" ? (
              <div className="grid gap-4 md:grid-cols-2">
                <Card className="border border-border/80">
                  <CardContent className="space-y-3 p-4">
                    <p className="text-sm font-semibold">Internal User</p>
                    <p className="text-xs text-muted-foreground">Global access for CyberCube teams.</p>
                    <Button className="w-full" onClick={() => setUserType("internal")}>
                      Choose Internal
                    </Button>
                  </CardContent>
                </Card>
                <Card className="border border-border/80">
                  <CardContent className="space-y-3 p-4">
                    <p className="text-sm font-semibold">Client User</p>
                    <p className="text-xs text-muted-foreground">Scoped to a subscription and modules.</p>
                    <Button className="w-full" onClick={() => setUserType("client")}>
                      Choose Client
                    </Button>
                  </CardContent>
                </Card>
              </div>
            ) : null}

            {userType === "internal" && stepIndex === 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Basic Info</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-2">
                  <Input value={internalName} onChange={(event) => setInternalName(event.target.value)} placeholder="Full name" />
                  <Input value={internalEmail} onChange={(event) => setInternalEmail(event.target.value)} placeholder="Email" />
                </CardContent>
              </Card>
            ) : null}

            {userType === "internal" && stepIndex === 1 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Role</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Select value={internalRole} onValueChange={setInternalRole}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["Trainee", "Security Analyst", "Super Admin"].map((role) => (
                        <SelectItem key={role} value={role}>
                          {role}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Role determines access across all subscriptions and products.
                  </p>
                </CardContent>
              </Card>
            ) : null}

            {userType === "internal" && stepIndex === 2 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Security Settings</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between rounded-lg border border-border bg-muted/20 p-3">
                    <div>
                      <p className="text-sm font-semibold">SSO-only</p>
                      <p className="text-xs text-muted-foreground">Restrict to SSO authentication.</p>
                    </div>
                    <Switch checked={internalSsoOnly} onCheckedChange={setInternalSsoOnly} />
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3 text-sm text-muted-foreground">
                    MFA enforced: <span className="text-foreground">Always required</span>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {userType === "internal" && stepIndex === 3 ? (
              <div className="grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
                <Card>
                  <CardHeader>
                    <CardTitle>Review & Invite</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    <p>Name: <span className="text-foreground">{internalName || "Full name"}</span></p>
                    <p>Email: <span className="text-foreground">{internalEmail || "user@company.com"}</span></p>
                    <p>Role: <span className="text-foreground">{internalRole}</span></p>
                    <p>SSO-only: <span className="text-foreground">{internalSsoOnly ? "Enabled" : "Disabled"}</span></p>
                    <Button 
                      className="mt-2 w-full" 
                      onClick={async () => {
                        if (!internalEmail) {
                          toast.error('Email is required')
                          return
                        }
                        
                        // Map role names to enum values
                        const roleMap: Record<string, string> = {
                          'Trainee': 'internal_security_analyst',
                          'Security Analyst': 'internal_security_analyst',
                          'Super Admin': 'internal_super_admin',
                        }
                        
                        const roleInternal = roleMap[internalRole] || 'internal_security_analyst'
                        
                        try {
                          const response = await apiClient.post('/internal/users', {
                            email: internalEmail,
                            roleInternal,
                            ssoOnly: internalSsoOnly,
                          })
                          
                          if (response.error) {
                            toast.error(response.error)
                          } else {
                            toast.success('Internal user created and invited successfully')
                            setIsCreateOpen(false)
                            resetWizard()
                            setInternalEmail("")
                            setInternalName("")
                            setInternalRole("Security Analyst")
                            setInternalSsoOnly(false)
                            fetchUsers()
                          }
                        } catch (err: any) {
                          toast.error(err.message || 'Failed to create internal user')
                        }
                      }}
                    >
                      Invite
                    </Button>
                  </CardContent>
                </Card>
                <AuditLogTimeline
                  title="Audit Preview"
                  entries={[
                    {
                      id: "audit-internal",
                      actor: "You",
                      action: "internal.user.invited",
                      time: "Just now",
                      status: "pending",
                    },
                  ]}
                />
              </div>
            ) : null}

            {userType === "client" && stepIndex === 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Identity</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Subscription</p>
                    <Select value={clientSubscription} onValueChange={setClientSubscription}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select subscription" />
                      </SelectTrigger>
                      <SelectContent>
                        {subscriptions
                          .filter((sub) => sub.status === "Active")
                          .map((sub) => (
                            <SelectItem key={sub.id} value={sub.name}>
                              {sub.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    {selectedSubscription ? (
                      <p className="text-xs text-muted-foreground">
                        Seats: {selectedSubscription.seatsUsed} / {selectedSubscription.seatsTotal}
                      </p>
                    ) : null}
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Full Name <span className="text-destructive">*</span>
                      </p>
                      <Input
                        value={clientFullName}
                        onChange={(event) => setClientFullName(event.target.value)}
                        placeholder="Full name"
                      />
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Email <span className="text-destructive">*</span>
                      </p>
                      <Input
                        value={clientEmail}
                        onChange={(event) => setClientEmail(event.target.value)}
                        placeholder="Email"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Phone Number <span className="text-destructive">*</span>
                      </p>
                      <Input
                        value={clientPhone}
                        onChange={(event) => setClientPhone(event.target.value)}
                        placeholder="+1 555 012 1000"
                      />
                      <p className="text-xs text-muted-foreground">Include country code.</p>
                    </div>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 p-4">
                    <p className="text-sm font-semibold text-foreground">Professional Info (Optional)</p>
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <Input
                        value={clientDesignation}
                        onChange={(event) => setClientDesignation(event.target.value)}
                        placeholder="Designation / Job Title"
                      />
                    </div>
                    <div className="mt-4 space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Social Profiles</p>
                      {clientSocials.map((social) => {
                        const isOther = social.id.startsWith("other")
                        return (
                          <div key={social.id} className="grid gap-2 md:grid-cols-[140px_1fr]">
                            <Input
                              value={social.label}
                              readOnly={!isOther}
                              onChange={(event) =>
                                setClientSocials((prev) =>
                                  prev.map((item) =>
                                    item.id === social.id ? { ...item, label: event.target.value } : item,
                                  ),
                                )
                              }
                            />
                            <Input
                              value={social.value}
                              onChange={(event) =>
                                setClientSocials((prev) =>
                                  prev.map((item) =>
                                    item.id === social.id ? { ...item, value: event.target.value } : item,
                                  ),
                                )
                              }
                              placeholder="https://"
                            />
                          </div>
                        )
                      })}
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-2 bg-transparent"
                        onClick={() =>
                          setClientSocials((prev) => [
                            ...prev,
                            { id: `other-${prev.length + 1}`, label: "Other", value: "" },
                          ])
                        }
                      >
                        Add Profile
                      </Button>
                    </div>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
                    Invite expiry: 7 days.
                  </div>
                  {!seatAvailable ? (
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                      No available seats. Invite will be blocked until seats are increased.
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

            {userType === "client" && stepIndex === 1 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Role</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-3">
                  {(["View-Only", "Custom", "Admin"] as const).map((role) => (
                    <button
                      key={role}
                      className={cn(
                        "rounded-lg border border-border/80 p-4 text-left transition",
                        clientRole === role ? "border-foreground bg-muted/40" : "hover:border-foreground/60",
                      )}
                      onClick={() => setClientRole(role)}
                    >
                      <p className="text-sm font-semibold text-foreground">{role}</p>
                      <p className="mt-2 text-xs text-muted-foreground">{roleSummary[role]}</p>
                    </button>
                  ))}
                </CardContent>
              </Card>
            ) : null}

            {userType === "client" && stepIndex === 2 ? (
              <div className="grid gap-6 xl:grid-cols-[minmax(640px,3fr)_minmax(320px,1fr)]">
                <Card>
                  <CardHeader>
                    <CardTitle>Scope & Module Access</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="rounded-lg border border-border bg-muted/20 p-3 text-sm text-muted-foreground">
                      Scope hierarchy: Subscription → Organization → Domain → Module
                    </div>
                    <Card className="border border-border/80">
                      <CardContent className="space-y-6 p-6">
                        <div className="space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Subscription</p>
                          <div className="rounded-lg border border-border/70 bg-muted/10 p-3 text-sm">
                            {clientSubscription}
                          </div>
                        </div>
                        <Accordion type="multiple" defaultValue={["organizations", "domains", "modules"]}>
                          <AccordionItem value="organizations">
                            <AccordionTrigger>Organizations</AccordionTrigger>
                            <AccordionContent className="space-y-3">
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  size="sm"
                                  variant={scopeAllOrgs ? "secondary" : "outline"}
                                  className="bg-transparent"
                                  onClick={() => setScopeAllOrgs(true)}
                                >
                                  All organizations
                                </Button>
                                <Button
                                  size="sm"
                                  variant={!scopeAllOrgs ? "secondary" : "outline"}
                                  className="bg-transparent"
                                  onClick={() => setScopeAllOrgs(false)}
                                >
                                  Selected organizations
                                </Button>
                              </div>
                              {!scopeAllOrgs ? (
                                <div className="grid gap-3">
                                  {["Northwind Holdings", "Northwind Health"].map((org) => (
                                    <label key={org} className="flex items-start gap-3 rounded-md border border-border/60 bg-muted/10 px-3 py-2 text-sm leading-snug">
                                      <Checkbox />
                                      <span className="min-w-0 break-words">{org}</span>
                                    </label>
                                  ))}
                                </div>
                              ) : null}
                            </AccordionContent>
                          </AccordionItem>
                          <AccordionItem value="domains">
                            <AccordionTrigger>Domains</AccordionTrigger>
                            <AccordionContent>
                              <div className="grid gap-3">
                                {["northwind.com", "northwind.io", "northwindhealth.com"].map((domain) => (
                                  <label key={domain} className="flex items-start gap-3 rounded-md border border-border/60 bg-muted/10 px-3 py-2 text-sm leading-snug">
                                    <Checkbox defaultChecked />
                                    <span className="min-w-0 break-words">{domain}</span>
                                  </label>
                                ))}
                              </div>
                            </AccordionContent>
                          </AccordionItem>
                          <AccordionItem value="modules">
                            <AccordionTrigger>Modules</AccordionTrigger>
                            <AccordionContent>
                              <div className="grid gap-3">
                                {Object.entries(moduleBindings).map(([module, enabled]) => (
                                  <label
                                    key={module}
                                    className="flex items-start justify-between gap-4 rounded-lg border border-border/70 bg-muted/10 px-4 py-3 text-sm"
                                  >
                                    <span className="min-w-0 flex-1 text-sm leading-snug break-words">{module}</span>
                                    <Switch
                                      checked={enabled}
                                      onCheckedChange={(checked) =>
                                        setModuleBindings((prev) => ({ ...prev, [module]: checked }))
                                      }
                                    />
                                  </label>
                                ))}
                              </div>
                            </AccordionContent>
                          </AccordionItem>
                        </Accordion>
                      </CardContent>
                    </Card>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Selected Scope Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <div className="rounded-lg border border-border bg-muted/20 p-3">
                      <p className="text-xs text-muted-foreground">Subscription</p>
                      <p className="text-sm text-foreground">{clientSubscription}</p>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/20 p-3">
                      <p className="text-xs text-muted-foreground">Organizations</p>
                      <p className="text-sm text-foreground">
                        {scopeAllOrgs ? "All organizations" : "Selected organizations"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/20 p-3">
                      <p className="text-xs text-muted-foreground">Modules Selected</p>
                      <p className="text-sm text-foreground">
                        {Object.values(moduleBindings).filter(Boolean).length}
                      </p>
                    </div>
                    <Separator />
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Custom Role Actions</p>
                    {clientRole === "Custom" ? (
                      <>
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.easm_rescan} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, easm_rescan: !prev.easm_rescan }))} />
                          request rescan
                        </label>
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.easm_add_asset} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, easm_add_asset: !prev.easm_add_asset }))} />
                          request add asset
                        </label>
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.easm_comment} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, easm_comment: !prev.easm_comment }))} />
                          comment
                        </label>
                        <Separator className="my-2" />
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.drp_takedown} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, drp_takedown: !prev.drp_takedown }))} />
                          submit takedown request
                        </label>
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.drp_custom_analysis} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, drp_custom_analysis: !prev.drp_custom_analysis }))} />
                          submit custom analysis request
                        </label>
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.drp_comment} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, drp_comment: !prev.drp_comment }))} />
                          comment
                        </label>
                      </>
                    ) : (
                      <div className="rounded-lg border border-border bg-muted/20 p-3 text-muted-foreground">
                        {clientRole === "Admin"
                          ? "Admins can manage users in the same subscription and view credit usage."
                          : "View-only users can read findings and reports only."}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            ) : null}

            {userType === "client" && stepIndex === 3 ? (
              <div className="grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
                <Card>
                  <CardHeader>
                    <CardTitle>Review & Invite</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    <p>Name: <span className="text-foreground">{clientFullName || "Full name"}</span></p>
                    <p>Email: <span className="text-foreground">{clientEmail || "user@client.com"}</span></p>
                    <p>Phone: <span className="text-foreground">{clientPhone || "+1 555 012 1000"}</span></p>
                    <p>Subscription: <span className="text-foreground">{clientSubscription}</span></p>
                    <p>Role: <span className="text-foreground">{clientRole}</span></p>
                    <p>Seat consumption: <span className="text-foreground">On accept invite</span></p>
                    {!seatAvailable ? (
                      <p className="text-xs text-amber-200">Seat capacity reached. Invite blocked.</p>
                    ) : null}
                    <div className="mt-4 grid gap-2">
                      <Button 
                        className="w-full" 
                        disabled={!seatAvailable || !clientEmail || !clientFullName}
                        onClick={async () => {
                          if (!clientEmail || !clientFullName) {
                            toast.error('Email and full name are required')
                            return
                          }
                          
                          // Extract first and last name
                          const nameParts = clientFullName.trim().split(' ')
                          const firstname = nameParts[0] || ''
                          const lastname = nameParts.slice(1).join(' ') || firstname
                          const username = clientEmail.split('@')[0] || clientEmail
                          
                          // Map role to API enum
                          const roleMap: Record<string, string> = {
                            'View-Only': 'CLIENT_VIEW_ONLY',
                            'Custom': 'CLIENT_CUSTOM',
                            'Admin': 'CLIENT_ADMIN',
                          }
                          const roles = clientRole ? [roleMap[clientRole] || 'CLIENT_VIEW_ONLY'] : undefined
                          
                          try {
                            // Create user via POST /users
                            const response = await apiClient.post('/users', {
                              firstname,
                              lastname,
                              username,
                              email: clientEmail,
                              userType: 'CLIENT' as const,
                              roles: roles,
                            })
                            
                            if (response.error) {
                              toast.error(response.error)
                            } else {
                              toast.success('User created successfully')
                              setIsCreateOpen(false)
                              resetWizard()
                              setClientEmail("")
                              setClientFullName("")
                              setClientPhone("")
                              setClientSubscription("")
                              setClientRole("View-Only")
                              fetchUsers()
                            }
                          } catch (err: any) {
                            toast.error(err.message || 'Failed to create user')
                          }
                        }}
                      >
                        Create User
                      </Button>
                      <Button variant="outline" className="w-full bg-transparent">
                        Save as Draft
                      </Button>
                    </div>
                  </CardContent>
                </Card>
                <AuditLogTimeline
                  title="Audit Preview"
                  entries={[
                    {
                      id: "audit-client",
                      actor: "You",
                      action: "client.user.invited",
                      time: "Just now",
                      status: "pending",
                    },
                  ]}
                />
              </div>
            ) : null}
          </div>

          {userType ? (
            <div className="flex items-center justify-between">
              <Button variant="outline" className="bg-transparent" onClick={goBack} disabled={stepIndex === 0}>
                Back
              </Button>
              <Button
                onClick={() => {
                  if (stepIndex < steps.length - 1) {
                    goNext()
                  }
                }}
                disabled={stepIndex >= steps.length - 1}
              >
                Next
              </Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* View User Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>User Details</DialogTitle>
            <DialogDescription>
              View user information and access details.
            </DialogDescription>
          </DialogHeader>
          {viewingUser && (
            <div className="space-y-4 py-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <p className="text-sm font-medium">{viewingUser.name || 'N/A'}</p>
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <p className="text-sm font-medium">{viewingUser.email || 'N/A'}</p>
                </div>
                <div className="space-y-2">
                  <Label>Username</Label>
                  <p className="text-sm font-medium">{viewingUser.username || 'N/A'}</p>
                </div>
                <div className="space-y-2">
                  <Label>User Type</Label>
                  <Badge variant="outline">{viewingUser.type || viewingUser.userType || 'N/A'}</Badge>
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Badge variant={viewingUser.role === "Admin" ? "default" : "secondary"}>
                    {viewingUser.role || 'N/A'}
                  </Badge>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Badge variant={viewingUser.status === "Active" ? "default" : "secondary"}>
                    {viewingUser.status || 'N/A'}
                  </Badge>
                </div>
                <div className="space-y-2">
                  <Label>MFA</Label>
                  <p className="text-sm font-medium">{viewingUser.mfa ? 'Enforced' : 'Optional'}</p>
                </div>
                <div className="space-y-2">
                  <Label>Subscription</Label>
                  <p className="text-sm font-medium">{viewingUser.subscription || 'N/A'}</p>
                </div>
              </div>
              {viewingUser.scopes && viewingUser.scopes.length > 0 && (
                <div className="space-y-2">
                  <Label>Access Scopes</Label>
                  <div className="flex flex-wrap gap-2">
                    {viewingUser.scopes.map((scope, idx) => (
                      <Badge key={idx} variant="outline">{scope}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsViewDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User Role</DialogTitle>
            <DialogDescription>
              Update the role for {editingUser?.name || editingUser?.email || 'this user'}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="editUserRole">Role *</Label>
              <Select value={editUserRole} onValueChange={setEditUserRole}>
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {editingUser?.type?.toLowerCase() === 'internal' ? (
                    <>
                      <SelectItem value="internal_trainee">Trainee</SelectItem>
                      <SelectItem value="internal_security_analyst">Security Analyst</SelectItem>
                      <SelectItem value="internal_super_admin">Super Admin</SelectItem>
                    </>
                  ) : (
                    <>
                      <SelectItem value="client_view_only">View-Only</SelectItem>
                      <SelectItem value="client_custom">Custom</SelectItem>
                      <SelectItem value="client_admin">Admin</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!editingUser?.id || !editUserRole) {
                  toast.error('User ID and role are required')
                  return
                }
                setIsSavingEdit(true)
                try {
                  if (editingUser.type?.toLowerCase() === 'internal') {
                    // Update internal user role
                    const response = await apiClient.put(`/internal/users/${editingUser.id}/role`, {
                      roleInternal: editUserRole,
                    })
                    if (response.error) {
                      toast.error(response.error)
                    } else {
                      toast.success('User role updated successfully')
                      setIsEditDialogOpen(false)
                      fetchUsers()
                    }
                  } else {
                    // For client users, we need to find their subscription and update role there
                    // This is a simplified version - in production, you'd need to handle multiple subscriptions
                    toast.info('Client user role updates require subscription context. Please update from the subscription page.')
                    setIsEditDialogOpen(false)
                  }
                } catch (err: any) {
                  const errorMsg = err?.response?.data?.message || err?.message || 'Failed to update user role'
                  const errorText = Array.isArray(errorMsg) ? errorMsg.join('. ') : errorMsg
                  toast.error(errorText)
                } finally {
                  setIsSavingEdit(false)
                }
              }}
              disabled={isSavingEdit || !editUserRole}
            >
              {isSavingEdit ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
