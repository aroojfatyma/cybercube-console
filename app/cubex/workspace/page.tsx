"use client"

import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { useOrganizations } from "@/hooks/use-organizations"
import { addPromotedIncident, enablePreAuthorizationRules, getInitialIncidentStatus, normalizeIncidentType } from "@/lib/pre-authorization"
import { cn } from "@/lib/utils"
import {
  BadgeCheck,
  Bug,
  FileDown,
  Globe,
  MailWarning,
  MapPin,
  Megaphone,
  Network,
  ShieldAlert,
  Smartphone,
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
    id: "FND-2419",
    section: "Malicious Sites",
    subsection: "Phishing",
    title: "Credential harvest form hosted on typosquat",
    url: "https://secure-brand-login.info",
    severity: "Medium",
    status: "Approved",
    source: "CyberCube",
    created: "2025-09-22 08:45:44",
    modified: "2025-09-22 09:30:29",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Form posts to external endpoint collecting credentials.",
    },
    metadata: {
      platform: "Web",
      type: "Phishing",
      tags: ["typosquat", "login", "form"],
    },
    notes: "Approved for takedown. Pending registrar response.",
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
    id: "FND-2482",
    section: "Malicious Sites",
    subsection: "Bogus Site",
    title: "Fake support landing page with phone scam",
    url: "https://brand-support-assist.com",
    severity: "High",
    status: "In-Review",
    source: "Manual",
    created: "2025-09-23 11:06:33",
    modified: "2025-09-23 12:10:09",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Calls route to third-party scam center requesting payment.",
    },
    metadata: {
      platform: "Web",
      type: "Bogus Site",
      tags: ["support", "phone", "scam"],
    },
    notes: "Tracking phone numbers and registrar details.",
  },
  {
    id: "FND-2488",
    section: "Malicious Sites",
    subsection: "Clone Site",
    title: "Clone storefront mimicking brand shop",
    url: "https://brand-shop-clone.com",
    severity: "Critical",
    status: "In-Review",
    source: "CyberCube",
    created: "2025-09-24 02:12:51",
    modified: "2025-09-24 04:22:38",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Checkout collects card details and redirects to unknown gateway.",
    },
    metadata: {
      platform: "Web",
      type: "Clone Site",
      tags: ["storefront", "payment"],
    },
    notes: "Working with fraud team to notify customers.",
  },
  {
    id: "FND-2494",
    section: "Malicious Sites",
    subsection: "Fake Survey",
    title: "Survey claiming rewards for customer data",
    url: "https://brand-survey-rewards.com",
    severity: "Medium",
    status: "Monitoring",
    source: "External",
    created: "2025-09-21 15:32:17",
    modified: "2025-09-21 16:08:44",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Collects PII in exchange for fake gift cards.",
    },
    metadata: {
      platform: "Web",
      type: "Fake Survey",
      tags: ["survey", "PII"],
    },
    notes: "Awaiting hosting provider response.",
  },
  {
    id: "FND-2500",
    section: "Malicious Sites",
    subsection: "Malicious Redirect",
    title: "Redirect chain from expired blog post",
    url: "https://brand-blog.example.com/redirect",
    severity: "Medium",
    status: "In-Review",
    source: "Automated",
    created: "2025-09-24 01:12:14",
    modified: "2025-09-24 01:30:02",
    evidence: {
      screenshots: ["/placeholder.jpg"],
      text: "Redirect chain leads to malware download.",
    },
    metadata: {
      platform: "Web",
      type: "Malicious Redirect",
      tags: ["redirect", "malware"],
    },
    notes: "Needs content cleanup and redirect removal.",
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

const statusOptions = ["In-Review", "Monitoring", "Approved"]

export default function WorkspacePage() {
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const { organizations } = useOrganizations()
  const [activeSection, setActiveSection] = useState(workspaceSections[0].label)
  const [activeSubsection, setActiveSubsection] = useState("")
  const [selectedFindingId, setSelectedFindingId] = useState(findings[0]?.id ?? "")
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [showDialog, setShowDialog] = useState(false)
  const [formSection, setFormSection] = useState(workspaceSections[0].label)
  const [formSubsection, setFormSubsection] = useState("Impersonated Domain")
  const [formSeverity, setFormSeverity] = useState("Medium")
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

  const activeFindings = useMemo(() => {
    return findings.filter((finding) => {
      if (finding.section !== currentSection.label) return false
      const key = finding.subsection || currentSection.label
      return key === resolvedActiveSubsection
    })
  }, [currentSection.label, resolvedActiveSubsection])

  const dateRange = useMemo(() => {
    if (dateRangePreset === "Custom") {
      return {
        from: customDateRange.from || "1970-01-01",
        to: customDateRange.to || new Date().toISOString().slice(0, 10),
      }
    }
    const dates = activeFindings.map((finding) => new Date(finding.created))
    const latest = dates.length ? new Date(Math.max(...dates.map((date) => date.getTime()))) : new Date()
    const days = dateRangePreset === "Last 7 days" ? 7 : dateRangePreset === "Last 90 days" ? 90 : 30
    const start = new Date(latest)
    start.setDate(latest.getDate() - days)
    const format = (date: Date) => date.toISOString().slice(0, 10)
    return { from: format(start), to: format(latest) }
  }, [activeFindings, customDateRange.from, customDateRange.to, dateRangePreset])

  const baseFilteredFindings = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    return activeFindings.filter((finding) => {
      const matchesSearch =
        !normalized ||
        finding.id.toLowerCase().includes(normalized) ||
        finding.title.toLowerCase().includes(normalized) ||
        finding.url.toLowerCase().includes(normalized) ||
        finding.metadata.type?.toLowerCase().includes(normalized) ||
        finding.metadata.tags?.some((tag) => tag.toLowerCase().includes(normalized)) ||
        finding.evidence.text.toLowerCase().includes(normalized)
      const createdDate = new Date(finding.created)
      const matchesDate =
        createdDate >= new Date(dateRange.from) && createdDate <= new Date(dateRange.to)
      return matchesSearch && matchesDate
    })
  }, [activeFindings, dateRange.from, dateRange.to, searchQuery])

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
    if (!filteredActiveFindings.find((finding) => finding.id === selectedFindingId)) {
      setSelectedFindingId(filteredActiveFindings[0].id)
    }
  }, [filteredActiveFindings, selectedFindingId])

  const openManualCreate = (section: string, subsection: string) => {
    setFormSection(section)
    setFormSubsection(subsection)
    setShowDialog(true)
  }

  const getSubsectionsForForm = (sectionLabel: string) => {
    const section = workspaceSections.find((item) => item.label === sectionLabel)
    if (!section || section.subsections.length === 0) {
      return [sectionLabel]
    }
    return section.subsections
  }

  const handleFindingStatusChange = (findingId: string, nextStatus: string) => {
    const currentStatus = statusOverrides[findingId] ?? findings.find((finding) => finding.id === findingId)?.status
    setStatusOverrides((prev) => ({
      ...prev,
      [findingId]: nextStatus,
    }))

    if (nextStatus === "Approved" && currentStatus !== "Approved") {
      const finding = findings.find((item) => item.id === findingId)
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
                    variant="ghost"
                    onClick={() => openManualCreate(currentSection.label, resolvedActiveSubsection)}
                  >
                    Add finding
                  </Button>
                </div>

                {(() => {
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
                              <TableHead className="text-right">Actions</TableHead>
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
                                      <p className="text-sm font-semibold text-foreground">{finding.title}</p>
                                      <p className="text-muted-foreground">{finding.url}</p>
                                      <p className="text-muted-foreground">ID: {finding.id}</p>
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant={severityMap[finding.severity]}>{finding.severity}</Badge>
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant={statusVariant(statusOverrides[finding.id] ?? finding.status)}>
                                      {statusOverrides[finding.id] ?? finding.status}
                                    </Badge>
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant="outline">{finding.source}</Badge>
                                  </TableCell>
                                  <TableCell>{finding.created}</TableCell>
                                  <TableCell>{finding.modified}</TableCell>
                                  <TableCell className="text-right">
                                    <div className="flex flex-wrap justify-end gap-2">
                                      <Button size="sm" variant="ghost" disabled={!isSelected}>
                                        Escalate
                                      </Button>
                                      <Select
                                        value={statusOverrides[finding.id] ?? finding.status}
                                        onValueChange={(value) => handleFindingStatusChange(finding.id, value)}
                                      >
                                        <SelectTrigger className="h-8 w-[160px] text-xs">
                                          <SelectValue placeholder="Update status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {statusOptions.map((status) => (
                                            <SelectItem key={status} value={status}>
                                              {status}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                      <Button size="sm" variant="outline" className="bg-transparent">
                                        <FileDown className="mr-2 h-4 w-4" />
                                        Export
                                      </Button>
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
                  <CardContent className="text-xs text-muted-foreground">{selectedFinding.notes}</CardContent>
                </Card>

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
            <DialogTitle>Create Manual Finding</DialogTitle>
            <DialogDescription>Add a new finding to the workspace section of your choice.</DialogDescription>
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
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">URL / Asset</p>
              <Input placeholder="https://example.com" />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Finding type</p>
              <Input placeholder="e.g. Domain Squatting" />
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
              <Input placeholder="login, brand, phishing" />
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Description</p>
            <Textarea placeholder="Describe the finding in short form..." rows={3} />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Evidence upload</p>
            <Input type="file" multiple />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes</p>
            <Textarea placeholder="Optional analyst notes or context..." rows={2} />
          </div>
          <DialogFooter>
            <Button onClick={() => setShowDialog(false)}>Create finding</Button>
            <Button variant="outline" className="bg-transparent" onClick={() => setShowDialog(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
