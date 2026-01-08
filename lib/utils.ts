import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Get authentication token from localStorage
 * Checks multiple storage keys for compatibility
 */
export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null
  
  // Check primary storage keys
  let token = localStorage.getItem('cybercube_token') || localStorage.getItem('cyber_cube_auth_token')
  
  // If no token, check backup sources
  if (!token) {
    try {
      const backupStr = localStorage.getItem('cybercube_token_backup')
      if (backupStr) {
        const backup = JSON.parse(backupStr)
        token = backup.token || null
      }
    } catch {
      // Ignore parse errors
    }
  }
  
  return token
}

/**
 * Fetch wrapper that automatically adds Authorization header
 * Use this for internal Next.js API routes that require authentication
 */
export async function fetchWithAuth(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = getAuthToken()
  
  // Convert headers to a Record<string, string> for easier manipulation
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  
  // Merge existing headers if provided
  if (options.headers) {
    if (options.headers instanceof Headers) {
      options.headers.forEach((value, key) => {
        headers[key] = value
      })
    } else if (Array.isArray(options.headers)) {
      options.headers.forEach(([key, value]) => {
        headers[key] = value
      })
    } else {
      Object.assign(headers, options.headers)
    }
  }
  
  // Add authorization header if token exists
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  
  return fetch(url, {
    ...options,
    headers,
  })
}
