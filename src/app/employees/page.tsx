import { getAuthSession, isPartnerSession } from '@/utils/auth';
import EmployeesClient from './EmployeesClient';

export const runtime = 'edge';

export default async function EmployeesPage() {
    const session = await getAuthSession();
    const isPartner = isPartnerSession(session);

    return <EmployeesClient isPartner={isPartner} />;
}
