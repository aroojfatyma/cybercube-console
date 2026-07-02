"use client"

import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Card, CardContent } from "@/components/ui/card"

const helpSections = [
  {
    id: "access",
    title: "Access & Roles",
    content: "Review access roles and ensure analysts have the correct permissions for CTI workflows.",
  },
  {
    id: "claims",
    title: "Adversary Claims",
    content: "Use the claims list to track new adversary statements and generate reports for leadership.",
  },
  {
    id: "rules",
    title: "Rules Lab",
    content: "Sigma and YARA rules remain read-only. Use copy or download actions for deployment.",
  },
]

export default function HelpPage() {
  return (
    <div className="space-y-6">
      <CubeIntelPageHeader title="Help" description="Guidance for CubeIntel workflows and operations." />

      <Card>
        <CardContent className="pt-6">
          <Accordion type="single" collapsible>
            {helpSections.map((section) => (
              <AccordionItem key={section.id} value={section.id}>
                <AccordionTrigger>{section.title}</AccordionTrigger>
                <AccordionContent>{section.content}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>
    </div>
  )
}
