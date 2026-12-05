import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getClubAgent } from '@/lib/club/agent-auth';
import { AgentLoginForm } from '@/components/club/AgentLoginForm';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agent sign-in', robots: { index: false, follow: false } };

export default async function ClubAgentLoginPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const agent = await getClubAgent().catch(() => null);
  if (agent) redirect('/club/agent');
  return <AgentLoginForm lang={lang} />;
}
