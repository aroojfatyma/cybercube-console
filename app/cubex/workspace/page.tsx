"use client"

import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useDomainWatch } from "@/hooks/use-domain-watch"
import { useSocialMedia } from "@/hooks/use-social-media"
import { useDataExposure } from "@/hooks/use-data-exposure"
import { useMaliciousSites } from "@/hooks/use-malicious-sites"
import { useFakeAds } from "@/hooks/use-fake-ads"
import { useFakeHiring } from "@/hooks/use-fake-hiring"
import { useRogueApps } from "@/hooks/use-rogue-apps"
import { useLeadGeneration } from "@/hooks/use-lead-generation"
import { useEmailFraud } from "@/hooks/use-email-fraud"
import { useFakeLocation } from "@/hooks/use-fake-location"
import { useMalware } from "@/hooks/use-malware"
import { apiClient } from "@/lib/api-client"
import { addPromotedIncident, enablePreAuthorizationRules, getInitialIncidentStatus, normalizeIncidentType } from "@/lib/pre-authorization"
import { cn } from "@/lib/utils"
import {
  BadgeCheck,
  Bug,
  Edit,
  Globe,
  MailWarning,
  MapPin,
  Megaphone,
  Network,
  ShieldAlert,
  Smartphone,
  Trash2,
  Users,
  X,
} from "lucide-react"

const workspaceSections = [
  {
    label: "Domain Watch",
    icon: Globe,
    description: "Monitor suspicious domains that imitate brand infrastructure.",
    subsections: ["Impersonated Domain"],
  },
  {
    label: "Social Media",
    icon: Users,
    description: "Track social impersonation and reputation drift across platforms.",
    subsections: ["Brand Impersonation", "VVIP Impersonation"],
  },
  {
    label: "Data Exposure",
    icon: Network,
    description: "Investigate leaked or exposed data across the open web and dark web.",
    subsections: [
      "Exposed Docs",
      "Exposed Emails",
      "Exposed Tokens",
      "Exposed Repositories",
      "Exposed Buckets",
      "Exposed Pastes",
    ],
  },
  {
    label: "Malicious Sites",
    icon: ShieldAlert,
    description: "Review phishing, clones, and malicious redirect infrastructure.",
    subsections: ["Phishing", "Bogus Site", "Clone Site", "Fake Survey", "Malicious Redirect"],
  },
  {
    label: "Fake Ads",
    icon: Megaphone,
    description: "Monitor paid placements abusing brand keywords.",
    subsections: ["Social Media Ads", "Google Ads"],
  },
  {
    label: "Fake Hiring",
    icon: MailWarning,
    description: "Identify fraudulent recruitment and HR outreach.",
    subsections: [],
  },
  {
    label: "Rogue Apps",
    icon: Smartphone,
    description: "Surface mobile apps mimicking official properties.",
    subsections: [],
  },
  {
    label: "Lead Generation",
    icon: BadgeCheck,
    description: "Assess suspicious lead capture flows and forms.",
    subsections: [],
  },
  {
    label: "Email Fraud",
    icon: MailWarning,
    description: "Review spoofed emails and phishing campaigns.",
    subsections: [],
  },
  {
    label: "Fake Location",
    icon: MapPin,
    description: "Monitor fake listings and location spoofing.",
    subsections: [],
  },
  {
    label: "Malware",
    icon: Bug,
    description: "Track malicious payloads tied to brand abuse.",
    subsections: [],
  },
]

const findings = [
  {
    id: "FND-2401",
    section: "Domain Watch",
    subsection: "Impersonated Domain",
    title: "Support portal clone using login keyword",
    url: "https://brand-support-login.io",
    severity: "High",
    status: "In-Review",
    source: "CyberCube",
    created: "2025-09-24 10:12:11",
    modified: "2025-09-24 11:40:02",
    evidence: {
      screenshots: ["/placeholder.jpg", "/placeholder.jpg"],
      text: "Clone login flow with payment redirect to external processor.",
    },
    metadata: {
      platform: "Web",
      type: "Impersonated Domain",
      tags: ["login", "brand", "support"],
    },
    notes: "Analyst flagged credential capture risk. Awaiting takedown vendor response.",
  },
  {
    id: "FND-2408",
    section: "Social Media",
    subsection: "Brand Impersonation",
    title: "Fake Instagram account soliciting customers",
    url: "https://instagram.com/brand-support-live",
    severity: "Critical",
    status: "In-Review",
    source: "External",
    created: "2025-09-24 09:22:31",
    modified: "2025-09-24 10:05:18",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Profile mirrors official branding, DM scripts shared with customers.",
    },
    metadata: {
      platform: "Instagram",
      type: "Brand Impersonation",
      tags: ["social", "impersonation"],
    },
    notes: "Needs escalation to social response team.",
  },
  {
    id: "FND-2414",
    section: "Data Exposure",
    subsection: "Exposed Tokens",
    title: "Token leak in public code repository",
    url: "https://github.com/example/repo/blob/main/.env",
    severity: "High",
    status: "Monitoring",
    source: "Automated",
    created: "2025-09-23 16:11:02",
    modified: "2025-09-23 19:41:10",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Access token found in plaintext with production permissions.",
    },
    metadata: {
      platform: "GitHub",
      type: "Exposed Tokens",
      tags: ["token", "repo", "credentials"],
    },
    notes: "Rotation requested. Waiting for owner confirmation.",
  },
  {
    id: "FND-2426",
    section: "Fake Ads",
    subsection: "Google Ads",
    title: "Ad redirecting to unofficial payment portal",
    url: "https://ads.google.com/fake-brand-offer",
    severity: "Medium",
    status: "In-Review",
    source: "Manual",
    created: "2025-09-23 12:18:55",
    modified: "2025-09-23 13:01:04",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Ad copy mirrors brand promotions. Redirect to cloned payment page.",
    },
    metadata: {
      platform: "Google Ads",
      type: "Fake Ads",
      tags: ["ads", "payment", "redirect"],
    },
    notes: "Need screenshot evidence uploaded for abuse report.",
  },
  {
    id: "FND-2431",
    section: "Fake Hiring",
    subsection: "",
    title: "Fraudulent recruiter using brand name",
    url: "mailto:jobs@brand-careers.net",
    severity: "Low",
    status: "Approved",
    source: "External",
    created: "2025-09-21 17:09:10",
    modified: "2025-09-21 17:55:42",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Email referenced non-existent roles and requested onboarding fees.",
    },
    metadata: {
      platform: "Email",
      type: "Fake Hiring",
      tags: ["email", "recruitment"],
    },
    notes: "Confirmed to be unrelated. Marked as disregarded.",
  },
  {
    id: "FND-2440",
    section: "Social Media",
    subsection: "VVIP Impersonation",
    title: "Executive spoof profile contacting vendors",
    url: "https://linkedin.com/in/brand-ceo-live",
    severity: "High",
    status: "Monitoring",
    source: "CyberCube",
    created: "2025-09-24 12:20:09",
    modified: "2025-09-24 14:05:44",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Profile uses executive photo and sends urgent procurement requests.",
    },
    metadata: {
      platform: "LinkedIn",
      type: "VVIP Impersonation",
      tags: ["executive", "vendor", "social"],
    },
    notes: "Monitoring until takedown response received.",
  },
  {
    id: "FND-2452",
    section: "Data Exposure",
    subsection: "Exposed Docs",
    title: "Customer contract shared publicly",
    url: "https://docs.example.com/shared/contract.pdf",
    severity: "Medium",
    status: "In-Review",
    source: "External",
    created: "2025-09-23 18:12:31",
    modified: "2025-09-23 18:45:20",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Document contains pricing and customer identifiers.",
    },
    metadata: {
      platform: "Docs",
      type: "Exposed Docs",
      tags: ["document", "exposure"],
    },
    notes: "Owner contacted to revoke sharing.",
  },
  {
    id: "FND-2458",
    section: "Data Exposure",
    subsection: "Exposed Emails",
    title: "Email list posted on forum",
    url: "https://forum.example.com/post/5581",
    severity: "Medium",
    status: "Monitoring",
    source: "Automated",
    created: "2025-09-23 07:18:04",
    modified: "2025-09-23 08:10:55",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "List includes internal and partner email addresses.",
    },
    metadata: {
      platform: "Forum",
      type: "Exposed Emails",
      tags: ["email", "leak"],
    },
    notes: "Monitoring for reuse in phishing campaigns.",
  },
  {
    id: "FND-2464",
    section: "Data Exposure",
    subsection: "Exposed Repositories",
    title: "Internal repo indexed publicly",
    url: "https://git.example.com/brand/internal-config",
    severity: "High",
    status: "In-Review",
    source: "CyberCube",
    created: "2025-09-24 07:55:40",
    modified: "2025-09-24 08:12:11",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Repository exposes config files with environment variables.",
    },
    metadata: {
      platform: "Git",
      type: "Exposed Repositories",
      tags: ["repo", "config"],
    },
    notes: "Need owner confirmation and access restriction.",
  },
  {
    id: "FND-2470",
    section: "Data Exposure",
    subsection: "Exposed Buckets",
    title: "Public storage bucket with backups",
    url: "https://storage.example.com/brand-backups",
    severity: "Critical",
    status: "In-Review",
    source: "Automated",
    created: "2025-09-24 05:32:11",
    modified: "2025-09-24 06:02:44",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Bucket listing enabled with downloadable archives.",
    },
    metadata: {
      platform: "Cloud Storage",
      type: "Exposed Buckets",
      tags: ["bucket", "backup", "exposure"],
    },
    notes: "Escalated to cloud security team.",
  },
  {
    id: "FND-2476",
    section: "Data Exposure",
    subsection: "Exposed Pastes",
    title: "Credential paste found on paste site",
    url: "https://paste.example.com/brand-cred",
    severity: "High",
    status: "Monitoring",
    source: "External",
    created: "2025-09-22 21:44:18",
    modified: "2025-09-22 22:05:41",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Paste includes usernames with hashed passwords.",
    },
    metadata: {
      platform: "Paste",
      type: "Exposed Pastes",
      tags: ["paste", "credentials"],
    },
    notes: "Reset campaign prepared for affected users.",
  },
  {
    id: "FND-2506",
    section: "Fake Ads",
    subsection: "Social Media Ads",
    title: "Sponsored post spoofing customer support",
    url: "https://facebook.com/ads/library/brand-help",
    severity: "High",
    status: "In-Review",
    source: "CyberCube",
    created: "2025-09-23 09:18:01",
    modified: "2025-09-23 10:02:55",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Ad redirects to cloned login page with fake chat.",
    },
    metadata: {
      platform: "Meta Ads",
      type: "Social Media Ads",
      tags: ["ads", "support"],
    },
    notes: "Ad library report prepared.",
  },
  {
    id: "FND-2512",
    section: "Rogue Apps",
    subsection: "",
    title: "App store listing using brand logo",
    url: "https://appstore.example.com/app/brand-secure",
    severity: "High",
    status: "In-Review",
    source: "Manual",
    created: "2025-09-23 13:40:12",
    modified: "2025-09-23 14:05:33",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "App requests unnecessary permissions and collects data.",
    },
    metadata: {
      platform: "App Store",
      type: "Rogue Apps",
      tags: ["mobile", "permissions"],
    },
    notes: "App store complaint drafted.",
  },
  {
    id: "FND-2518",
    section: "Lead Generation",
    subsection: "",
    title: "Lead form collecting customer data",
    url: "https://brand-partner-deals.com",
    severity: "Medium",
    status: "Monitoring",
    source: "Automated",
    created: "2025-09-22 10:12:08",
    modified: "2025-09-22 11:19:41",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Form asks for SSN and payment info.",
    },
    metadata: {
      platform: "Web",
      type: "Lead Generation",
      tags: ["lead", "form"],
    },
    notes: "Awaiting vendor validation.",
  },
  {
    id: "FND-2524",
    section: "Email Fraud",
    subsection: "",
    title: "Invoice fraud campaign using spoofed domain",
    url: "mailto:accounts-payable@brand-secure.com",
    severity: "High",
    status: "In-Review",
    source: "External",
    created: "2025-09-24 08:10:11",
    modified: "2025-09-24 08:45:09",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Email requests urgent wire transfer with fake invoice.",
    },
    metadata: {
      platform: "Email",
      type: "Email Fraud",
      tags: ["invoice", "spoofing"],
    },
    notes: "Finance team alerted to block transfers.",
  },
  {
    id: "FND-2530",
    section: "Fake Location",
    subsection: "",
    title: "Fake branch listing on maps",
    url: "https://maps.example.com/place/brand-hq",
    severity: "Low",
    status: "Monitoring",
    source: "Manual",
    created: "2025-09-21 09:18:50",
    modified: "2025-09-21 11:01:05",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Location lists wrong phone number and hours.",
    },
    metadata: {
      platform: "Maps",
      type: "Fake Location",
      tags: ["maps", "location"],
    },
    notes: "Submitted correction request.",
  },
  {
    id: "FND-2536",
    section: "Malware",
    subsection: "",
    title: "Executable bundled with brand installer",
    url: "https://download.example.com/brand-setup.exe",
    severity: "Critical",
    status: "In-Review",
    source: "CyberCube",
    created: "2025-09-24 06:10:44",
    modified: "2025-09-24 07:50:19",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "SHA256 hash matches known malware family.",
    },
    metadata: {
      platform: "Download",
      type: "Malware",
      tags: ["malware", "installer"],
    },
    notes: "Escalated to malware response team.",
  },
  {
    id: "FND-2542",
    section: "Domain Watch",
    subsection: "Impersonated Domain",
    title: "Typosquatted login domain hosting clone form",
    url: "https://brand-log1n-secure.com",
    severity: "Medium",
    status: "Monitoring",
    source: "Automated",
    created: "2025-09-24 13:05:11",
    modified: "2025-09-24 14:10:04",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Domain mimics brand login and requests MFA codes.",
    },
    metadata: {
      platform: "Web",
      type: "Impersonated Domain",
      tags: ["typosquat", "login"],
    },
    notes: "Queued for domain takedown review.",
  },
  {
    id: "FND-2548",
    section: "Social Media",
    subsection: "Brand Impersonation",
    title: "Fake Facebook page running customer support scams",
    url: "https://facebook.com/brand-support-live",
    severity: "High",
    status: "In-Review",
    source: "Manual",
    created: "2025-09-24 09:05:10",
    modified: "2025-09-24 10:18:37",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Page uses official assets and posts fake hotline numbers.",
    },
    metadata: {
      platform: "Facebook",
      type: "Brand Impersonation",
      tags: ["social", "support"],
    },
    notes: "Evidence collected for report submission.",
  },
  {
    id: "FND-2554",
    section: "Social Media",
    subsection: "VVIP Impersonation",
    title: "Executive account spoof on Telegram",
    url: "https://t.me/brand-ceo",
    severity: "High",
    status: "In-Review",
    source: "External",
    created: "2025-09-24 06:20:11",
    modified: "2025-09-24 06:40:02",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Account shares sensitive-looking screenshots to gain trust.",
    },
    metadata: {
      platform: "Telegram",
      type: "VVIP Impersonation",
      tags: ["executive", "telegram"],
    },
    notes: "Waiting on verification from comms team.",
  },
  {
    id: "FND-2566",
    section: "Data Exposure",
    subsection: "Exposed Docs",
    title: "Internal roadmap deck shared externally",
    url: "https://drive.example.com/brand-roadmap",
    severity: "High",
    status: "In-Review",
    source: "Manual",
    created: "2025-09-24 08:44:15",
    modified: "2025-09-24 09:18:41",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Deck contains pre-launch features and partner timelines.",
    },
    metadata: {
      platform: "Drive",
      type: "Exposed Docs",
      tags: ["roadmap", "document"],
    },
    notes: "Access revoked; verification pending.",
  },
  {
    id: "FND-2572",
    section: "Data Exposure",
    subsection: "Exposed Emails",
    title: "Vendor email list posted on chat server",
    url: "https://chat.example.com/leak/brand-vendors",
    severity: "Low",
    status: "Monitoring",
    source: "External",
    created: "2025-09-23 05:12:00",
    modified: "2025-09-23 06:01:22",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Includes partner contacts and account managers.",
    },
    metadata: {
      platform: "Chat",
      type: "Exposed Emails",
      tags: ["email", "vendors"],
    },
    notes: "No passwords observed; monitoring reuse.",
  },
  {
    id: "FND-2578",
    section: "Data Exposure",
    subsection: "Exposed Tokens",
    title: "API key exposed in frontend bundle",
    url: "https://cdn.example.com/app.bundle.js",
    severity: "Medium",
    status: "In-Review",
    source: "Automated",
    created: "2025-09-24 03:10:22",
    modified: "2025-09-24 04:05:18",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Key provides limited read access to analytics data.",
    },
    metadata: {
      platform: "CDN",
      type: "Exposed Tokens",
      tags: ["api", "token"],
    },
    notes: "Coordination with dev team for rotation.",
  },
  {
    id: "FND-2584",
    section: "Data Exposure",
    subsection: "Exposed Repositories",
    title: "Open repo containing build scripts",
    url: "https://git.example.com/brand/build-scripts",
    severity: "Low",
    status: "Monitoring",
    source: "External",
    created: "2025-09-22 12:01:14",
    modified: "2025-09-22 12:45:30",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Scripts reference internal hosts and paths.",
    },
    metadata: {
      platform: "Git",
      type: "Exposed Repositories",
      tags: ["repo", "scripts"],
    },
    notes: "Assessing risk impact.",
  },
  {
    id: "FND-2590",
    section: "Data Exposure",
    subsection: "Exposed Buckets",
    title: "Marketing assets bucket exposed",
    url: "https://storage.example.com/brand-assets",
    severity: "Low",
    status: "Monitoring",
    source: "Manual",
    created: "2025-09-23 15:12:11",
    modified: "2025-09-23 15:40:09",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Bucket contains public campaign assets only.",
    },
    metadata: {
      platform: "Cloud Storage",
      type: "Exposed Buckets",
      tags: ["bucket", "assets"],
    },
    notes: "Content appears public but bucket policy is open.",
  },
  {
    id: "FND-2596",
    section: "Data Exposure",
    subsection: "Exposed Pastes",
    title: "Paste with sample credentials",
    url: "https://paste.example.com/brand-sample",
    severity: "Medium",
    status: "In-Review",
    source: "Automated",
    created: "2025-09-24 05:20:10",
    modified: "2025-09-24 05:40:02",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Paste claims to include sample user data.",
    },
    metadata: {
      platform: "Paste",
      type: "Exposed Pastes",
      tags: ["paste", "sample"],
    },
    notes: "Needs verification before outreach.",
  },
  {
    id: "FND-2602",
    section: "Malicious Sites",
    subsection: "Phishing",
    title: "Invoice phishing page with fake login",
    url: "https://brand-invoice-secure.com",
    severity: "High",
    status: "In-Review",
    source: "CyberCube",
    created: "2025-09-24 02:40:18",
    modified: "2025-09-24 03:12:09",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Uses email lure claiming overdue invoice.",
    },
    metadata: {
      platform: "Web",
      type: "Phishing",
      tags: ["invoice", "login"],
    },
    notes: "Report prepared for registrar.",
  },
  {
    id: "FND-2608",
    section: "Malicious Sites",
    subsection: "Bogus Site",
    title: "Counterfeit product page with scam checkout",
    url: "https://brand-discount-gear.com",
    severity: "High",
    status: "Monitoring",
    source: "External",
    created: "2025-09-22 12:21:14",
    modified: "2025-09-22 12:50:09",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Checkout form redirects to non-PCI gateway.",
    },
    metadata: {
      platform: "Web",
      type: "Bogus Site",
      tags: ["counterfeit", "checkout"],
    },
    notes: "Tracking for payment processor abuse report.",
  },
  {
    id: "FND-2614",
    section: "Malicious Sites",
    subsection: "Clone Site",
    title: "Cloned customer portal requesting bank details",
    url: "https://portal-brand-secure.net",
    severity: "Critical",
    status: "In-Review",
    source: "Manual",
    created: "2025-09-23 18:55:10",
    modified: "2025-09-23 19:30:44",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Clone collects bank details with fake verification steps.",
    },
    metadata: {
      platform: "Web",
      type: "Clone Site",
      tags: ["portal", "bank"],
    },
    notes: "Awaiting takedown vendor assignment.",
  },
  {
    id: "FND-2620",
    section: "Malicious Sites",
    subsection: "Fake Survey",
    title: "Survey collecting customer addresses",
    url: "https://brand-rewards-survey.net",
    severity: "Low",
    status: "Monitoring",
    source: "Automated",
    created: "2025-09-21 06:40:10",
    modified: "2025-09-21 07:15:33",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Survey requests full address and phone number.",
    },
    metadata: {
      platform: "Web",
      type: "Fake Survey",
      tags: ["survey", "pii"],
    },
    notes: "Hosting provider notified.",
  },
  {
    id: "FND-2626",
    section: "Malicious Sites",
    subsection: "Malicious Redirect",
    title: "Redirect injected into help article",
    url: "https://help.example.com/redirect",
    severity: "Medium",
    status: "In-Review",
    source: "Manual",
    created: "2025-09-24 09:40:12",
    modified: "2025-09-24 10:02:30",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Redirect chain leads to unwanted browser extensions.",
    },
    metadata: {
      platform: "Web",
      type: "Malicious Redirect",
      tags: ["redirect", "extension"],
    },
    notes: "Content cleanup underway.",
  },
  {
    id: "FND-2632",
    section: "Fake Ads",
    subsection: "Social Media Ads",
    title: "Sponsored ad impersonating promo giveaway",
    url: "https://instagram.com/ads/brand-promo",
    severity: "Medium",
    status: "Monitoring",
    source: "External",
    created: "2025-09-22 16:10:10",
    modified: "2025-09-22 17:00:09",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Ad promises giveaway and collects payment info.",
    },
    metadata: {
      platform: "Instagram Ads",
      type: "Social Media Ads",
      tags: ["giveaway", "ads"],
    },
    notes: "Tracking ad ID for report.",
  },
  {
    id: "FND-2638",
    section: "Fake Ads",
    subsection: "Google Ads",
    title: "Search ad pointing to fake support portal",
    url: "https://ads.google.com/brand-support-ads",
    severity: "High",
    status: "In-Review",
    source: "CyberCube",
    created: "2025-09-24 07:22:11",
    modified: "2025-09-24 08:30:09",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Ad headline mirrors official support site.",
    },
    metadata: {
      platform: "Google Ads",
      type: "Google Ads",
      tags: ["ads", "support"],
    },
    notes: "Abuse report drafted.",
  },
  {
    id: "FND-2644",
    section: "Fake Hiring",
    subsection: "",
    title: "LinkedIn job listing requesting fees",
    url: "https://linkedin.com/jobs/view/brand-hiring",
    severity: "Medium",
    status: "In-Review",
    source: "Manual",
    created: "2025-09-23 14:15:11",
    modified: "2025-09-23 15:10:02",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Listing requests upfront payment for interviews.",
    },
    metadata: {
      platform: "LinkedIn",
      type: "Fake Hiring",
      tags: ["jobs", "fees"],
    },
    notes: "Contacted platform support.",
  },
  {
    id: "FND-2650",
    section: "Rogue Apps",
    subsection: "",
    title: "Android APK using brand name",
    url: "https://apk.example.com/brand-app",
    severity: "High",
    status: "Monitoring",
    source: "Automated",
    created: "2025-09-22 10:12:41",
    modified: "2025-09-22 11:02:19",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "APK requests SMS and contacts permissions.",
    },
    metadata: {
      platform: "Android",
      type: "Rogue Apps",
      tags: ["apk", "permissions"],
    },
    notes: "Security team reviewing signature.",
  },
  {
    id: "FND-2656",
    section: "Lead Generation",
    subsection: "",
    title: "Third-party quiz collecting user data",
    url: "https://brand-quiz.example.com",
    severity: "Low",
    status: "Monitoring",
    source: "External",
    created: "2025-09-21 11:05:10",
    modified: "2025-09-21 11:40:02",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Quiz requests phone number and email before results.",
    },
    metadata: {
      platform: "Web",
      type: "Lead Generation",
      tags: ["quiz", "lead"],
    },
    notes: "Reviewing affiliate relationship.",
  },
  {
    id: "FND-2662",
    section: "Email Fraud",
    subsection: "",
    title: "CEO fraud email targeting finance",
    url: "mailto:ceo@brand-secure.org",
    severity: "Critical",
    status: "In-Review",
    source: "CyberCube",
    created: "2025-09-24 04:12:10",
    modified: "2025-09-24 05:05:44",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Email requests emergency wire transfer.",
    },
    metadata: {
      platform: "Email",
      type: "Email Fraud",
      tags: ["ceo", "fraud"],
    },
    notes: "Blocked domain and alerted finance team.",
  },
  {
    id: "FND-2668",
    section: "Fake Location",
    subsection: "",
    title: "Fake regional office listing on maps",
    url: "https://maps.example.com/place/brand-office",
    severity: "Low",
    status: "Monitoring",
    source: "External",
    created: "2025-09-22 09:18:19",
    modified: "2025-09-22 09:50:10",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Listing uses third-party phone number for support.",
    },
    metadata: {
      platform: "Maps",
      type: "Fake Location",
      tags: ["maps", "listing"],
    },
    notes: "Submitted removal request.",
  },
  {
    id: "FND-2674",
    section: "Malware",
    subsection: "",
    title: "Browser extension masquerading as brand tool",
    url: "https://extensions.example.com/brand-helper",
    severity: "High",
    status: "Monitoring",
    source: "External",
    created: "2025-09-23 19:15:08",
    modified: "2025-09-23 20:05:44",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Extension collects browsing data and injects ads.",
    },
    metadata: {
      platform: "Browser Extension",
      type: "Malware",
      tags: ["extension", "adware"],
    },
    notes: "Awaiting platform review.",
  },
]

const severityMap: Record<string, "destructive" | "default" | "secondary" | "outline"> = {
  Critical: "destructive",
  High: "default",
  Medium: "secondary",
  Low: "outline",
}

const statusVariant = (status: string) => {
  if (status === "Approved") return "default"
  if (status === "In-Review") return "secondary"
  if (status === "Monitoring") return "outline"
  return "outline"
}

const statusOptions = ["Monitoring", "Approved", "Disregarded", "Pending"]

// Status mapping: UI -> API
const statusToApiMap: Record<string, string> = {
  "Monitoring": "MONITOR",
  "Approved": "APPROVED",
  "Disregarded": "DISREGARDED",
  "Pending": "PENDING",
}

// Severity mapping: UI -> API
const severityToApiMap: Record<string, string> = {
  "Critical": "CRITICAL",
  "High": "HIGH",
  "Medium": "MEDIUM",
  "Low": "LOW",
}

// Helper function to extract domain ID from finding
const extractDomainId = (finding: any): string | null => {
  if (!finding) return null
  
  // Try findingId first, then id, then fallback
  const findingId = finding.findingId?.replace("FND-", "") || finding.id?.replace("FND-", "") || finding.id
  
  if (!findingId) return null
  
  // Validate it's a valid ID (numeric or alphanumeric, no special chars that could cause path injection)
  const isValidId = /^[a-zA-Z0-9_-]+$/.test(String(findingId))
  if (!isValidId) return null
  
  return String(findingId)
}

// Helper function to validate domain format
const isValidDomain = (domain: string): boolean => {
  if (!domain || !domain.trim()) return false
  
  // Basic domain validation: must contain at least one dot, valid characters
  const domainPattern = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/
  return domainPattern.test(domain.trim())
}

// Helper function to normalize URL - adds https:// if missing, but preserves http:// if explicitly provided
const normalizeUrl = (url: string): string => {
  if (!url || !url.trim()) return url
  
  const trimmed = url.trim()
  
  // If it already has http:// or https://, return as is
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed
  }
  
  // Otherwise, add https://
  return `https://${trimmed}`
}

// Helper function to validate URL format
const isValidUrl = (url: string): boolean => {
  if (!url || !url.trim()) return false
  
  try {
    const urlObj = new URL(url.trim())
    // Check for valid protocol (http or https)
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:'
  } catch {
    // If URL parsing fails, it's invalid
    return false
  }
}

// Helper function to validate email format
const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email.trim())
}

// Helper function to validate and prepare Data Exposure request body
const validateAndPrepareDataExposureBody = (
  formUrl: string,
  formTags: string,
  orgId: string | null,
  formSeverity: string
): { isValid: boolean; error?: string; requestBody?: any } => {
  if (!formUrl.trim()) {
    return { isValid: false, error: "URL/Asset is required" }
  }
  
  if (!orgId) {
    return { isValid: false, error: "Please select an organization" }
  }
  
  // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
  const normalizedUrl = normalizeUrl(formUrl.trim())
  
  // Validate URL format
  if (!isValidUrl(normalizedUrl)) {
    return { isValid: false, error: "Please enter a valid URL" }
  }
  
  const tagsArray = formTags
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0)
    .slice(0, 50) // Limit to 50 tags
  
  // Map UI severity to API severity (uppercase)
  const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
  
  const now = new Date().toISOString()
  
  const requestBody: any = {
    url: normalizedUrl,
    org_id: orgId, // Add organization ID
    severity: apiSeverity,
    status: "MONITOR", // Default status for new findings
    discoveryDate: now,
  }
  
  if (tagsArray.length > 0) {
    requestBody.tags = tagsArray
  }
  
  return { isValid: true, requestBody }
}

// Helper function to extract domain from URL
const extractDomainFromUrl = (url: string): string | null => {
  if (!url || !url.trim()) return null
  
  let domain = url.trim()
  
  // If it's a full URL, extract hostname
  if (domain.startsWith("http://") || domain.startsWith("https://")) {
    try {
      const urlObj = new URL(domain)
      domain = urlObj.hostname
    } catch {
      // If URL parsing fails, try manual extraction
      domain = domain.replace(/^https?:\/\//, "").split("/")[0].split("?")[0].split("#")[0]
    }
  } else {
    // Remove any path/query/fragment if present
    domain = domain.split("/")[0].split("?")[0].split("#")[0]
  }
  
  // Validate the extracted domain
  if (isValidDomain(domain)) {
    return domain
  }
  
  return null
}

export default function WorkspacePage() {
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const { findings: domainWatchFindings, isLoading: isLoadingDomainWatch, refetch: refetchDomainWatch } = useDomainWatch()
  const { findings: socialMediaFindings, isLoading: isLoadingSocialMedia, refetch: refetchSocialMedia } = useSocialMedia()
  const { findings: dataExposureFindings, isLoading: isLoadingDataExposure, refetch: refetchDataExposure } = useDataExposure()
  const { findings: maliciousSitesFindings, isLoading: isLoadingMaliciousSites, refetch: refetchMaliciousSites } = useMaliciousSites()
  const { findings: fakeAdsFindings, isLoading: isLoadingFakeAds, refetch: refetchFakeAds } = useFakeAds()
  const { findings: fakeHiringFindings, isLoading: isLoadingFakeHiring, refetch: refetchFakeHiring } = useFakeHiring()
  const { findings: rogueAppsFindings, isLoading: isLoadingRogueApps, refetch: refetchRogueApps } = useRogueApps()
  const { findings: leadGenerationFindings, isLoading: isLoadingLeadGeneration, refetch: refetchLeadGeneration } = useLeadGeneration()
  const { findings: emailFraudFindings, isLoading: isLoadingEmailFraud, refetch: refetchEmailFraud } = useEmailFraud()
  const { findings: fakeLocationFindings, isLoading: isLoadingFakeLocation, refetch: refetchFakeLocation } = useFakeLocation()
  const { findings: malwareFindings, isLoading: isLoadingMalware, refetch: refetchMalware } = useMalware()
  const [activeSection, setActiveSection] = useState(workspaceSections[0].label)
  const [activeSubsection, setActiveSubsection] = useState("")
  const [selectedFindingId, setSelectedFindingId] = useState("")
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [showDialog, setShowDialog] = useState(false)
  const [formSection, setFormSection] = useState(workspaceSections[0].label)
  const [formSubsection, setFormSubsection] = useState("Impersonated Domain")
  const [formSeverity, setFormSeverity] = useState("Medium")
  const [formUrl, setFormUrl] = useState("")
  const [formTags, setFormTags] = useState("")
  const [formOrganizationId, setFormOrganizationId] = useState<string | null>(null)
  const [isCreatingFinding, setIsCreatingFinding] = useState(false)
  const [isLoadingDomainDetails, setIsLoadingDomainDetails] = useState(false)
  const [domainDetails, setDomainDetails] = useState<any>(null)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<string | null>(null)
  const [isDeletingFinding, setIsDeletingFinding] = useState<string | null>(null)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [findingToDelete, setFindingToDelete] = useState<any>(null)
  const [isEditingFinding, setIsEditingFinding] = useState(false)
  const [editingFinding, setEditingFinding] = useState<any>(null)
  const [statusOverrides, setStatusOverrides] = useState<Record<string, string>>({})
  const [statusFilter, setStatusFilter] = useState("All")
  const [dateRangePreset, setDateRangePreset] = useState("Last 30 days")
  const [customDateRange, setCustomDateRange] = useState({ from: "", to: "" })
  const [searchQuery, setSearchQuery] = useState("")

  const currentSection = useMemo(
    () => workspaceSections.find((section) => section.label === activeSection) ?? workspaceSections[0],
    [activeSection],
  )

  const availableSubsections = currentSection.subsections.length
    ? currentSection.subsections
    : [currentSection.label]

  const resolvedActiveSubsection = activeSubsection || availableSubsections[0]

  // Determine available organizations for dropdown (selected orgs or single selected org)
  const availableOrganizations = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return organizations.filter(org => selectedOrganizations.includes(org.id))
    } else if (selectedOrganizationId) {
      return organizations.filter(org => org.id === selectedOrganizationId)
    }
    return []
  }, [organizations, selectedOrganizations, selectedOrganizationId])

  // Set default organization when available organizations change
  useEffect(() => {
    if (availableOrganizations.length > 0 && !formOrganizationId) {
      setFormOrganizationId(availableOrganizations[0].id)
    }
  }, [availableOrganizations, formOrganizationId])

  // Merge Domain Watch, Social Media, Data Exposure, Malicious Sites, Fake Ads, Fake Hiring, Rogue Apps, Lead Generation, Email Fraud, and Fake Location API data with mock data for other sections
  const allFindings = useMemo(() => {
    // For Domain Watch section, use API data
    if (currentSection.label === "Domain Watch") {
      return domainWatchFindings
    }
    // For Social Media section, use API data
    if (currentSection.label === "Social Media") {
      return socialMediaFindings
    }
    // For Data Exposure section, use API data
    if (currentSection.label === "Data Exposure") {
      return dataExposureFindings
    }
    // For Malicious Sites section, use API data
    if (currentSection.label === "Malicious Sites") {
      return maliciousSitesFindings
    }
    // For Fake Ads section, use API data
    if (currentSection.label === "Fake Ads") {
      return fakeAdsFindings
    }
    // For Fake Hiring section, use API data
    if (currentSection.label === "Fake Hiring") {
      return fakeHiringFindings
    }
    // For Rogue Apps section, use API data
    if (currentSection.label === "Rogue Apps") {
      return rogueAppsFindings
    }
    // For Lead Generation section, use API data
    if (currentSection.label === "Lead Generation") {
      return leadGenerationFindings
    }
    // For Email Fraud section, use API data
    if (currentSection.label === "Email Fraud") {
      return emailFraudFindings
    }
    // For Fake Location section, use API data
    if (currentSection.label === "Fake Location") {
      return fakeLocationFindings
    }
    // For Malware section, use API data
    if (currentSection.label === "Malware") {
      return malwareFindings
    }
    // Filter mock findings for other sections (exclude Domain Watch, Social Media, Data Exposure, Malicious Sites, Fake Ads, Fake Hiring, Rogue Apps, Lead Generation, Email Fraud, Fake Location, and Malware)
    return findings.filter((finding) => finding.section !== "Domain Watch" && finding.section !== "Social Media" && finding.section !== "Data Exposure" && finding.section !== "Malicious Sites" && finding.section !== "Fake Ads" && finding.section !== "Fake Hiring" && finding.section !== "Rogue Apps" && finding.section !== "Lead Generation" && finding.section !== "Email Fraud" && finding.section !== "Fake Location" && finding.section !== "Malware")
  }, [currentSection.label, domainWatchFindings, socialMediaFindings, dataExposureFindings, maliciousSitesFindings, fakeAdsFindings, fakeHiringFindings, rogueAppsFindings, leadGenerationFindings, emailFraudFindings, fakeLocationFindings, malwareFindings])

  const activeFindings = useMemo(() => {
    return allFindings.filter((finding) => {
      if (finding.section !== currentSection.label) return false
      const key = finding.subsection || currentSection.label
      return key === resolvedActiveSubsection
    })
  }, [allFindings, currentSection.label, resolvedActiveSubsection])

  const dateRange = useMemo(() => {
    if (dateRangePreset === "Custom") {
      return {
        from: customDateRange.from || "1970-01-01",
        to: customDateRange.to || new Date().toISOString().slice(0, 10),
      }
    }
    // For "Last N days" presets, use today's date as the reference point
    // This ensures "Last 7 days" means "last 7 days from today", not "last 7 days from latest finding"
    const today = new Date()
    const days = dateRangePreset === "Last 7 days" ? 7 : dateRangePreset === "Last 90 days" ? 90 : 30
    const start = new Date(today)
    start.setDate(today.getDate() - days)
    const format = (date: Date) => date.toISOString().slice(0, 10)
    return { from: format(start), to: format(today) }
  }, [customDateRange.from, customDateRange.to, dateRangePreset])

  const baseFilteredFindings = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    return activeFindings.filter((finding) => {
      const matchesSearch =
        !normalized ||
        finding.id?.toLowerCase().includes(normalized) ||
        finding.title?.toLowerCase().includes(normalized) ||
        (finding.url && finding.url.toLowerCase().includes(normalized)) ||
        finding.metadata.type?.toLowerCase().includes(normalized) ||
        finding.metadata.tags?.some((tag) => tag.toLowerCase().includes(normalized)) ||
        finding.evidence?.text?.toLowerCase().includes(normalized)
      
      // Parse date - handle both "YYYY-MM-DD HH:mm:ss" and ISO format
      let createdDate: Date
      try {
        // Check if finding.created exists and is a valid string
        if (!finding.created || typeof finding.created !== 'string') {
          createdDate = new Date()
        } else if (finding.created.includes(' ')) {
          // Try parsing as "YYYY-MM-DD HH:mm:ss" first
          const [datePart, timePart] = finding.created.split(' ')
          const [year, month, day] = datePart.split('-').map(Number)
          const [hours, minutes, seconds] = timePart.split(':').map(Number)
          createdDate = new Date(year, month - 1, day, hours, minutes, seconds)
        } else {
          createdDate = new Date(finding.created)
        }
      } catch {
        createdDate = new Date()
      }
      
      // Extract date-only (YYYY-MM-DD) from createdDate for comparison
      // This avoids timezone issues by comparing only dates, not times
      const createdDateOnly = createdDate.toISOString().slice(0, 10) // "YYYY-MM-DD"
      
      // Parse date range boundaries - dateRange.from and dateRange.to are in "YYYY-MM-DD" format
      // Compare date-only strings to avoid timezone conversion issues
      const matchesDate =
        createdDateOnly >= dateRange.from && createdDateOnly <= dateRange.to
      
      return matchesSearch && matchesDate
    })
  }, [activeFindings, dateRange.from, dateRange.to, searchQuery, currentSection.label])

  const filteredActiveFindings = useMemo(() => {
    return baseFilteredFindings.filter((finding) => {
      const statusValue = statusOverrides[finding.id] ?? finding.status
      return statusFilter === "All" || statusValue === statusFilter
    })
  }, [baseFilteredFindings, statusFilter, statusOverrides])

  const statusCounts = useMemo(() => {
    const base = statusOptions.reduce<Record<string, number>>((acc, status) => {
      acc[status] = 0
      return acc
    }, {})
    baseFilteredFindings.forEach((finding) => {
      const statusValue = statusOverrides[finding.id] ?? finding.status
      base[statusValue] = (base[statusValue] ?? 0) + 1
    })
    return base
  }, [baseFilteredFindings, statusOverrides])
  const selectedFinding =
    filteredActiveFindings.find((finding) => finding.id === selectedFindingId) ?? filteredActiveFindings[0]

  const [appliedOrgIds, setAppliedOrgIds] = useState<string[]>([])
  const [appliedDateRange, setAppliedDateRange] = useState<{ from?: string; to?: string }>({})
  const [appliedCategory, setAppliedCategory] = useState<string>("")
  const activeOrgId = appliedOrgIds[0] ?? organizations[0]?.id ?? "org-cybercube"
  const activeOrgName =
    organizations.find((org) => org.id === activeOrgId)?.name ?? "CyberCube"

  useEffect(() => {
    if (!searchParams) return
    const orgIdsParam = searchParams.get("orgIds")
    const fromParam = searchParams.get("from")
    const toParam = searchParams.get("to")
    const categoryParam = searchParams.get("category")
    const findingIdParam = searchParams.get("findingId")

    if (orgIdsParam) {
      const parsed = orgIdsParam.split(",").map((id) => id.trim()).filter(Boolean)
      setAppliedOrgIds(parsed)
    }
    if (fromParam || toParam) {
      setAppliedDateRange({ from: fromParam ?? undefined, to: toParam ?? undefined })
    }
    if (categoryParam) {
      setAppliedCategory(categoryParam)
      const categoryMap: Record<string, { section: string; subsection: string }> = {
        Phishing: { section: "Malicious Sites", subsection: "Phishing" },
        Impersonation: { section: "Social Media", subsection: "Brand Impersonation" },
        "Fake Apps": { section: "Rogue Apps", subsection: "Rogue Apps" },
        "Rogue Ads": { section: "Fake Ads", subsection: "Social Media Ads" },
        "Fraud Pages": { section: "Malicious Sites", subsection: "Bogus Site" },
        "Leaked Docs": { section: "Data Exposure", subsection: "Exposed Docs" },
      }
      const mapped = categoryMap[categoryParam]
      if (mapped) {
        setActiveSection(mapped.section)
        setActiveSubsection(mapped.subsection)
      }
    }
    if (findingIdParam) {
      setSelectedFindingId(findingIdParam)
      setIsDetailsOpen(true)
    }
  }, [searchParams])

  useEffect(() => {
    if (!filteredActiveFindings.length) {
      setSelectedFindingId("")
      setIsDetailsOpen(false)
      return
    }
    if (!selectedFindingId || !filteredActiveFindings.find((finding) => finding.id === selectedFindingId)) {
      setSelectedFindingId(filteredActiveFindings[0].id)
    }
  }, [filteredActiveFindings, selectedFindingId])
  
  // Fetch domain details when Domain Watch finding is selected
  useEffect(() => {
    const fetchDomainDetails = async () => {
      if (!selectedFindingId || !isDetailsOpen) {
        setDomainDetails(null)
        return
      }
      
      const finding = filteredActiveFindings.find((f) => f.id === selectedFindingId)
      
      // Only fetch details for Domain Watch findings
      if (finding?.section !== "Domain Watch") {
        setDomainDetails(null)
        return
      }
      
      setIsLoadingDomainDetails(true)
      
      try {
        const domainId = extractDomainId(finding) || selectedFindingId
        
        if (!domainId) {
          toast({
            title: "Error",
            description: "Invalid domain ID",
            variant: "destructive",
          })
          setDomainDetails(null)
          return
        }
        
        const response = await apiClient.get(`/domain-watch/impersonated-domains/${domainId}`)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to fetch domain details",
            variant: "destructive",
          })
          setDomainDetails(null)
          return
        }
        
        if (response.data) {
          setDomainDetails(response.data)
        }
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to fetch domain details",
          variant: "destructive",
        })
        setDomainDetails(null)
      } finally {
        setIsLoadingDomainDetails(false)
      }
    }
    
    fetchDomainDetails()
  }, [selectedFindingId, isDetailsOpen, filteredActiveFindings])

  // Handle creating a new finding
  const handleCreateFinding = async () => {
    // Validate organization selection
    if (!formOrganizationId) {
      toast({
        title: "Validation Error",
        description: "Please select an organization",
        variant: "destructive",
      })
      return
    }

    // Handle Domain Watch
    if (formSection === "Domain Watch" && formSubsection === "Impersonated Domain") {
      if (!formUrl.trim()) {
      toast({
        title: "Validation Error",
        description: "URL/Asset is required",
        variant: "destructive",
      })
      return
    }
    
    setIsCreatingFinding(true)
    
    try {
      const now = new Date().toISOString()
      
      // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
      const normalizedUrl = normalizeUrl(formUrl.trim())
      
      // Extract and validate domain from URL
      const domain = extractDomainFromUrl(normalizedUrl)
      if (!domain) {
        toast({
          title: "Validation Error",
          description: "Please enter a valid domain URL",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      // Map UI severity to API severity (uppercase)
      const apiSeverity = severityToApiMap[formSeverity] || "HIGH"
      
      // Convert tags from comma-separated string to array
      const tagsArray = formTags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0)
      
      // Prepare request body
      const requestBody: any = {
        domain: domain,
        firstSeen: now,
        lastSeen: now,
        status: "MONITOR", // Default status
        severity: apiSeverity,
        org_id: formOrganizationId, // Add organization ID
      }
      
      // Add optional fields only if they have values
      if (tagsArray.length > 0) {
        requestBody.tags = tagsArray
      }
      
      const response = await apiClient.post("/domain-watch/impersonated-domains", requestBody)
      
      if (response.error) {
        toast({
          title: "Error",
          description: response.error || "Failed to create domain",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      toast({
        title: "Success",
        description: "Domain added successfully",
      })
      
      // Reset form
      setFormUrl("")
      setFormTags("")
      setFormSeverity("Medium")
      setFormOrganizationId(availableOrganizations[0]?.id || null)
      setShowDialog(false)
      
      // Refresh domain watch data
      await refetchDomainWatch()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error?.message || "Failed to create domain",
        variant: "destructive",
      })
    } finally {
      setIsCreatingFinding(false)
    }
    return
    }
    
    // Handle Social Media - Brand Impersonation
    if (formSection === "Social Media" && formSubsection === "Brand Impersonation") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
      const normalizedUrl = normalizeUrl(formUrl.trim())
      
      setIsCreatingFinding(true)
      
      try {
        const now = new Date().toISOString()
        const apiStatus = statusToApiMap[formSeverity === "Critical" ? "Approved" : "Monitoring"] || "MONITOR"
        
        // Convert tags from comma-separated string to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        const requestBody: any = {
          url: normalizedUrl,
          discoveryDate: now,
          status: apiStatus,
          platform: "TWITTER", // Default, can be enhanced later
          org_id: formOrganizationId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.post("/social-media/brand-impersonation", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create brand impersonation",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Brand impersonation added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh social media data
        await refetchSocialMedia()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create brand impersonation",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Social Media - VVIP Impersonation
    if (formSection === "Social Media" && formSubsection === "VVIP Impersonation") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
      const normalizedUrl = normalizeUrl(formUrl.trim())
      
      setIsCreatingFinding(true)
      
      try {
        const now = new Date().toISOString()
        const apiStatus = statusToApiMap[formSeverity === "Critical" ? "Approved" : "Monitoring"] || "MONITOR"
        
        // Convert tags from comma-separated string to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        const requestBody: any = {
          url: normalizedUrl,
          targetExecutive: "Executive", // Default value
          discoveryDate: now,
          status: apiStatus,
          platform: "LINKEDIN", // Default for VVIP
          org_id: formOrganizationId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.post("/social-media/vvip-impersonation", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create VVIP impersonation",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "VVIP impersonation added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh social media data
        await refetchSocialMedia()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create VVIP impersonation",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Data Exposure - Exposed Docs
    if (formSection === "Data Exposure" && formSubsection === "Exposed Docs") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        return
      }
      
      if (!formOrganizationId) {
        toast({
          title: "Validation Error",
          description: "Please select an organization",
          variant: "destructive",
        })
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const validation = validateAndPrepareDataExposureBody(formUrl, formTags, formOrganizationId, formSeverity)
        
        if (!validation.isValid) {
          toast({
            title: "Validation Error",
            description: validation.error || "Invalid input",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const response = await apiClient.post("/data-exposure/exposed-docs", validation.requestBody!)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create exposed document",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Exposed document added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh data exposure data
        await refetchDataExposure()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create exposed document",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Data Exposure - Exposed Emails
    if (formSection === "Data Exposure" && formSubsection === "Exposed Emails") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        return
      }
      
      if (!formOrganizationId) {
        toast({
          title: "Validation Error",
          description: "Please select an organization",
          variant: "destructive",
        })
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const validation = validateAndPrepareDataExposureBody(formUrl, formTags, formOrganizationId, formSeverity)
        
        if (!validation.isValid) {
          toast({
            title: "Validation Error",
            description: validation.error || "Invalid input",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const response = await apiClient.post("/data-exposure/exposed-emails", validation.requestBody!)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create exposed email",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Exposed email added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh data exposure data
        await refetchDataExposure()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create exposed email",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Data Exposure - Exposed Tokens
    if (formSection === "Data Exposure" && formSubsection === "Exposed Tokens") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        return
      }
      
      if (!formOrganizationId) {
        toast({
          title: "Validation Error",
          description: "Please select an organization",
          variant: "destructive",
        })
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const validation = validateAndPrepareDataExposureBody(formUrl, formTags, formOrganizationId, formSeverity)
        
        if (!validation.isValid) {
          toast({
            title: "Validation Error",
            description: validation.error || "Invalid input",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const response = await apiClient.post("/data-exposure/exposed-tokens", validation.requestBody!)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create exposed token",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Exposed token added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh data exposure data
        await refetchDataExposure()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create exposed token",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Data Exposure - Exposed Repositories
    if (formSection === "Data Exposure" && formSubsection === "Exposed Repositories") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        return
      }
      
      if (!formOrganizationId) {
        toast({
          title: "Validation Error",
          description: "Please select an organization",
          variant: "destructive",
        })
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const validation = validateAndPrepareDataExposureBody(formUrl, formTags, formOrganizationId, formSeverity)
        
        if (!validation.isValid) {
          toast({
            title: "Validation Error",
            description: validation.error || "Invalid input",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const response = await apiClient.post("/data-exposure/exposed-repos", validation.requestBody!)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create exposed repository",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Exposed repository added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh data exposure data
        await refetchDataExposure()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create exposed repository",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Data Exposure - Exposed Buckets
    if (formSection === "Data Exposure" && formSubsection === "Exposed Buckets") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        return
      }
      
      if (!formOrganizationId) {
        toast({
          title: "Validation Error",
          description: "Please select an organization",
          variant: "destructive",
        })
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const validation = validateAndPrepareDataExposureBody(formUrl, formTags, formOrganizationId, formSeverity)
        
        if (!validation.isValid) {
          toast({
            title: "Validation Error",
            description: validation.error || "Invalid input",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const response = await apiClient.post("/data-exposure/exposed-buckets", validation.requestBody!)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create exposed bucket",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Exposed bucket added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh data exposure data
        await refetchDataExposure()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create exposed bucket",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Data Exposure - Exposed Pastes
    if (formSection === "Data Exposure" && formSubsection === "Exposed Pastes") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        return
      }
      
      if (!formOrganizationId) {
        toast({
          title: "Validation Error",
          description: "Please select an organization",
          variant: "destructive",
        })
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const validation = validateAndPrepareDataExposureBody(formUrl, formTags, formOrganizationId, formSeverity)
        
        if (!validation.isValid) {
          toast({
            title: "Validation Error",
            description: validation.error || "Invalid input",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Note: Exposed Pastes uses pasteUrl instead of url
        const requestBody = { ...validation.requestBody!, pasteUrl: validation.requestBody!.url, url: undefined }
        delete requestBody.url
        
        const response = await apiClient.post("/data-exposure/exposed-pastes", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create exposed paste",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Exposed paste added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh data exposure data
        await refetchDataExposure()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create exposed paste",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Malicious Sites - Phishing
    if (formSection === "Malicious Sites" && formSubsection === "Phishing") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
      const normalizedUrl = normalizeUrl(formUrl.trim())
      
      // Validate URL format
      if (!isValidUrl(normalizedUrl)) {
        toast({
          title: "Validation Error",
          description: "Please enter a valid URL",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        // Extract domain from URL
        const domain = extractDomainFromUrl(normalizedUrl)
        if (!domain) {
          toast({
            title: "Validation Error",
            description: "Could not extract domain from URL. Please provide a valid URL.",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Prepare request body
        const requestBody: any = {
          url: normalizedUrl,
          domain: domain,
          severity: apiSeverity,
          status: "MONITOR", // Default status for new findings
          detectionDate: new Date().toISOString(),
          org_id: formOrganizationId, // Add organization ID
        }
        
        // Add optional fields
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
          .slice(0, 50)
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.post("/malicious-sites/phishing", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create phishing finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Phishing finding added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh malicious sites data
        await refetchMaliciousSites()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create phishing finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Malicious Sites - Bogus Site
    if (formSection === "Malicious Sites" && formSubsection === "Bogus Site") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
      const normalizedUrl = normalizeUrl(formUrl.trim())
      
      // Validate URL format
      if (!isValidUrl(normalizedUrl)) {
        toast({
          title: "Validation Error",
          description: "Please enter a valid URL",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        // Extract domain from URL
        const domain = extractDomainFromUrl(normalizedUrl)
        if (!domain) {
          toast({
            title: "Validation Error",
            description: "Could not extract domain from URL. Please provide a valid URL.",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Prepare request body
        const requestBody: any = {
          url: normalizedUrl,
          domain: domain,
          severity: apiSeverity,
          status: "MONITOR", // Default status for new findings
          detectionDate: new Date().toISOString(),
          org_id: formOrganizationId, // Add organization ID
        }
        
        const response = await apiClient.post("/malicious-sites/bogus-site", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create bogus site finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Bogus site finding added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh malicious sites data
        await refetchMaliciousSites()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create bogus site finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Malicious Sites - Clone Site
    if (formSection === "Malicious Sites" && formSubsection === "Clone Site") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
      const normalizedUrl = normalizeUrl(formUrl.trim())
      
      // Validate URL format
      if (!isValidUrl(normalizedUrl)) {
        toast({
          title: "Validation Error",
          description: "Please enter a valid URL",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Prepare request body
        const requestBody: any = {
          url: normalizedUrl,
          severity: apiSeverity,
          status: "MONITOR", // Default status for new findings
          detectionDate: new Date().toISOString(),
          org_id: formOrganizationId, // Add organization ID
        }
        
        const response = await apiClient.post("/malicious-sites/clone-site", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create clone site finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Clone site finding added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh malicious sites data
        await refetchMaliciousSites()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create clone site finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Malicious Sites - Fake Survey
    if (formSection === "Malicious Sites" && formSubsection === "Fake Survey") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
      const normalizedUrl = normalizeUrl(formUrl.trim())
      
      // Validate URL format
      if (!isValidUrl(normalizedUrl)) {
        toast({
          title: "Validation Error",
          description: "Please enter a valid URL",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Prepare request body
        const requestBody: any = {
          url: normalizedUrl,
          severity: apiSeverity,
          status: "MONITOR", // Default status for new findings
          detectionDate: new Date().toISOString(),
          org_id: formOrganizationId, // Add organization ID
        }
        
        const response = await apiClient.post("/malicious-sites/fake-survey", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create fake survey finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Fake survey finding added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh malicious sites data
        await refetchMaliciousSites()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create fake survey finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Malicious Sites - Malicious Redirect
    if (formSection === "Malicious Sites" && formSubsection === "Malicious Redirect") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
      const normalizedUrl = normalizeUrl(formUrl.trim())
      
      // Validate URL format
      if (!isValidUrl(normalizedUrl)) {
        toast({
          title: "Validation Error",
          description: "Please enter a valid URL",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        // Malicious Redirect uses sourceUrl instead of url
        const requestBody: any = {
          sourceUrl: normalizedUrl,
          severity: severityToApiMap[formSeverity] || "MEDIUM",
          status: "MONITOR", // Default status for new findings
          detectionDate: new Date().toISOString(),
          org_id: formOrganizationId, // Add organization ID
        }
        
        const response = await apiClient.post("/malicious-sites/malicious-redirect", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create malicious redirect finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Malicious redirect finding added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh malicious sites data
        await refetchMaliciousSites()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create malicious redirect finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Fake Ads - Social Media Ads
    if (formSection === "Fake Ads" && formSubsection === "Social Media Ads") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "Ad URL is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
      const normalizedUrl = normalizeUrl(formUrl.trim())
      
      // Validate URL format
      if (!isValidUrl(normalizedUrl)) {
        toast({
          title: "Validation Error",
          description: "Please enter a valid URL",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const now = new Date().toISOString()
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags from comma-separated string to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
          .slice(0, 50)
        
        // Prepare request body
        const requestBody: any = {
          adUrl: normalizedUrl,
          detectionDate: now,
          severity: apiSeverity,
          status: "MONITOR", // Default status
          org_id: formOrganizationId, // Add organization ID
        }
        
        // Add optional fields
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.post("/malvertising/social-media-ads", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create social media ad",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Social media ad added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh fake ads data
        await refetchFakeAds()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create social media ad",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Fake Ads - Google Ads
    if (formSection === "Fake Ads" && formSubsection === "Google Ads") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "Ad URL is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
      const normalizedUrl = normalizeUrl(formUrl.trim())
      
      // Validate URL format
      if (!isValidUrl(normalizedUrl)) {
        toast({
          title: "Validation Error",
          description: "Please enter a valid URL",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const now = new Date().toISOString()
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags from comma-separated string to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
          .slice(0, 50)
        
        // Prepare request body
        const requestBody: any = {
          adUrl: normalizedUrl,
          detectionDate: now,
          severity: apiSeverity,
          status: "MONITOR", // Default status
          org_id: formOrganizationId, // Add organization ID
        }
        
        // Add optional fields
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.post("/malvertising/google-ads", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create Google ad",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Google ad added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh fake ads data
        await refetchFakeAds()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create Google ad",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Fake Hiring
    if (formSection === "Fake Hiring") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const now = new Date().toISOString()
        
        // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
        const normalizedUrl = normalizeUrl(formUrl.trim())
        
        // Map UI severity to API severity (uppercase)
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags from comma-separated string to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Prepare request body
        const requestBody: any = {
          url: normalizedUrl,
          discoveryDate: now,
          status: "MONITOR", // Default status
          severity: apiSeverity,
          org_id: formOrganizationId, // Add organization ID
        }
        
        // Add optional fields only if they have values
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.post("/incidents/fake-hiring", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create fake hiring finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Fake hiring finding added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh fake hiring data
        await refetchFakeHiring()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create fake hiring finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Rogue Apps
    if (formSection === "Rogue Apps") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const now = new Date().toISOString()
        
        // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
        const normalizedUrl = normalizeUrl(formUrl.trim())
        
        // Map UI severity to API severity (uppercase)
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags from comma-separated string to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Prepare request body
        const requestBody: any = {
          url: normalizedUrl,
          discoveryDate: now,
          status: "MONITOR", // Default status
          severity: apiSeverity,
          org_id: formOrganizationId, // Add organization ID
        }
        
        // Add optional fields only if they have values
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.post("/incidents/rogue-app", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create rogue app finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Rogue app finding added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh rogue apps data
        await refetchRogueApps()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create rogue app finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Lead Generation
    if (formSection === "Lead Generation") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const now = new Date().toISOString()
        
        // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
        const normalizedUrl = normalizeUrl(formUrl.trim())
        
        // Map UI severity to API severity (uppercase)
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags from comma-separated string to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Prepare request body
        const requestBody: any = {
          url: normalizedUrl,
          detectionDate: now,
          status: "MONITOR", // Default status
          severity: apiSeverity,
          org_id: formOrganizationId, // Add organization ID
        }
        
        // Add optional fields only if they have values
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.post("/incidents/lead-generation", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create lead generation finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Lead generation finding added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh lead generation data
        await refetchLeadGeneration()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create lead generation finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Email Fraud
    if (formSection === "Email Fraud") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "Email address is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      // Validate email format
      if (!isValidEmail(formUrl.trim())) {
        toast({
          title: "Validation Error",
          description: "Please enter a valid email address",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const now = new Date().toISOString()
        
        // Map UI severity to API severity (uppercase)
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags from comma-separated string to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Prepare request body
        const requestBody: any = {
          emailAddress: formUrl.trim(), // Use email address, not URL
          receivedDate: now, // Use receivedDate, not detectionDate
          source: "Manual", // Required field
          status: "MONITOR", // Default status
          severity: apiSeverity,
          org_id: formOrganizationId, // Add organization ID
        }
        
        // Add optional fields only if they have values
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.post("/incidents/email-fraud", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create email fraud finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Email fraud finding added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh email fraud data
        await refetchEmailFraud()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create email fraud finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Fake Location
    if (formSection === "Fake Location") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const now = new Date().toISOString()
        
        // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
        const normalizedUrl = normalizeUrl(formUrl.trim())
        
        // Map UI severity to API severity (uppercase)
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags from comma-separated string to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Prepare request body
        const requestBody: any = {
          url: normalizedUrl,
          discoveryDate: now,
          status: "MONITOR", // Default status
          severity: apiSeverity,
          org_id: formOrganizationId, // Add organization ID
        }
        
        // Add optional fields only if they have values
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.post("/incidents/fake-location", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create fake location finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Fake location finding added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh fake location data
        await refetchFakeLocation()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create fake location finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // Handle Malware
    if (formSection === "Malware") {
      if (!formUrl.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
        const now = new Date().toISOString()
        
        // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
        const normalizedUrl = normalizeUrl(formUrl.trim())
        
        // Map UI severity to API severity (uppercase)
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags from comma-separated string to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Prepare request body
        const requestBody: any = {
          url: normalizedUrl,
          detectionDate: now,
          status: "MONITOR", // Default status
          severity: apiSeverity,
          org_id: formOrganizationId, // Add organization ID
        }
        
        // Add optional fields only if they have values
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.post("/incidents/malware", requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to create malware finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Malware finding added successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
        
        // Refresh malware data
        await refetchMalware()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to create malware finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
      return
    }
    
    // For other sections, show not implemented
    toast({
      title: "Not implemented",
      description: "Creating findings for this section is not yet implemented",
      variant: "destructive",
    })
    setIsCreatingFinding(false)
  }

  // Handle editing a finding
  // Helper to extract organization ID from finding
  const extractOrgIdFromFinding = (finding: any): string | null => {
    // Try to extract from finding's organization field (standardized structure: {id, name})
    const orgId = finding.organization?.id || finding.organization?.org_id || finding.organizationId
    if (orgId) return orgId
    
    // Fallback: use first available organization (since finding is already filtered by selected orgs)
    return availableOrganizations[0]?.id || selectedOrganizationId || null
  }

  const handleEditFinding = (finding: any) => {
    // Extract and set organization ID
    const findingOrgId = extractOrgIdFromFinding(finding)
    setFormOrganizationId(findingOrgId)
    
    if (finding.section === "Domain Watch") {
      setEditingFinding(finding)
      // Populate form with finding data
      setFormUrl(finding.url || "")
      setFormTags(finding.metadata?.tags?.join(", ") || "")
      setFormSeverity(finding.severity || "Medium")
      setFormSection(finding.section || "Domain Watch")
      setFormSubsection(finding.subsection || "Impersonated Domain")
      setIsEditingFinding(true)
      setShowDialog(true)
      return
    }
    
    if (finding.section === "Social Media") {
      setEditingFinding(finding)
      // Populate form with finding data
      setFormUrl(finding.url || "")
      setFormTags(finding.metadata?.tags?.join(", ") || "")
      setFormSeverity(finding.severity || "Medium")
      setFormSection(finding.section || "Social Media")
      setFormSubsection(finding.subsection || "Brand Impersonation")
      setIsEditingFinding(true)
      setShowDialog(true)
      return
    }
    
    if (finding.section === "Data Exposure") {
      setEditingFinding(finding)
      // Populate form with finding data
      setFormUrl(finding.url || "")
      setFormTags(finding.metadata?.tags?.join(", ") || "")
      setFormSeverity(finding.severity || "Medium")
      setFormSection(finding.section || "Data Exposure")
      setFormSubsection(finding.subsection || "Exposed Docs")
      setIsEditingFinding(true)
      setShowDialog(true)
      return
    }
    
    if (finding.section === "Malicious Sites") {
      setEditingFinding(finding)
      // Populate form with finding data
      setFormUrl(finding.url || "")
      setFormTags(finding.metadata?.tags?.join(", ") || "")
      setFormSeverity(finding.severity || "Medium")
      setFormSection(finding.section || "Malicious Sites")
      setFormSubsection(finding.subsection || "Phishing")
      setIsEditingFinding(true)
      setShowDialog(true)
      return
    }
    
    if (finding.section === "Fake Ads") {
      setEditingFinding(finding)
      // Populate form with finding data
      setFormUrl(finding.url || "")
      setFormTags(finding.metadata?.tags?.join(", ") || "")
      setFormSeverity(finding.severity || "Medium")
      setFormSection(finding.section || "Fake Ads")
      setFormSubsection(finding.subsection || "Social Media Ads")
      setIsEditingFinding(true)
      setShowDialog(true)
      return
    }
    
    if (finding.section === "Fake Hiring") {
      setEditingFinding(finding)
      // Populate form with finding data
      setFormUrl(finding.url || "")
      setFormTags(finding.metadata?.tags?.join(", ") || "")
      setFormSeverity(finding.severity || "Medium")
      setFormSection(finding.section || "Fake Hiring")
      setFormSubsection(finding.subsection || "Fake Hiring")
      setIsEditingFinding(true)
      setShowDialog(true)
      return
    }
    
    if (finding.section === "Rogue Apps") {
      setEditingFinding(finding)
      // Populate form with finding data
      setFormUrl(finding.url || "")
      setFormTags(finding.metadata?.tags?.join(", ") || "")
      setFormSeverity(finding.severity || "Medium")
      setFormSection(finding.section || "Rogue Apps")
      setFormSubsection(finding.subsection || "Rogue Apps")
      setIsEditingFinding(true)
      setShowDialog(true)
      return
    }
    
    if (finding.section === "Lead Generation") {
      setEditingFinding(finding)
      // Populate form with finding data
      setFormUrl(finding.url || "")
      setFormTags(finding.metadata?.tags?.join(", ") || "")
      setFormSeverity(finding.severity || "Medium")
      setFormSection(finding.section || "Lead Generation")
      setFormSubsection(finding.subsection || "Lead Generation")
      setIsEditingFinding(true)
      setShowDialog(true)
      return
    }
    
    if (finding.section === "Email Fraud") {
      setEditingFinding(finding)
      // Populate form with finding data
      setFormUrl(finding.url || "")
      setFormTags(finding.metadata?.tags?.join(", ") || "")
      setFormSeverity(finding.severity || "Medium")
      setFormSection(finding.section || "Email Fraud")
      setFormSubsection(finding.subsection || "Email Fraud")
      setIsEditingFinding(true)
      setShowDialog(true)
      return
    }
    
    if (finding.section === "Fake Location") {
      setEditingFinding(finding)
      // Populate form with finding data
      setFormUrl(finding.url || "")
      setFormTags(finding.metadata?.tags?.join(", ") || "")
      setFormSeverity(finding.severity || "Medium")
      setFormSection(finding.section || "Fake Location")
      setFormSubsection(finding.subsection || "Fake Location")
      setIsEditingFinding(true)
      setShowDialog(true)
      return
    }
    
    if (finding.section === "Malware") {
      setEditingFinding(finding)
      // Populate form with finding data
      setFormUrl(finding.url || "")
      setFormTags(finding.metadata?.tags?.join(", ") || "")
      setFormSeverity(finding.severity || "Medium")
      setFormSection(finding.section || "Malware")
      setFormSubsection(finding.subsection || "Malware")
      setIsEditingFinding(true)
      setShowDialog(true)
      return
    }
    
    toast({
      title: "Not implemented",
      description: "Editing findings for this section is not yet implemented",
      variant: "destructive",
    })
  }
  
  // Handle deleting a finding
  const handleDeleteFinding = (finding: any) => {
    if (finding.section === "Domain Watch" || finding.section === "Social Media" || finding.section === "Data Exposure" || finding.section === "Malicious Sites" || finding.section === "Fake Ads" || finding.section === "Fake Hiring" || finding.section === "Rogue Apps" || finding.section === "Lead Generation" || finding.section === "Email Fraud" || finding.section === "Fake Location" || finding.section === "Malware") {
      setFindingToDelete(finding)
      setDeleteModalOpen(true)
      return
    }
    
    toast({
      title: "Not implemented",
      description: "Deleting findings for this section is not yet implemented",
      variant: "destructive",
    })
  }
  
  // Confirm delete
  const confirmDeleteFinding = async () => {
    if (!findingToDelete) return
    
    setIsDeletingFinding(findingToDelete.id)
    
    try {
      const findingId = extractDomainId(findingToDelete) || findingToDelete.id
      
      if (!findingId) {
        toast({
          title: "Error",
          description: "Invalid finding ID",
          variant: "destructive",
        })
        setIsDeletingFinding(null)
        return
      }
      
      let endpoint = ""
      let successMessage = ""
      
      if (findingToDelete.section === "Domain Watch") {
        endpoint = `/domain-watch/impersonated-domains/${findingId}`
        successMessage = "Domain deleted successfully"
      } else if (findingToDelete.section === "Social Media") {
        if (findingToDelete.subsection === "Brand Impersonation") {
          endpoint = `/social-media/brand-impersonation/${findingId}`
          successMessage = "Brand impersonation deleted successfully"
        } else if (findingToDelete.subsection === "VVIP Impersonation") {
          endpoint = `/social-media/vvip-impersonation/${findingId}`
          successMessage = "VVIP impersonation deleted successfully"
        } else {
          toast({
            title: "Error",
            description: "Unknown social media type",
            variant: "destructive",
          })
          setIsDeletingFinding(null)
          return
        }
      } else if (findingToDelete.section === "Data Exposure") {
        if (findingToDelete.subsection === "Exposed Docs") {
          endpoint = `/data-exposure/exposed-docs/${findingId}`
          successMessage = "Exposed document deleted successfully"
        } else if (findingToDelete.subsection === "Exposed Emails") {
          endpoint = `/data-exposure/exposed-emails/${findingId}`
          successMessage = "Exposed email deleted successfully"
        } else if (findingToDelete.subsection === "Exposed Tokens") {
          endpoint = `/data-exposure/exposed-tokens/${findingId}`
          successMessage = "Exposed token deleted successfully"
        } else if (findingToDelete.subsection === "Exposed Repositories") {
          endpoint = `/data-exposure/exposed-repos/${findingId}`
          successMessage = "Exposed repository deleted successfully"
        } else if (findingToDelete.subsection === "Exposed Buckets") {
          endpoint = `/data-exposure/exposed-buckets/${findingId}`
          successMessage = "Exposed bucket deleted successfully"
        } else if (findingToDelete.subsection === "Exposed Pastes") {
          endpoint = `/data-exposure/exposed-pastes/${findingId}`
          successMessage = "Exposed paste deleted successfully"
        } else {
          toast({
            title: "Error",
            description: "Unknown data exposure type",
            variant: "destructive",
          })
          setIsDeletingFinding(null)
          return
        }
      } else if (findingToDelete.section === "Malicious Sites") {
        if (findingToDelete.subsection === "Phishing") {
          endpoint = `/malicious-sites/phishing/${findingId}`
          successMessage = "Phishing finding deleted successfully"
        } else if (findingToDelete.subsection === "Bogus Site") {
          endpoint = `/malicious-sites/bogus-site/${findingId}`
          successMessage = "Bogus site finding deleted successfully"
        } else if (findingToDelete.subsection === "Clone Site") {
          endpoint = `/malicious-sites/clone-site/${findingId}`
          successMessage = "Clone site finding deleted successfully"
        } else if (findingToDelete.subsection === "Fake Survey") {
          endpoint = `/malicious-sites/fake-survey/${findingId}`
          successMessage = "Fake survey finding deleted successfully"
        } else if (findingToDelete.subsection === "Malicious Redirect") {
          endpoint = `/malicious-sites/malicious-redirect/${findingId}`
          successMessage = "Malicious redirect finding deleted successfully"
        } else {
          toast({
            title: "Error",
            description: "Unknown malicious sites type",
            variant: "destructive",
          })
          setIsDeletingFinding(null)
          return
        }
      } else if (findingToDelete.section === "Fake Ads") {
        if (findingToDelete.subsection === "Social Media Ads") {
          endpoint = `/malvertising/social-media-ads/${findingId}`
          successMessage = "Social media ad deleted successfully"
        } else if (findingToDelete.subsection === "Google Ads") {
          endpoint = `/malvertising/google-ads/${findingId}`
          successMessage = "Google ad deleted successfully"
        } else {
          toast({
            title: "Error",
            description: "Unknown fake ads type",
            variant: "destructive",
          })
          setIsDeletingFinding(null)
          return
        }
      } else if (findingToDelete.section === "Fake Hiring") {
        endpoint = `/incidents/fake-hiring/${findingId}`
        successMessage = "Fake hiring finding deleted successfully"
      } else if (findingToDelete.section === "Rogue Apps") {
        endpoint = `/incidents/rogue-app/${findingId}`
        successMessage = "Rogue app finding deleted successfully"
      } else if (findingToDelete.section === "Lead Generation") {
        endpoint = `/incidents/lead-generation/${findingId}`
        successMessage = "Lead generation finding deleted successfully"
      } else if (findingToDelete.section === "Email Fraud") {
        endpoint = `/incidents/email-fraud/${findingId}`
        successMessage = "Email fraud finding deleted successfully"
      } else if (findingToDelete.section === "Fake Location") {
        endpoint = `/incidents/fake-location/${findingId}`
        successMessage = "Fake location finding deleted successfully"
      } else if (findingToDelete.section === "Malware") {
        endpoint = `/incidents/malware/${findingId}`
        successMessage = "Malware finding deleted successfully"
      } else {
        toast({
          title: "Error",
          description: "Unknown section",
          variant: "destructive",
        })
        setIsDeletingFinding(null)
        return
      }
      
      const response = await apiClient.delete(endpoint)
      
      if (response.error) {
        toast({
          title: "Error",
          description: response.error?.message || response.error || "Failed to delete finding",
          variant: "destructive",
        })
        setIsDeletingFinding(null)
        return
      }
      
      toast({
        title: "Success",
        description: successMessage,
      })
      
      setDeleteModalOpen(false)
      setFindingToDelete(null)
      
      // Refresh data based on section
      if (findingToDelete.section === "Domain Watch") {
        await refetchDomainWatch()
      } else if (findingToDelete.section === "Social Media") {
        await refetchSocialMedia()
      } else if (findingToDelete.section === "Data Exposure") {
        await refetchDataExposure()
      } else if (findingToDelete.section === "Malicious Sites") {
        await refetchMaliciousSites()
      } else if (findingToDelete.section === "Fake Ads") {
        await refetchFakeAds()
      } else if (findingToDelete.section === "Fake Hiring") {
        await refetchFakeHiring()
      } else if (findingToDelete.section === "Rogue Apps") {
        await refetchRogueApps()
      } else if (findingToDelete.section === "Lead Generation") {
        await refetchLeadGeneration()
      } else if (findingToDelete.section === "Email Fraud") {
        await refetchEmailFraud()
      } else if (findingToDelete.section === "Fake Location") {
        await refetchFakeLocation()
      } else if (findingToDelete.section === "Malware") {
        await refetchMalware()
      }
      
      // Close details panel if deleted finding was selected
      if (selectedFindingId === findingToDelete.id) {
        setSelectedFindingId("")
        setIsDetailsOpen(false)
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error?.message || "Failed to delete finding",
        variant: "destructive",
      })
    } finally {
      setIsDeletingFinding(null)
    }
  }
  
  // Handle updating a finding
  const handleUpdateFinding = async () => {
    if (!editingFinding) return
    
    if (!formUrl.trim()) {
      toast({
        title: "Validation Error",
        description: "URL/Asset is required",
        variant: "destructive",
      })
      return
    }
    
    setIsCreatingFinding(true) // Reuse this state for update too
    
    try {
      // Handle Domain Watch update
      if (editingFinding.section === "Domain Watch") {
        // Extract and validate domain from URL
        const domain = extractDomainFromUrl(formUrl)
        if (!domain) {
          toast({
            title: "Validation Error",
            description: "Please enter a valid domain URL",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "HIGH"
        
        // Convert tags to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Prepare request body
        const requestBody: any = {
          domain: domain,
          severity: apiSeverity,
          org_id: orgId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const domainId = extractDomainId(editingFinding)
        
        if (!domainId) {
          toast({
            title: "Error",
            description: "Invalid domain ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const response = await apiClient.patch(`/domain-watch/impersonated-domains/${domainId}`, requestBody)
      
      if (response.error) {
        toast({
          title: "Error",
          description: response.error?.message || response.error || "Failed to update domain",
          variant: "destructive",
        })
        setIsCreatingFinding(false)
        return
      }
      
      toast({
        title: "Success",
        description: "Domain updated successfully",
      })
      
      // Reset form
      setFormUrl("")
      setFormTags("")
      setFormSeverity("Medium")
      setFormOrganizationId(availableOrganizations[0]?.id || null)
      setIsEditingFinding(false)
      setEditingFinding(null)
      setShowDialog(false)
      
        // Refresh domain watch data
        await refetchDomainWatch()
        return
      }
      
      // Handle Social Media - Brand Impersonation update
      if (editingFinding.section === "Social Media" && editingFinding.subsection === "Brand Impersonation") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const requestBody: any = {
          url: formUrl.trim(),
          org_id: orgId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.patch(`/social-media/brand-impersonation/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update brand impersonation",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Brand impersonation updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh social media data
        await refetchSocialMedia()
        return
      }
      
      // Handle Social Media - VVIP Impersonation update
      if (editingFinding.section === "Social Media" && editingFinding.subsection === "VVIP Impersonation") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const requestBody: any = {
          url: formUrl.trim(),
          targetExecutive: "Executive", // Default value
          org_id: orgId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.patch(`/social-media/vvip-impersonation/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update VVIP impersonation",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "VVIP impersonation updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh social media data
        await refetchSocialMedia()
        return
      }
      
      // Handle Data Exposure - Exposed Docs update
      if (editingFinding.section === "Data Exposure" && editingFinding.subsection === "Exposed Docs") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        const requestBody: any = {
          url: formUrl.trim(),
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        requestBody.org_id = orgId // Add organization ID
        
        const response = await apiClient.patch(`/data-exposure/exposed-docs/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update exposed document",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Exposed document updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh data exposure data
        await refetchDataExposure()
        return
      }
      
      // Handle Data Exposure - Exposed Emails update
      if (editingFinding.section === "Data Exposure" && editingFinding.subsection === "Exposed Emails") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const validation = validateAndPrepareDataExposureBody(formUrl, formTags, formOrganizationId, formSeverity)
        
        if (!validation.isValid) {
          toast({
            title: "Validation Error",
            description: validation.error || "Invalid input",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const response = await apiClient.patch(`/data-exposure/exposed-emails/${findingId}`, validation.requestBody!)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update exposed email",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Exposed email updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh data exposure data
        await refetchDataExposure()
        return
      }
      
      // Handle Data Exposure - Exposed Tokens update
      if (editingFinding.section === "Data Exposure" && editingFinding.subsection === "Exposed Tokens") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const validation = validateAndPrepareDataExposureBody(formUrl, formTags, formOrganizationId, formSeverity)
        
        if (!validation.isValid) {
          toast({
            title: "Validation Error",
            description: validation.error || "Invalid input",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const response = await apiClient.patch(`/data-exposure/exposed-tokens/${findingId}`, validation.requestBody!)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update exposed token",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Exposed token updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh data exposure data
        await refetchDataExposure()
        return
      }
      
      // Handle Data Exposure - Exposed Repositories update
      if (editingFinding.section === "Data Exposure" && editingFinding.subsection === "Exposed Repositories") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const validation = validateAndPrepareDataExposureBody(formUrl, formTags, formOrganizationId, formSeverity)
        
        if (!validation.isValid) {
          toast({
            title: "Validation Error",
            description: validation.error || "Invalid input",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const response = await apiClient.patch(`/data-exposure/exposed-repos/${findingId}`, validation.requestBody!)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update exposed repository",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Exposed repository updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh data exposure data
        await refetchDataExposure()
        return
      }
      
      // Handle Data Exposure - Exposed Buckets update
      if (editingFinding.section === "Data Exposure" && editingFinding.subsection === "Exposed Buckets") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const validation = validateAndPrepareDataExposureBody(formUrl, formTags, formOrganizationId, formSeverity)
        
        if (!validation.isValid) {
          toast({
            title: "Validation Error",
            description: validation.error || "Invalid input",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const response = await apiClient.patch(`/data-exposure/exposed-buckets/${findingId}`, validation.requestBody!)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update exposed bucket",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Exposed bucket updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh data exposure data
        await refetchDataExposure()
        return
      }
      
      // Handle Data Exposure - Exposed Pastes update
      if (editingFinding.section === "Data Exposure" && editingFinding.subsection === "Exposed Pastes") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const validation = validateAndPrepareDataExposureBody(formUrl, formTags, formOrganizationId, formSeverity)
        
        if (!validation.isValid) {
          toast({
            title: "Validation Error",
            description: validation.error || "Invalid input",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Note: Exposed Pastes uses pasteUrl instead of url
        const requestBody = { ...validation.requestBody!, pasteUrl: validation.requestBody!.url, url: undefined }
        delete requestBody.url
        
        const response = await apiClient.patch(`/data-exposure/exposed-pastes/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update exposed paste",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Exposed paste updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh data exposure data
        await refetchDataExposure()
        return
      }
      
      // Handle Malicious Sites - Phishing update
      if (editingFinding.section === "Malicious Sites" && editingFinding.subsection === "Phishing") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Validate URL
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "URL/Asset is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!isValidUrl(formUrl.trim())) {
          toast({
            title: "Validation Error",
            description: "Please enter a valid URL (must start with http:// or https://)",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Extract domain from URL
        const domain = extractDomainFromUrl(formUrl.trim())
        if (!domain) {
          toast({
            title: "Validation Error",
            description: "Could not extract domain from URL",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
          .slice(0, 50)
        
        // Prepare request body
        const requestBody: any = {
          url: formUrl.trim(),
          domain: domain,
          severity: apiSeverity,
          status: statusToApiMap[statusOverrides[editingFinding.id] || editingFinding.status] || "MONITOR",
          org_id: orgId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.patch(`/malicious-sites/phishing/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update phishing finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Phishing finding updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh malicious sites data
        await refetchMaliciousSites()
        return
      }
      
      // Handle Malicious Sites - Bogus Site update
      if (editingFinding.section === "Malicious Sites" && editingFinding.subsection === "Bogus Site") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "URL is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Validate URL format
        if (!isValidUrl(formUrl.trim())) {
          toast({
            title: "Validation Error",
            description: "Please enter a valid URL (must start with http:// or https://)",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Extract domain from URL
        const domain = extractDomainFromUrl(formUrl.trim())
        if (!domain) {
          toast({
            title: "Validation Error",
            description: "Could not extract domain from URL. Please provide a valid URL.",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Prepare request body
        const requestBody: any = {
          url: formUrl.trim(),
          domain: domain,
          severity: apiSeverity,
          status: statusToApiMap[statusOverrides[editingFinding.id] || editingFinding.status] || "MONITOR",
          org_id: orgId, // Add organization ID
        }
        
        const response = await apiClient.patch(`/malicious-sites/bogus-site/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update bogus site finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Bogus site finding updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh malicious sites data
        await refetchMaliciousSites()
        return
      }
      
      // Handle Malicious Sites - Clone Site update
      if (editingFinding.section === "Malicious Sites" && editingFinding.subsection === "Clone Site") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "URL is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Validate URL format
        if (!isValidUrl(formUrl.trim())) {
          toast({
            title: "Validation Error",
            description: "Please enter a valid URL (must start with http:// or https://)",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Prepare request body
        const requestBody: any = {
          url: formUrl.trim(),
          severity: apiSeverity,
          status: statusToApiMap[statusOverrides[editingFinding.id] || editingFinding.status] || "MONITOR",
          org_id: orgId, // Add organization ID
        }
        
        const response = await apiClient.patch(`/malicious-sites/clone-site/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update clone site finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Clone site finding updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh malicious sites data
        await refetchMaliciousSites()
        return
      }
      
      // Handle Malicious Sites - Fake Survey update
      if (editingFinding.section === "Malicious Sites" && editingFinding.subsection === "Fake Survey") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "URL is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Validate URL format
        if (!isValidUrl(formUrl.trim())) {
          toast({
            title: "Validation Error",
            description: "Please enter a valid URL (must start with http:// or https://)",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Prepare request body
        const requestBody: any = {
          url: formUrl.trim(),
          severity: apiSeverity,
          status: statusToApiMap[statusOverrides[editingFinding.id] || editingFinding.status] || "MONITOR",
          org_id: orgId, // Add organization ID
        }
        
        const response = await apiClient.patch(`/malicious-sites/fake-survey/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update fake survey finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Fake survey finding updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh malicious sites data
        await refetchMaliciousSites()
        return
      }
      
      // Handle Malicious Sites - Malicious Redirect update
      if (editingFinding.section === "Malicious Sites" && editingFinding.subsection === "Malicious Redirect") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "URL/Asset is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Validate URL format
        if (!isValidUrl(formUrl.trim())) {
          toast({
            title: "Validation Error",
            description: "Please enter a valid URL (must start with http:// or https://)",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Malicious Redirect uses sourceUrl instead of url
        const requestBody: any = {
          sourceUrl: formUrl.trim(),
          severity: severityToApiMap[formSeverity] || "MEDIUM",
          status: statusToApiMap[statusOverrides[editingFinding.id] || editingFinding.status] || "MONITOR",
          org_id: orgId, // Add organization ID
        }
        
        const response = await apiClient.patch(`/malicious-sites/malicious-redirect/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update malicious redirect finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Malicious redirect finding updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh malicious sites data
        await refetchMaliciousSites()
        return
      }
      
      // Handle Fake Ads - Social Media Ads update
      if (editingFinding.section === "Fake Ads" && editingFinding.subsection === "Social Media Ads") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "Ad URL is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Normalize URL
        const normalizedUrl = normalizeUrl(formUrl.trim())
        
        // Validate URL format
        if (!isValidUrl(normalizedUrl)) {
          toast({
            title: "Validation Error",
            description: "Please enter a valid URL",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Convert tags to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
          .slice(0, 50)
        
        // Prepare request body
        const requestBody: any = {
          adUrl: normalizedUrl,
          org_id: orgId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.patch(`/malvertising/social-media-ads/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update social media ad",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Social media ad updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh fake ads data
        await refetchFakeAds()
        return
      }
      
      // Handle Fake Ads - Google Ads update
      if (editingFinding.section === "Fake Ads" && editingFinding.subsection === "Google Ads") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "Ad URL is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Normalize URL
        const normalizedUrl = normalizeUrl(formUrl.trim())
        
        // Validate URL format
        if (!isValidUrl(normalizedUrl)) {
          toast({
            title: "Validation Error",
            description: "Please enter a valid URL",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Convert tags to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
          .slice(0, 50)
        
        // Prepare request body
        const requestBody: any = {
          adUrl: normalizedUrl,
          org_id: orgId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.patch(`/malvertising/google-ads/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update Google ad",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Google ad updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh fake ads data
        await refetchFakeAds()
        return
      }
      
      // Handle Fake Hiring update
      if (editingFinding.section === "Fake Hiring") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "URL/Asset is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
        const normalizedUrl = normalizeUrl(formUrl.trim())
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const requestBody: any = {
          url: normalizedUrl,
          severity: apiSeverity,
          org_id: orgId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.patch(`/incidents/fake-hiring/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update fake hiring finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Fake hiring finding updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh fake hiring data
        await refetchFakeHiring()
        return
      }
      
      // Handle Rogue Apps update
      if (editingFinding.section === "Rogue Apps") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "URL/Asset is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
        const normalizedUrl = normalizeUrl(formUrl.trim())
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const requestBody: any = {
          url: normalizedUrl,
          severity: apiSeverity,
          org_id: orgId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.patch(`/incidents/rogue-app/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update rogue app finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Rogue app finding updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh rogue apps data
        await refetchRogueApps()
        return
      }
      
      // Handle Lead Generation update
      if (editingFinding.section === "Lead Generation") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "URL/Asset is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
        const normalizedUrl = normalizeUrl(formUrl.trim())
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const requestBody: any = {
          url: normalizedUrl,
          severity: apiSeverity,
          org_id: orgId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.patch(`/incidents/lead-generation/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update lead generation finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Lead generation finding updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh lead generation data
        await refetchLeadGeneration()
        return
      }
      
      // Handle Email Fraud update
      if (editingFinding.section === "Email Fraud") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "Email address is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Validate email format
        if (!isValidEmail(formUrl.trim())) {
          toast({
            title: "Validation Error",
            description: "Please enter a valid email address",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const requestBody: any = {
          emailAddress: formUrl.trim(), // Use email address, not URL
          severity: apiSeverity,
          org_id: orgId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.patch(`/incidents/email-fraud/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update email fraud finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Email fraud finding updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh email fraud data
        await refetchEmailFraud()
        return
      }
      
      // Handle Fake Location update
      if (editingFinding.section === "Fake Location") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "URL/Asset is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
        const normalizedUrl = normalizeUrl(formUrl.trim())
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const requestBody: any = {
          url: normalizedUrl,
          severity: apiSeverity,
          org_id: orgId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.patch(`/incidents/fake-location/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update fake location finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Fake location finding updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh fake location data
        await refetchFakeLocation()
        return
      }
      
      // Handle Malware update
      if (editingFinding.section === "Malware") {
        const findingId = extractDomainId(editingFinding) || editingFinding.id
        
        if (!findingId) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        if (!formUrl.trim()) {
          toast({
            title: "Validation Error",
            description: "URL/Asset is required",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        // Normalize URL (add https:// if missing, preserve http:// if explicitly provided)
        const normalizedUrl = normalizeUrl(formUrl.trim())
        
        // Map UI severity to API severity
        const apiSeverity = severityToApiMap[formSeverity] || "MEDIUM"
        
        // Convert tags to array
        const tagsArray = formTags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(editingFinding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        const requestBody: any = {
          url: normalizedUrl,
          severity: apiSeverity,
          org_id: orgId, // Add organization ID
        }
        
        if (tagsArray.length > 0) {
          requestBody.tags = tagsArray
        }
        
        const response = await apiClient.patch(`/incidents/malware/${findingId}`, requestBody)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update malware finding",
            variant: "destructive",
          })
          setIsCreatingFinding(false)
          return
        }
        
        toast({
          title: "Success",
          description: "Malware finding updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormTags("")
        setFormSeverity("Medium")
        setIsEditingFinding(false)
        setEditingFinding(null)
        setShowDialog(false)
        
        // Refresh malware data
        await refetchMalware()
        return
      }
      
      // Unknown section
      toast({
        title: "Error",
        description: "Unknown section for update",
        variant: "destructive",
      })
      setIsCreatingFinding(false)
    } catch (error: any) {
      toast({
        title: "Error",
        description: error?.message || "Failed to update finding",
        variant: "destructive",
      })
    } finally {
      setIsCreatingFinding(false)
    }
  }

  const openManualCreate = (section: string, subsection: string) => {
    setFormSection(section)
    setFormSubsection(subsection)
    setIsEditingFinding(false)
    setEditingFinding(null)
    // Reset form
    setFormUrl("")
    setFormTags("")
    setFormSeverity("Medium")
    setFormOrganizationId(availableOrganizations[0]?.id || null)
    setShowDialog(true)
  }

  const getSubsectionsForForm = (sectionLabel: string) => {
    const section = workspaceSections.find((item) => item.label === sectionLabel)
    if (!section || section.subsections.length === 0) {
      return [sectionLabel]
    }
    return section.subsections
  }

  const handleFindingStatusChange = async (findingId: string, nextStatus: string) => {
    const finding = allFindings.find((f) => f.id === findingId)
    const currentStatus = statusOverrides[findingId] ?? finding?.status
    
    // If it's a Domain Watch finding, update via API
    if (finding?.section === "Domain Watch") {
      setIsUpdatingStatus(findingId)
      
      try {
        // Map UI status to API status (uppercase)
        const apiStatus = statusToApiMap[nextStatus] || "MONITOR"
        
        const domainId = extractDomainId(finding) || findingId
        
        if (!domainId) {
          toast({
            title: "Error",
            description: "Invalid domain ID",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(finding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        const response = await apiClient.patch(`/domain-watch/impersonated-domains/${domainId}`, {
          status: apiStatus,
          org_id: orgId, // Add organization ID
        })
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update status",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
          [findingId]: nextStatus,
        }))
        
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
        
        // Refresh domain watch data
        await refetchDomainWatch()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
        setIsUpdatingStatus(null)
      }
      return
    }
    
    // If it's a Social Media finding, update via API
    if (finding?.section === "Social Media") {
      setIsUpdatingStatus(findingId)
      
      try {
        // Map UI status to API status (uppercase)
        const apiStatus = statusToApiMap[nextStatus] || "MONITOR"
        
        const findingIdStr = extractDomainId(finding) || findingId
        
        if (!findingIdStr) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        let endpoint = ""
        if (finding.subsection === "Brand Impersonation") {
          endpoint = `/social-media/brand-impersonation/${findingIdStr}`
        } else if (finding.subsection === "VVIP Impersonation") {
          endpoint = `/social-media/vvip-impersonation/${findingIdStr}`
        } else {
          toast({
            title: "Error",
            description: "Unknown social media type",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(finding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        const response = await apiClient.patch(endpoint, {
          status: apiStatus,
          org_id: orgId, // Add organization ID
        })
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update status",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
          [findingId]: nextStatus,
        }))
        
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
        
        // Refresh social media data
        await refetchSocialMedia()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
        setIsUpdatingStatus(null)
      }
      return
    }
    
    // If it's a Data Exposure finding, update via API
    if (finding?.section === "Data Exposure") {
      setIsUpdatingStatus(findingId)
      
      try {
        // Map UI status to API status (uppercase)
        const apiStatus = statusToApiMap[nextStatus] || "MONITOR"
        
        const findingIdStr = extractDomainId(finding) || findingId
        
        if (!findingIdStr) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        let endpoint = ""
        if (finding.subsection === "Exposed Docs") {
          endpoint = `/data-exposure/exposed-docs/${findingIdStr}`
        } else if (finding.subsection === "Exposed Emails") {
          endpoint = `/data-exposure/exposed-emails/${findingIdStr}`
        } else if (finding.subsection === "Exposed Tokens") {
          endpoint = `/data-exposure/exposed-tokens/${findingIdStr}`
        } else if (finding.subsection === "Exposed Repositories") {
          endpoint = `/data-exposure/exposed-repos/${findingIdStr}`
        } else if (finding.subsection === "Exposed Buckets") {
          endpoint = `/data-exposure/exposed-buckets/${findingIdStr}`
        } else if (finding.subsection === "Exposed Pastes") {
          endpoint = `/data-exposure/exposed-pastes/${findingIdStr}`
        } else {
          toast({
            title: "Error",
            description: "Unknown data exposure type",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(finding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        const response = await apiClient.patch(endpoint, {
          status: apiStatus,
          org_id: orgId, // Add organization ID
        })
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update status",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
          [findingId]: nextStatus,
        }))
        
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
        
        // Refresh data exposure data
        await refetchDataExposure()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
        setIsUpdatingStatus(null)
      }
      return
    }
    
    // If it's a Malicious Sites finding, update via API
    if (finding?.section === "Malicious Sites") {
      setIsUpdatingStatus(findingId)
      
      try {
        // Map UI status to API status (uppercase)
        const apiStatus = statusToApiMap[nextStatus] || "MONITOR"
        
        const findingIdStr = extractDomainId(finding) || findingId
        
        if (!findingIdStr) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        let endpoint = ""
        if (finding.subsection === "Phishing") {
          endpoint = `/malicious-sites/phishing/${findingIdStr}`
        } else if (finding.subsection === "Bogus Site") {
          endpoint = `/malicious-sites/bogus-site/${findingIdStr}`
        } else if (finding.subsection === "Clone Site") {
          endpoint = `/malicious-sites/clone-site/${findingIdStr}`
        } else if (finding.subsection === "Fake Survey") {
          endpoint = `/malicious-sites/fake-survey/${findingIdStr}`
        } else if (finding.subsection === "Malicious Redirect") {
          endpoint = `/malicious-sites/malicious-redirect/${findingIdStr}`
        } else {
          toast({
            title: "Error",
            description: "Unknown malicious sites type",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(finding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        const response = await apiClient.patch(endpoint, {
          status: apiStatus,
          org_id: orgId, // Add organization ID
        })
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update status",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
          [findingId]: nextStatus,
        }))
        
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
        
        // Refresh malicious sites data
        await refetchMaliciousSites()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
        setIsUpdatingStatus(null)
      }
      return
    }
    
    // If it's a Fake Ads finding, update via API
    if (finding?.section === "Fake Ads") {
      setIsUpdatingStatus(findingId)
      
      try {
        // Map UI status to API status (uppercase)
        const apiStatus = statusToApiMap[nextStatus] || "MONITOR"
        
        const findingIdStr = extractDomainId(finding) || findingId
        
        if (!findingIdStr) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        let endpoint = ""
        if (finding.subsection === "Social Media Ads") {
          endpoint = `/malvertising/social-media-ads/${findingIdStr}`
        } else if (finding.subsection === "Google Ads") {
          endpoint = `/malvertising/google-ads/${findingIdStr}`
        } else {
          toast({
            title: "Error",
            description: "Unknown fake ads type",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(finding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        const response = await apiClient.patch(endpoint, {
          status: apiStatus,
          org_id: orgId, // Add organization ID
        })
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update status",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
          [findingId]: nextStatus,
        }))
        
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
        
        // Refresh fake ads data
        await refetchFakeAds()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
        setIsUpdatingStatus(null)
      }
      return
    }
    
    // If it's a Fake Hiring finding, update via API
    if (finding?.section === "Fake Hiring") {
      setIsUpdatingStatus(findingId)
      
      try {
        // Map UI status to API status (uppercase)
        const apiStatus = statusToApiMap[nextStatus] || "MONITOR"
        
        const findingIdStr = extractDomainId(finding) || findingId
        
        if (!findingIdStr) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(finding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        const response = await apiClient.patch(`/incidents/fake-hiring/${findingIdStr}`, {
          status: apiStatus,
          org_id: orgId, // Add organization ID
        })
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update status",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
          [findingId]: nextStatus,
        }))
        
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
        
        // Refresh fake hiring data
        await refetchFakeHiring()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
        setIsUpdatingStatus(null)
      }
      return
    }
    
    // If it's a Rogue Apps finding, update via API
    if (finding?.section === "Rogue Apps") {
      setIsUpdatingStatus(findingId)
      
      try {
        // Map UI status to API status (uppercase)
        const apiStatus = statusToApiMap[nextStatus] || "MONITOR"
        
        const findingIdStr = extractDomainId(finding) || findingId
        
        if (!findingIdStr) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(finding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        const response = await apiClient.patch(`/incidents/rogue-app/${findingIdStr}`, {
          status: apiStatus,
          org_id: orgId, // Add organization ID
        })
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update status",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
          [findingId]: nextStatus,
        }))
        
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
        
        // Refresh rogue apps data
        await refetchRogueApps()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
        setIsUpdatingStatus(null)
      }
      return
    }
    
    // If it's a Lead Generation finding, update via API
    if (finding?.section === "Lead Generation") {
      setIsUpdatingStatus(findingId)
      
      try {
        // Map UI status to API status (uppercase)
        const apiStatus = statusToApiMap[nextStatus] || "MONITOR"
        
        const findingIdStr = extractDomainId(finding) || findingId
        
        if (!findingIdStr) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(finding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        const response = await apiClient.patch(`/incidents/lead-generation/${findingIdStr}`, {
          status: apiStatus,
          org_id: orgId, // Add organization ID
        })
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update status",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
          [findingId]: nextStatus,
        }))
        
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
        
        // Refresh lead generation data
        await refetchLeadGeneration()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
        setIsUpdatingStatus(null)
      }
      return
    }
    
    // If it's an Email Fraud finding, update via API
    if (finding?.section === "Email Fraud") {
      setIsUpdatingStatus(findingId)
      
      try {
        // Map UI status to API status (uppercase)
        const apiStatus = statusToApiMap[nextStatus] || "MONITOR"
        
        const findingIdStr = extractDomainId(finding) || findingId
        
        if (!findingIdStr) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(finding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        const response = await apiClient.patch(`/incidents/email-fraud/${findingIdStr}`, {
          status: apiStatus,
          org_id: orgId, // Add organization ID
        })
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update status",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
          [findingId]: nextStatus,
        }))
        
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
        
        // Refresh email fraud data
        await refetchEmailFraud()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
        setIsUpdatingStatus(null)
      }
      return
    }
    
    // If it's a Fake Location finding, update via API
    if (finding?.section === "Fake Location") {
      setIsUpdatingStatus(findingId)
      
      try {
        // Map UI status to API status (uppercase)
        const apiStatus = statusToApiMap[nextStatus] || "MONITOR"
        
        const findingIdStr = extractDomainId(finding) || findingId
        
        if (!findingIdStr) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(finding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        const response = await apiClient.patch(`/incidents/fake-location/${findingIdStr}`, {
          status: apiStatus,
          org_id: orgId, // Add organization ID
        })
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update status",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
          [findingId]: nextStatus,
        }))
        
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
        
        // Refresh fake location data
        await refetchFakeLocation()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
        setIsUpdatingStatus(null)
      }
      return
    }
    
    // If it's a Malware finding, update via API
    if (finding?.section === "Malware") {
      setIsUpdatingStatus(findingId)
      
      try {
        // Map UI status to API status (uppercase)
        const apiStatus = statusToApiMap[nextStatus] || "MONITOR"
        
        const findingIdStr = extractDomainId(finding) || findingId
        
        if (!findingIdStr) {
          toast({
            title: "Error",
            description: "Invalid finding ID",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Extract org_id from finding
        const orgId = extractOrgIdFromFinding(finding)
        if (!orgId) {
          toast({
            title: "Error",
            description: "Could not determine organization for this finding",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        const response = await apiClient.patch(`/incidents/malware/${findingIdStr}`, {
          status: apiStatus,
          org_id: orgId, // Add organization ID
        })
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error?.message || response.error || "Failed to update status",
            variant: "destructive",
          })
          setIsUpdatingStatus(null)
          return
        }
        
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
          [findingId]: nextStatus,
        }))
        
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
        
        // Refresh malware data
        await refetchMalware()
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
        setIsUpdatingStatus(null)
      }
      return
    }
    
    // For other findings, just update local state
    setStatusOverrides((prev) => ({
      ...prev,
      [findingId]: nextStatus,
    }))

    // Keep existing approved logic for non-Domain Watch, non-Social Media, non-Malicious Sites, non-Fake Ads, non-Fake Hiring, non-Rogue Apps, non-Lead Generation, non-Email Fraud, and non-Fake Location findings
    if (nextStatus === "Approved" && currentStatus !== "Approved" && finding?.section !== "Domain Watch" && finding?.section !== "Social Media" && finding?.section !== "Malicious Sites" && finding?.section !== "Fake Ads" && finding?.section !== "Fake Hiring" && finding?.section !== "Rogue Apps" && finding?.section !== "Lead Generation" && finding?.section !== "Email Fraud" && finding?.section !== "Fake Location") {
      const finding = allFindings.find((item) => item.id === findingId)
      if (!finding) return
      const incidentType = normalizeIncidentType(finding.metadata.type || finding.subsection || finding.section)
      const incidentStatus = getInitialIncidentStatus(activeOrgId, incidentType)
      const timestamp = new Date().toISOString()
      const incidentId = finding.id.replace("FND-", "")
      addPromotedIncident({
        id: incidentId,
        findingId: finding.id,
        title: finding.title,
        summary: finding.evidence.text,
        url: finding.url,
        platform: finding.metadata.platform,
        organizationId: activeOrgId,
        organizationName: activeOrgName,
        severity: finding.severity,
        status: incidentStatus,
        type: incidentType,
        source: finding.source,
        added: timestamp,
        modified: timestamp,
        promotionTimestamp: timestamp,
        screenshots: finding.evidence.screenshots,
        comments: [],
        timeline: [
          {
            id: `t-${incidentId}-promotion`,
            type: "created",
            label: `Promoted from Workspace as ${incidentStatus}`,
            time: timestamp,
          },
        ],
      })
      toast({
        title: "Finding promoted",
        description: enablePreAuthorizationRules
          ? `Incident starts as ${incidentStatus}.`
          : "Incident starts as In-Review.",
      })
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-balance">Workspace</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {appliedOrgIds.length > 0 && <Badge variant="outline">Orgs: {appliedOrgIds.join(", ")}</Badge>}
        {(appliedDateRange.from || appliedDateRange.to) && (
          <Badge variant="outline">
            Date: {appliedDateRange.from || "Any"} → {appliedDateRange.to || "Any"}
          </Badge>
        )}
        {appliedCategory && <Badge variant="outline">Category: {appliedCategory}</Badge>}
      </div>

      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Workspace Sections</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {workspaceSections.map((section) => {
              const Icon = section.icon
              const isActive = section.label === activeSection
              return (
                <button
                  key={section.label}
                  type="button"
                  onClick={() => {
                    setActiveSection(section.label)
                    setActiveSubsection("")
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg border border-transparent px-2 py-2 text-left text-sm transition hover:bg-muted/40",
                    isActive && "border-primary/40 bg-primary/10 text-primary",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span className="flex-1">{section.label}</span>
                </button>
              )
            })}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="space-y-2">
              <CardTitle className="text-lg">{currentSection.label}</CardTitle>
              <p className="text-sm text-muted-foreground">{currentSection.description}</p>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" className="bg-transparent">
                  Export Section
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-8 w-[140px]">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All</SelectItem>
                    {statusOptions.map((status) => (
                      <SelectItem key={status} value={status}>
                        {status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={dateRangePreset} onValueChange={setDateRangePreset}>
                  <SelectTrigger className="h-8 w-[150px]">
                    <SelectValue placeholder="Date range" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Last 7 days">Last 7 days</SelectItem>
                    <SelectItem value="Last 30 days">Last 30 days</SelectItem>
                    <SelectItem value="Last 90 days">Last 90 days</SelectItem>
                    <SelectItem value="Custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search ID, URL, keyword, domain"
                  className="h-8 w-full md:w-[240px]"
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setStatusFilter("All")
                    setDateRangePreset("Last 30 days")
                    setCustomDateRange({ from: "", to: "" })
                    setSearchQuery("")
                  }}
                >
                  Clear
                </Button>
              </div>
              {dateRangePreset === "Custom" && (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="date"
                    value={customDateRange.from}
                    onChange={(event) => setCustomDateRange((prev) => ({ ...prev, from: event.target.value }))}
                    className="h-8 w-[160px]"
                  />
                  <Input
                    type="date"
                    value={customDateRange.to}
                    onChange={(event) => setCustomDateRange((prev) => ({ ...prev, to: event.target.value }))}
                    className="h-8 w-[160px]"
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <button
                  type="button"
                  onClick={() => setStatusFilter("All")}
                  className={cn(
                    "rounded-full border border-border/70 px-2 py-1 text-xs",
                    statusFilter === "All" && "border-primary/50 text-foreground",
                  )}
                >
                  Total: {baseFilteredFindings.length}
                </button>
                {statusOptions.map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={cn(
                      "rounded-full border border-border/70 px-2 py-1 text-xs",
                      statusFilter === status && "border-primary/50 text-foreground",
                    )}
                  >
                    {status}: {statusCounts[status] ?? 0}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Tabs value={resolvedActiveSubsection} onValueChange={setActiveSubsection}>
                    <TabsList className="flex flex-wrap">
                      {availableSubsections.map((subsection) => (
                        <TabsTrigger key={subsection} value={subsection}>
                          {subsection}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                  <Button
                    size="sm"
                    variant="default"
                    className="shadow-md hover:shadow-lg hover:!bg-primary/80 transition-shadow"
                    onClick={() => openManualCreate(currentSection.label, resolvedActiveSubsection)}
                  >
                    Add finding
                  </Button>
                </div>

                {(() => {
                  if (isLoadingDomainWatch && currentSection.label === "Domain Watch") {
                    return (
                      <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                        Loading domain watch data...
                      </div>
                    )
                  }
                  
                  if (filteredActiveFindings.length === 0) {
                    return (
                      <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                        No findings yet. Add a manual finding or wait for automated discovery.
                      </div>
                    )
                  }

                  return (
                    <div className="space-y-5">
                      <div className="rounded-lg border border-border bg-card/60">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-[60px]">Select</TableHead>
                              <TableHead>Finding</TableHead>
                              <TableHead>Severity</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Source</TableHead>
                              <TableHead>Created</TableHead>
                              <TableHead>Last Modified</TableHead>
                              <TableHead className="text-center">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {filteredActiveFindings.map((finding) => {
                              const isSelected = selectedFindingId === finding.id
                              return (
                                <TableRow
                                  key={finding.id}
                                  className={cn(
                                    "cursor-pointer text-xs transition hover:bg-muted/30",
                                    isSelected && "bg-muted/20",
                                  )}
                                  onClick={() => {
                                    setSelectedFindingId(finding.id)
                                    setIsDetailsOpen(true)
                                  }}
                                >
                                  <TableCell>
                                    <input
                                      type="radio"
                                      name="workspace-finding"
                                      checked={isSelected}
                                      onChange={() => setSelectedFindingId(finding.id)}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    <div className="space-y-1">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <p className="text-sm font-semibold text-foreground">
                                          {finding.public_id || finding.findingId || finding.id}
                                        </p>
                                        {finding.organization?.name ? (
                                          <Badge variant="outline" className="bg-purple-500/20 text-purple-400 border-purple-500/50">
                                            {finding.organization.name}
                                          </Badge>
                                        ) : null}
                                      </div>
                                      {finding.url && (
                                        <p className="text-muted-foreground">{finding.url}</p>
                                      )}
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant={severityMap[finding.severity]}>{finding.severity}</Badge>
                                  </TableCell>
                                  <TableCell>
                                    {(statusOverrides[finding.id] ?? finding.status) === "Approved" ? (
                                      <Badge 
                                        className="bg-green-500/20 text-green-400 border-green-500/50 shadow-[0_0_8px_rgba(34,197,94,0.3)] hover:shadow-[0_0_12px_rgba(34,197,94,0.4)] transition-shadow"
                                        variant="outline"
                                      >
                                        Approved
                                      </Badge>
                                    ) : (
                                      <Select
                                        value={statusOverrides[finding.id] ?? finding.status}
                                        onValueChange={(value) => handleFindingStatusChange(finding.id, value)}
                                        disabled={isUpdatingStatus === finding.id}
                                      >
                                        <SelectTrigger className="h-8 w-[160px] text-xs">
                                          <SelectValue placeholder={isUpdatingStatus === finding.id ? "Updating..." : "Update status"} />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {statusOptions.map((status) => (
                                            <SelectItem key={status} value={status}>
                                              {status}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant="outline">{finding.source}</Badge>
                                  </TableCell>
                                  <TableCell>{finding.created}</TableCell>
                                  <TableCell>{finding.modified}</TableCell>
                                  <TableCell className="text-center">
                                    <div className="flex flex-wrap justify-center gap-2">
                                      <Button 
                                        size="sm" 
                                        variant="default" 
                                        className="shadow-md hover:shadow-lg hover:!bg-primary/80 transition-shadow"
                                        disabled={isUpdatingStatus === finding.id || (statusOverrides[finding.id] ?? finding.status) === "Approved"}
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          handleFindingStatusChange(finding.id, "Approved")
                                        }}
                                      >
                                        Escalate
                                      </Button>
                                      {(finding.section === "Domain Watch" || finding.section === "Social Media" || finding.section === "Data Exposure" || finding.section === "Malicious Sites" || finding.section === "Fake Ads" || finding.section === "Fake Hiring" || finding.section === "Rogue Apps" || finding.section === "Lead Generation" || finding.section === "Email Fraud" || finding.section === "Fake Location" || finding.section === "Malware") && (
                                        <>
                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={(e) => {
                                              e.stopPropagation()
                                              handleEditFinding(finding)
                                            }}
                                            disabled={isDeletingFinding === finding.id}
                                            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                          >
                                            <Edit className="h-4 w-4" />
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={(e) => {
                                              e.stopPropagation()
                                              handleDeleteFinding(finding)
                                            }}
                                            disabled={isDeletingFinding === finding.id}
                                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                          >
                                            {isDeletingFinding === finding.id ? (
                                              <X className="h-4 w-4 animate-spin" />
                                            ) : (
                                              <Trash2 className="h-4 w-4" />
                                            )}
                                          </Button>
                                        </>
                                      )}
                                    </div>
                                  </TableCell>
                                </TableRow>
                              )
                            })}
                          </TableBody>
                        </Table>
                      </div>

                    </div>
                  )
                })()}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div
        className={`fixed right-0 top-0 z-40 h-full w-full max-w-xl border-l border-border bg-background/95 shadow-2xl backdrop-blur transition-transform duration-300 ${
          isDetailsOpen ? "translate-x-0" : "translate-x-full"
        } ${isDetailsOpen ? "pointer-events-auto" : "pointer-events-none"}`}
        role="dialog"
        aria-modal="false"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-border p-4">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Finding Panel</p>
              <p className="text-sm font-semibold text-foreground">
                {selectedFinding ? selectedFinding.title : "Select a finding"}
              </p>
              {selectedFinding && <p className="text-xs text-muted-foreground">ID {selectedFinding.id}</p>}
            </div>
            <Button variant="ghost" size="icon" onClick={() => setIsDetailsOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {!selectedFinding ? (
              <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                Select a finding in the table to review details.
              </div>
            ) : isLoadingDomainDetails && selectedFinding.section === "Domain Watch" ? (
              <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                Loading domain details...
              </div>
            ) : (
              <>
                <Card className="border border-border bg-card/60">
                  <CardHeader className="space-y-1">
                    <CardTitle className="text-base">Evidence</CardTitle>
                    <p className="text-xs text-muted-foreground">{selectedFinding.evidence.text}</p>
                  </CardHeader>
                  <CardContent className="grid grid-cols-2 gap-2">
                    {selectedFinding.evidence.screenshots.map((src, index) => (
                      <div key={`${selectedFinding.id}-shot-${index}`} className="overflow-hidden rounded-md border">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt="Evidence screenshot" className="h-24 w-full object-cover" loading="lazy" />
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card className="border border-border bg-card/60">
                  <CardHeader className="space-y-1">
                    <CardTitle className="text-base">Metadata</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs text-muted-foreground">
                    <div className="flex items-center justify-between">
                      <span>Platform</span>
                      <span className="font-medium text-foreground">{selectedFinding.metadata.platform}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Finding type</span>
                      <span className="font-medium text-foreground">{selectedFinding.metadata.type}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Created</span>
                      <span className="font-medium text-foreground">{selectedFinding.created}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Last modified</span>
                      <span className="font-medium text-foreground">{selectedFinding.modified}</span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border border-border bg-card/60">
                  <CardHeader className="space-y-1">
                    <CardTitle className="text-base">Analyst Notes</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">{selectedFinding.notes || domainDetails?.notes || "No notes available"}</CardContent>
                </Card>
                
                {domainDetails && selectedFinding.section === "Domain Watch" && (
                  <>
                    {domainDetails.whois && (
                      <Card className="border border-border bg-card/60">
                        <CardHeader className="space-y-1">
                          <CardTitle className="text-base">WHOIS</CardTitle>
                        </CardHeader>
                        <CardContent className="text-xs text-muted-foreground">
                          {typeof domainDetails.whois === "string" ? (
                            <div className="font-mono break-all">{domainDetails.whois}</div>
                          ) : (
                            <div className="space-y-2">
                              {domainDetails.whois.registrar && (
                                <div className="flex justify-between">
                                  <span>Registrar:</span>
                                  <span className="font-medium text-foreground">{domainDetails.whois.registrar}</span>
                                </div>
                              )}
                              {domainDetails.whois.registrant && (
                                <div className="flex justify-between">
                                  <span>Registrant:</span>
                                  <span>{domainDetails.whois.registrant}</span>
                                </div>
                              )}
                              {domainDetails.whois.registrantEmail && (
                                <div className="flex justify-between">
                                  <span>Email:</span>
                                  <span className="font-mono">{domainDetails.whois.registrantEmail}</span>
                                </div>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    )}
                    
                    {domainDetails.certificate && (
                      <Card className="border border-border bg-card/60">
                        <CardHeader className="space-y-1">
                          <CardTitle className="text-base">Certificate</CardTitle>
                        </CardHeader>
                        <CardContent className="text-xs text-muted-foreground">
                          {typeof domainDetails.certificate === "string" ? (
                            <div className="font-mono break-all">{domainDetails.certificate}</div>
                          ) : (
                            <div className="space-y-2">
                              {domainDetails.certificate.issuer && (
                                <div className="flex justify-between">
                                  <span>Issuer:</span>
                                  <span>{domainDetails.certificate.issuer}</span>
                                </div>
                              )}
                              {domainDetails.certificate.validTo && (
                                <div className="flex justify-between">
                                  <span>Valid To:</span>
                                  <span>{new Date(domainDetails.certificate.validTo).toLocaleDateString()}</span>
                                </div>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    )}
                  </>
                )}

                <Card className="border border-border bg-card/60">
                  <CardHeader className="space-y-1">
                    <CardTitle className="text-base">Tags</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    {selectedFinding.metadata.tags.map((tag) => (
                      <Badge key={tag} variant="outline">
                        {tag}
                      </Badge>
                    ))}
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </div>
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{isEditingFinding ? "Edit Finding" : "Create Manual Finding"}</DialogTitle>
            <DialogDescription>
              {isEditingFinding 
                ? "Update the finding information." 
                : "Add a new finding to the workspace section of your choice."
              }
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Section</p>
              <Select
                value={formSection}
                onValueChange={(value) => {
                  setFormSection(value)
                  const subsectionOptions = getSubsectionsForForm(value)
                  setFormSubsection(subsectionOptions[0])
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select section" />
                </SelectTrigger>
                <SelectContent>
                  {workspaceSections.map((section) => (
                    <SelectItem key={section.label} value={section.label}>
                      {section.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Subsection</p>
              <Select value={formSubsection} onValueChange={setFormSubsection}>
                <SelectTrigger>
                  <SelectValue placeholder="Select subsection" />
                </SelectTrigger>
                <SelectContent>
                  {getSubsectionsForForm(formSection).map((subsection) => (
                    <SelectItem key={subsection} value={subsection}>
                      {subsection}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
              <Select 
                value={formOrganizationId || ""} 
                onValueChange={setFormOrganizationId}
                disabled={isEditingFinding}
              >
                <SelectTrigger className={isEditingFinding ? "opacity-50 cursor-not-allowed" : ""}>
                  <SelectValue placeholder="Select organization" />
                </SelectTrigger>
                <SelectContent>
                  {availableOrganizations.map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      {org.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {formSection === "Email Fraud" ? "Email Address" : "URL / Asset"}
              </p>
              <Input 
                placeholder={formSection === "Email Fraud" ? "example@email.com" : "https://example.com"} 
                value={formUrl}
                onChange={(e) => setFormUrl(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Severity</p>
              <Select value={formSeverity} onValueChange={setFormSeverity}>
                <SelectTrigger>
                  <SelectValue placeholder="Select severity" />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(severityMap).map((severity) => (
                    <SelectItem key={severity} value={severity}>
                      {severity}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tags</p>
              <Input 
                placeholder="login, brand, phishing" 
                value={formTags}
                onChange={(e) => setFormTags(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button 
              onClick={isEditingFinding ? handleUpdateFinding : handleCreateFinding}
              disabled={isCreatingFinding}
            >
              {isCreatingFinding 
                ? (isEditingFinding ? "Updating..." : "Creating...") 
                : (isEditingFinding ? "Update finding" : "Create finding")
              }
            </Button>
            <Button 
              variant="outline" 
              className="bg-transparent" 
              onClick={() => {
                setShowDialog(false)
                setIsEditingFinding(false)
                setEditingFinding(null)
                // Reset form
                setFormUrl("")
                setFormTags("")
                setFormSeverity("Medium")
                setFormOrganizationId(availableOrganizations[0]?.id || null)
              }}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false)
          setFindingToDelete(null)
        }}
        onConfirm={confirmDeleteFinding}
        title="Delete Domain Finding"
        description={`Are you sure you want to delete "${findingToDelete?.title || findingToDelete?.url || 'this domain finding'}"? This action cannot be undone and will remove all associated data.`}
        itemName={findingToDelete?.title || findingToDelete?.url || undefined}
        isLoading={isDeletingFinding !== null}
      />
    </div>
  )
}
