"use client"

import { useMemo, useState } from "react"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import { ArrowLeft, Calendar, MessageSquare, Paperclip, Send, CheckCircle2, Clock, Bot } from "lucide-react"
import Link from "next/link"

// Mock data
const remediationData = {
  id: "ISS-002",
  title: "SQL Injection Vulnerability",
  asset: "api.company.com",
  severity: "critical",
  status: "in-progress",
  assignee: { name: "Sarah Johnson", avatar: "SJ", email: "sarah.j@company.com" },
  dueDate: "2024-06-08",
  progress: 65,
  tasks: [
    { id: 1, title: "Use parameterized queries", completed: true },
    { id: 2, title: "Implement input validation", completed: true },
    { id: 3, title: "Apply least privilege", completed: false },
    { id: 4, title: "Enable query logging", completed: false },
    { id: 5, title: "Deploy WAF", completed: false },
  ],
  recommendations: [
    "Lock down database permissions to least-privilege roles",
    "Add server-side input schema validation at the API edge",
    "Enable query logging with alerting for suspicious patterns",
  ],
  chat: [
    {
      role: "assistant",
      name: "Remediation Assistant",
      time: "Just now",
      content:
        "I can walk you through the fix. Want a step-by-step plan tailored to your stack, or quick wins you can deploy today?",
    },
    {
      role: "user",
      name: "You",
      time: "Just now",
      content: "Quick wins please.",
    },
    {
      role: "assistant",
      name: "Remediation Assistant",
      time: "Just now",
      content:
        "Start with DB least-privilege, add API input validation, then enable query logging with alerts. I can provide checklists for each.",
    },
  ],
  comments: [
    {
      user: "Sarah Johnson",
      avatar: "SJ",
      date: "2 hours ago",
      content: "Completed parameterized queries for auth endpoints. Moving to input validation next.",
    },
    { user: "Mike Chen", avatar: "MC", date: "5 hours ago", content: "Great progress! Keep it up." },
  ],
}

type ChatMessage = {
  role: "assistant" | "user"
  name: string
  time: string
  content: string
}

export default function RemediationDetailPage({ params }: { params: { id: string } }) {
  const { id: _id } = params
  const [messages, setMessages] = useState<ChatMessage[]>(remediationData.chat)
  const [input, setInput] = useState("")

  const assistantName = "Remediation Assistant"

  const assistantSuggestions = useMemo(
    () => [
      "I can provide a step-by-step checklist or map this to your CI/CD pipeline. Which do you prefer?",
      "I can draft acceptance criteria and test cases for each step.",
      "I can prioritize quick wins and estimate effort per task.",
    ],
    []
  )

  const getAssistantReply = (text: string) => {
    const normalized = text.toLowerCase()
    if (normalized.includes("checklist")) {
      return "Here is a quick checklist: lock down DB privileges, validate inputs, enable query logging, deploy WAF."
    }
    if (normalized.includes("ci") || normalized.includes("cd") || normalized.includes("pipeline")) {
      return "Add validation and security tests to CI, block deploys on SQLi rules, then add WAF config checks."
    }
    if (normalized.includes("quick")) {
      return "Quick wins: DB least privilege, API validation at the edge, and query logging with alerts."
    }
    return assistantSuggestions[Math.floor(Math.random() * assistantSuggestions.length)]
  }

  const pushMessage = (message: ChatMessage) => {
    setMessages((prev) => [...prev, message])
  }

  const sendMessage = (text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return

    pushMessage({
      role: "user",
      name: "You",
      time: "Just now",
      content: trimmed,
    })

    pushMessage({
      role: "assistant",
      name: assistantName,
      time: "Just now",
      content: getAssistantReply(trimmed),
    })
  }

  const handleSend = () => {
    sendMessage(input)
    setInput("")
  }

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          <Link href="/cubesight/remediation">
            <Button variant="ghost" className="mb-4">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Workflow
            </Button>
          </Link>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-2xl">{remediationData.title}</CardTitle>
                      <p className="mt-2 text-muted-foreground">{remediationData.asset}</p>
                    </div>
                    <Badge variant="destructive">{remediationData.severity}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-sm font-medium">Overall Progress</span>
                      <span className="text-sm text-muted-foreground">{remediationData.progress}%</span>
                    </div>
                    <Progress value={remediationData.progress} className="h-2" />
                  </div>

                  <Separator />

                  <div>
                    <h3 className="mb-4 font-semibold">Remediation Tasks</h3>
                    <div className="space-y-3">
                      {remediationData.tasks.map((task) => (
                        <div
                          key={task.id}
                          className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-accent"
                        >
                          <CheckCircle2
                            className={`h-5 w-5 ${task.completed ? "text-chart-3" : "text-muted-foreground"}`}
                          />
                          <span className={task.completed ? "line-through" : ""}>{task.title}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Bot className="h-5 w-5" />
                    Remediation Assistant
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Chat to get guided recommendations and turn them into actionable steps.
                  </p>
                  <div className="space-y-3">
                    {messages.map((message, index) => (
                      <div
                        key={`${message.role}-${index}`}
                        className={`rounded-lg border border-border p-3 ${
                          message.role === "user" ? "bg-accent/40" : "bg-background"
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{message.name}</span>
                          <span>{message.time}</span>
                        </div>
                        <p className="mt-2 text-sm">{message.content}</p>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">Recommended next steps</p>
                    <div className="flex flex-wrap gap-2">
                      {remediationData.recommendations.map((step) => (
                        <Button
                          key={step}
                          variant="outline"
                          size="sm"
                          className="bg-transparent"
                          onClick={() => sendMessage(`Please expand on: ${step}.`)}
                        >
                          {step}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Textarea
                      placeholder="Ask for guidance or request a checklist..."
                      rows={3}
                      value={input}
                      onChange={(event) => setInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                          event.preventDefault()
                          handleSend()
                        }
                      }}
                    />
                    <Button className="w-full" onClick={handleSend}>
                      <Send className="mr-2 h-4 w-4" />
                      Send to Assistant
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MessageSquare className="h-5 w-5" />
                    Activity & Comments
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {remediationData.comments.map((comment, index) => (
                    <div key={index} className="flex gap-3">
                      <Avatar>
                        <AvatarFallback>{comment.avatar}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{comment.user}</span>
                          <span className="text-sm text-muted-foreground">{comment.date}</span>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{comment.content}</p>
                      </div>
                    </div>
                  ))}
                  <Separator />
                  <div className="space-y-2">
                    <Textarea placeholder="Add a comment..." rows={3} />
                    <Button className="w-full">
                      <Send className="mr-2 h-4 w-4" />
                      Post Comment
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <p className="text-sm text-muted-foreground">Assigned To</p>
                    <div className="mt-2 flex items-center gap-2">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="text-xs">{remediationData.assignee.avatar}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{remediationData.assignee.name}</p>
                        <p className="text-xs text-muted-foreground">{remediationData.assignee.email}</p>
                      </div>
                    </div>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Due Date</span>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      <span className="text-sm font-medium">{remediationData.dueDate}</span>
                    </div>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Status</span>
                    <Badge className="bg-primary">{remediationData.status}</Badge>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Quick Actions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button className="w-full bg-transparent" variant="outline">
                    <Clock className="mr-2 h-4 w-4" />
                    Change Due Date
                  </Button>
                  <Button className="w-full bg-transparent" variant="outline">
                    <Paperclip className="mr-2 h-4 w-4" />
                    Add Attachment
                  </Button>
                  <Button className="w-full">Mark as Complete</Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
