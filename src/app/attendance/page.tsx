import { getAuthSession, isPartnerSession } from '@/utils/auth';
import AttendanceClient from './AttendanceClient';

export const runtime = 'edge';

export default async function AttendancePage() {
    const session = await getAuthSession();
    const isPartner = isPartnerSession(session);

    return <AttendanceClient isPartner={isPartner} />;
}
