import { notFound, redirect } from 'next/navigation';
import { getAuthSession, isPartnerSession } from '@/utils/auth';
import { getPartnerById } from '@/app/actions/partners';
import PartnerAnalyticsClient from './PartnerAnalyticsClient';

export const runtime = 'edge';

export default async function PartnerAnalyticsPage({ params }: { params: { id: string } }) {
    const session = await getAuthSession();
    if (!session || isPartnerSession(session)) {
        redirect('/');
    }

    const partner = await getPartnerById(params.id);
    if (!partner) {
        return notFound();
    }

    return <PartnerAnalyticsClient partner={partner} />;
}
