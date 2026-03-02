import { redirect } from 'next/navigation'

/**
 * Redirect /issues/create to /issues/new (canonical create form).
 */
export default function CreateIssueRedirect() {
  redirect('/issues/new')
}
