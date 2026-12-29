import { redirect } from 'next/navigation';

/** Projects are listed on the dashboard. This keeps old links and bookmarks working. */
export default function ProjectsPage() {
  redirect('/dashboard');
}
