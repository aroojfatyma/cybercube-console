import { redirect } from 'next/navigation'

/**
 * Redirect /cubesight/findings/create to /cubesight/findings/new (canonical create form).
 */
export default function CreateIssueRedirect() {
  redirect('/cubesight/findings/new')
}
