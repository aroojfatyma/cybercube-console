"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, BookOpen, ImagePlus, Pencil, Save, Search, Sparkles, Trash2 } from "lucide-react"

type DocTopic = {
  id: string
  title: string
  description: string
  screenshots: string[]
}

type DocSection = {
  id: string
  title: string
  description: string
  topics: DocTopic[]
}

const defaultSections: DocSection[] = [
  {
    id: "getting-started",
    title: "Getting Started",
    description:
      "Welcome to CyberCube. Use the platform selector on the landing page to enter CubeSight, CubeX, or upcoming platforms.",
    topics: [
      {
        id: "platform-switching",
        title: "Platform Switching",
        description: "Use the Platforms button to move between CubeSight, CubeX, and future platforms.",
        screenshots: [],
      },
    ],
  },
  {
    id: "cubesight",
    title: "CubeSight (EASM)",
    description:
      "Track external assets, issues, remediation workflows, and monitoring intelligence. Use dashboards to prioritize risk and respond quickly.",
    topics: [
      {
        id: "asset-inventory",
        title: "Asset Inventory",
        description: "Review discovered assets and prioritize exposed services.",
        screenshots: [],
      },
    ],
  },
  {
    id: "cubex",
    title: "CubeX (Brand Protection)",
    description:
      "Monitor impersonation, social threats, and takedown workflows. Use Threats Hub for incident management and Mitigation Hub for takedown requests.",
    topics: [
      {
        id: "threats-hub",
        title: "Threats Hub",
        description: "Manage incidents, review evidence, and trigger takedowns.",
        screenshots: [],
      },
    ],
  },
  {
    id: "cubeintel",
    title: "CubeIntel (Coming Soon)",
    description:
      "Dark web and threat intelligence platform to correlate global risks with your organization footprint.",
    topics: [],
  },
  {
    id: "cubevision",
    title: "CubeVISION (Coming Soon)",
    description:
      "Security visibility layer for unified signals and live operational insights across all platforms.",
    topics: [],
  },
]

export default function DocumentationPage() {
  const storageKey = "cybercube-docs"
  const [sections, setSections] = useState(defaultSections)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, { title: string; description: string }>>({})
  const [topicDrafts, setTopicDrafts] = useState<Record<string, { title: string; description: string }>>({})
  const [newTitle, setNewTitle] = useState("")
  const [newDescription, setNewDescription] = useState("")
  const [newTopicTitle, setNewTopicTitle] = useState<Record<string, string>>({})
  const [newTopicDescription, setNewTopicDescription] = useState<Record<string, string>>({})
  const [query, setQuery] = useState("")

  useEffect(() => {
    const stored = window.localStorage.getItem(storageKey)
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setSections(parsed)
        }
      } catch {
        // Ignore invalid storage data.
      }
    }
  }, [])

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(sections))
  }, [sections])

  const activeDraft = useMemo(
    () => (editingId ? drafts[editingId] : null),
    [drafts, editingId]
  )
  const activeTopicDraft = useMemo(
    () => (editingTopicId ? topicDrafts[editingTopicId] : null),
    [topicDrafts, editingTopicId]
  )

  const startEdit = (id: string, title: string, description: string) => {
    setEditingId(id)
    setDrafts((prev) => ({ ...prev, [id]: { title, description } }))
  }

  const saveEdit = (id: string) => {
    const draft = drafts[id]
    if (!draft) return
    setSections((prev) =>
      prev.map((section) => (section.id === id ? { ...section, ...draft } : section))
    )
    setEditingId(null)
  }

  const startTopicEdit = (topicId: string, title: string, description: string) => {
    setEditingTopicId(topicId)
    setTopicDrafts((prev) => ({ ...prev, [topicId]: { title, description } }))
  }

  const saveTopicEdit = (topicId: string) => {
    const draft = topicDrafts[topicId]
    if (!draft) return
    setSections((prev) =>
      prev.map((section) => ({
        ...section,
        topics: section.topics.map((topic) => (topic.id === topicId ? { ...topic, ...draft } : topic)),
      }))
    )
    setEditingTopicId(null)
  }

  const deleteSection = (id: string) => {
    setSections((prev) => prev.filter((section) => section.id !== id))
    if (editingId === id) setEditingId(null)
  }

  const deleteTopic = (topicId: string) => {
    setSections((prev) =>
      prev.map((section) => ({
        ...section,
        topics: section.topics.filter((topic) => topic.id !== topicId),
      }))
    )
    if (editingTopicId === topicId) setEditingTopicId(null)
  }

  const addSection = () => {
    const title = newTitle.trim()
    const description = newDescription.trim()
    if (!title || !description) return
    const id = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`
    setSections((prev) => [{ id, title, description, topics: [] }, ...prev])
    setNewTitle("")
    setNewDescription("")
  }

  const addTopic = (sectionId: string) => {
    const title = (newTopicTitle[sectionId] ?? "").trim()
    const description = (newTopicDescription[sectionId] ?? "").trim()
    if (!title || !description) return
    const id = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`
    setSections((prev) =>
      prev.map((section) =>
        section.id === sectionId
          ? { ...section, topics: [{ id, title, description, screenshots: [] }, ...section.topics] }
          : section
      )
    )
    setNewTopicTitle((prev) => ({ ...prev, [sectionId]: "" }))
    setNewTopicDescription((prev) => ({ ...prev, [sectionId]: "" }))
  }

  const handleScreenshotUpload = (sectionId: string, topicId: string, file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result
      if (typeof result !== "string") return
      setSections((prev) =>
        prev.map((section) =>
          section.id === sectionId
            ? {
                ...section,
                topics: section.topics.map((topic) =>
                  topic.id === topicId ? { ...topic, screenshots: [...topic.screenshots, result] } : topic
                ),
              }
            : section
        )
      )
    }
    reader.readAsDataURL(file)
  }

  const removeScreenshot = (sectionId: string, topicId: string, index: number) => {
    setSections((prev) =>
      prev.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              topics: section.topics.map((topic) =>
                topic.id === topicId
                  ? { ...topic, screenshots: topic.screenshots.filter((_, i) => i !== index) }
                  : topic
              ),
            }
          : section
      )
    )
  }

  const filteredSections = useMemo(() => {
    if (!query.trim()) return sections
    const term = query.toLowerCase()
    return sections
      .map((section) => {
        const sectionMatch =
          section.title.toLowerCase().includes(term) || section.description.toLowerCase().includes(term)
        const topics = section.topics.filter(
          (topic) =>
            topic.title.toLowerCase().includes(term) || topic.description.toLowerCase().includes(term)
        )
        if (sectionMatch) return section
        if (topics.length === 0) return null
        return { ...section, topics }
      })
      .filter(Boolean) as DocSection[]
  }, [query, sections])

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(123,90,176,0.18),_transparent_55%)]">
      <div className="min-h-screen bg-[linear-gradient(160deg,_rgba(16,12,24,0.96)_0%,_rgba(38,28,64,0.98)_50%,_rgba(22,16,40,0.98)_100%)]">
        <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-8 px-6 py-16 text-foreground">
          <div className="flex items-center justify-between">
            <Button asChild variant="ghost" className="text-muted-foreground">
              <Link href="/" className="flex items-center gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back to Platforms
              </Link>
            </Button>
            <Badge variant="secondary" className="gap-2">
              <BookOpen className="h-3.5 w-3.5" />
              Documentation
            </Badge>
          </div>

          <div className="space-y-4">
            <h1 className="text-4xl font-semibold">Platform Walkthrough</h1>
            <p className="max-w-2xl text-sm text-muted-foreground md:text-base">
              A guided overview of CyberCube products, core workflows, and how your teams can navigate the ecosystem.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
            <aside className="space-y-4">
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search docs..."
                    className="pl-10"
                  />
                </div>
                <p className="text-xs text-muted-foreground">Search sections and topics.</p>
              </div>
              <div className="rounded-xl border border-border bg-white/5 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sections</p>
                <div className="mt-3 space-y-2 text-sm">
                  {filteredSections.map((section) => (
                    <a key={section.id} href={`#${section.id}`} className="block text-muted-foreground hover:text-foreground">
                      {section.title}
                    </a>
                  ))}
                </div>
              </div>
              <Card className="bg-white/5">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Sparkles className="h-4 w-4" />
                    Add Section
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  <Input
                    value={newTitle}
                    onChange={(event) => setNewTitle(event.target.value)}
                    placeholder="Section title"
                  />
                  <Textarea
                    value={newDescription}
                    onChange={(event) => setNewDescription(event.target.value)}
                    placeholder="Write a short walkthrough or explanation..."
                    rows={4}
                  />
                  <Button onClick={addSection} className="w-full">
                    Add Section
                  </Button>
                  <p className="text-xs text-muted-foreground">Changes are saved locally.</p>
                </CardContent>
              </Card>
            </aside>

            <div className="space-y-6">
              {filteredSections.map((section) => (
                <Card key={section.id} id={section.id} className="bg-white/5">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-lg">{section.title}</CardTitle>
                      <div className="flex items-center gap-2">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => startEdit(section.id, section.title, section.description)}
                          aria-label={`Edit ${section.title}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteSection(section.id)}
                          aria-label={`Delete ${section.title}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm text-muted-foreground">
                    {editingId === section.id && activeDraft ? (
                      <div className="space-y-3">
                        <Input
                          value={activeDraft.title}
                          onChange={(event) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [section.id]: { ...prev[section.id], title: event.target.value },
                            }))
                          }
                          placeholder="Section title"
                        />
                        <Textarea
                          value={activeDraft.description}
                          onChange={(event) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [section.id]: { ...prev[section.id], description: event.target.value },
                            }))
                          }
                          placeholder="Section description"
                          rows={4}
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => saveEdit(section.id)}>
                            <Save className="mr-2 h-4 w-4" />
                            Save
                          </Button>
                          <Button size="sm" variant="outline" className="bg-transparent" onClick={() => setEditingId(null)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p>{section.description}</p>
                    )}

                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Topics</p>
                      {section.topics.length === 0 && (
                        <p className="text-xs text-muted-foreground">No topics yet.</p>
                      )}
                      {section.topics.map((topic) => (
                        <Card key={topic.id} className="border border-border bg-card/40">
                          <CardHeader>
                            <div className="flex items-center justify-between gap-2">
                              <CardTitle className="text-base">{topic.title}</CardTitle>
                              <div className="flex items-center gap-2">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => startTopicEdit(topic.id, topic.title, topic.description)}
                                  aria-label={`Edit ${topic.title}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => deleteTopic(topic.id)}
                                  aria-label={`Delete ${topic.title}`}
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </div>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-3 text-sm text-muted-foreground">
                            {editingTopicId === topic.id && activeTopicDraft ? (
                              <div className="space-y-3">
                                <Input
                                  value={activeTopicDraft.title}
                                  onChange={(event) =>
                                    setTopicDrafts((prev) => ({
                                      ...prev,
                                      [topic.id]: { ...prev[topic.id], title: event.target.value },
                                    }))
                                  }
                                  placeholder="Topic title"
                                />
                                <Textarea
                                  value={activeTopicDraft.description}
                                  onChange={(event) =>
                                    setTopicDrafts((prev) => ({
                                      ...prev,
                                      [topic.id]: { ...prev[topic.id], description: event.target.value },
                                    }))
                                  }
                                  placeholder="Topic description"
                                  rows={3}
                                />
                                <div className="flex gap-2">
                                  <Button size="sm" onClick={() => saveTopicEdit(topic.id)}>
                                    <Save className="mr-2 h-4 w-4" />
                                    Save
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="bg-transparent"
                                    onClick={() => setEditingTopicId(null)}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <p>{topic.description}</p>
                            )}

                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                  Screenshots
                                </p>
                                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground hover:text-foreground">
                                  <ImagePlus className="h-4 w-4" />
                                  Add
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(event) =>
                                      handleScreenshotUpload(section.id, topic.id, event.target.files?.[0])
                                    }
                                  />
                                </label>
                              </div>
                              {topic.screenshots.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No screenshots added yet.</p>
                              ) : (
                                <div className="grid gap-2 md:grid-cols-2">
                                  {topic.screenshots.map((src, index) => (
                                    <div key={`${topic.id}-shot-${index}`} className="group relative overflow-hidden rounded-lg border border-border">
                                      <img src={src} alt={`${topic.title} screenshot ${index + 1}`} className="h-32 w-full object-cover" />
                                      <button
                                        type="button"
                                        onClick={() => removeScreenshot(section.id, topic.id, index)}
                                        className="absolute right-2 top-2 rounded-md bg-black/60 px-2 py-1 text-xs text-white opacity-0 transition group-hover:opacity-100"
                                      >
                                        Remove
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>

                    <Card className="border border-dashed border-border bg-card/30">
                      <CardHeader>
                        <CardTitle className="text-sm">Add Topic</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <Input
                          value={newTopicTitle[section.id] ?? ""}
                          onChange={(event) =>
                            setNewTopicTitle((prev) => ({ ...prev, [section.id]: event.target.value }))
                          }
                          placeholder="Topic title"
                        />
                        <Textarea
                          value={newTopicDescription[section.id] ?? ""}
                          onChange={(event) =>
                            setNewTopicDescription((prev) => ({ ...prev, [section.id]: event.target.value }))
                          }
                          placeholder="Topic description"
                          rows={3}
                        />
                        <Button size="sm" onClick={() => addTopic(section.id)}>
                          Add Topic
                        </Button>
                      </CardContent>
                    </Card>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
