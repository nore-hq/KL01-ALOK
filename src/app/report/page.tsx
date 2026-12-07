import { redirect } from 'next/navigation';
import { getAuthSession, isPartnerSession } from '@/utils/auth';
import { getFullSystemReport } from '@/app/actions/report';
import ReportClient from './ReportClient';

export const runtime = 'edge';

export default async function ReportPage({
    searchParams,
}: {
    searchParams?: { scope?: string; month?: string };
}) {
    const session = await getAuthSession();
    if (!session || isPartnerSession(session)) {
        redirect('/');
    }

    const scope: 'all' | 'month' = searchParams?.scope === 'month' ? 'month' : 'all';
    const month = searchParams?.month || new Date().toISOString().slice(0, 7);

    const initialReport = await getFullSystemReport(scope, month);
    if (!initialReport) {
        redirect('/');
    }

    return <ReportClient initialReport={initialReport} />;
}
