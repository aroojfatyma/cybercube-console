"use client"

import { Search, Bell, Shield } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ThemeToggle } from "@/components/theme-toggle"
import Link from "next/link"

export function DashboardHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex items-center justify-between px-6 py-4 xl:max-w-[1600px] 2xl:max-w-[1900px]">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-indigo-600 shadow-lg shadow-primary/25 transition-transform hover:scale-105">
              <Shield className="h-6 w-6 text-white" />
              <div className="absolute inset-0 rounded-xl bg-white/20 ring-1 ring-inset ring-white/20" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">EASM</h1>
              <p className="text-xs font-medium text-primary tracking-wider">SECURITY</p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-2 text-sm rounded-full bg-secondary/50 px-3 py-1 border border-border/50">
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-foreground/80 font-medium">Good Evening, Amar!</span>
            <span className="text-muted-foreground">ended 9 hours ago</span>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <nav className="hidden md:flex gap-1 rounded-full p-1 bg-secondary/50 border border-border/40">
            <Link
              href="/cubesight/dashboard"
              className="px-4 py-1.5 text-sm font-medium rounded-full transition-all duration-300 bg-background text-primary shadow-sm ring-1 ring-border/50"
            >
              Dashboard
            </Link>
            <Link
              href="/cubesight/assets"
              className="px-4 py-1.5 text-sm font-medium rounded-full transition-all duration-300 text-muted-foreground hover:text-foreground hover:bg-background/50"
            >
              Assets
            </Link>
            <Link
              href="/cubesight/findings"
              className="px-4 py-1.5 text-sm font-medium rounded-full transition-all duration-300 text-muted-foreground hover:text-foreground hover:bg-background/50"
            >
              Threats
            </Link>
          </nav>

          <div className="flex items-center gap-4">
            <div className="relative hidden md:block group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
              <input
                type="text"
                placeholder="Search..."
                className="h-10 w-64 rounded-full bg-secondary/50 border border-transparent pl-10 pr-4 text-sm outline-none transition-all focus:bg-background focus:border-primary/20 focus:ring-2 focus:ring-primary/10"
              />
            </div>

            <button className="relative p-2 text-muted-foreground hover:text-primary transition-colors hover:bg-secondary rounded-full">
              <Bell className="h-5 w-5" />
              <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-background animate-pulse" />
            </button>

            <ThemeToggle />

            <Avatar className="h-10 w-10 ring-2 ring-border transition-transform hover:scale-105 cursor-pointer">
              <AvatarImage src="/placeholder.svg?height=40&width=40" />
              <AvatarFallback className="bg-gradient-to-br from-primary to-indigo-600 text-white font-bold">
                AM
              </AvatarFallback>
            </Avatar>
          </div>
        </div>
      </div>
    </header>
  )
}
