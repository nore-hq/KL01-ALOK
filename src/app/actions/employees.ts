'use server';

import { employees, attendance, salaryAdvances } from '@/db/schema';
import { eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { drizzle } from 'drizzle-orm/d1';
import { getRequestContext } from '@cloudflare/next-on-pages';
import { getAuthSession, isPartnerSession } from '@/utils/auth';

// 1. Initialize DB directly inside the action file to bypass Next.js import bugs
function getEdgeDb() {
    const ctx = getRequestContext();
    const env = ctx?.env as any;

    // Fallback for local Node.js environment if Edge context misses
    const dbBinding = env?.DB || (process.env as any).DB || (globalThis as any).__env__?.DB;

    if (!dbBinding) {
        throw new Error("CRITICAL: Cloudflare DB binding not found.");
    }

    return drizzle(dbBinding);
}

export async function getEmployees(targetPartnerId?: string | null) {
    try {
        const db = getEdgeDb();
        const session = await getAuthSession();
        if (!session) return [];

        const isPartner = isPartnerSession(session);
        const partnerId = isPartner ? (session.partnerId as string) : (targetPartnerId || null);

        const rows = partnerId
            ? await db.select().from(employees).where(eq(employees.partnerId, partnerId))
            : await db.select().from(employees).where(isNull(employees.partnerId));

        if (isPartner) {
            return rows.map(({ dailySalary: _dailySalary, ...rest }) => rest);
        }
        return rows;
    } catch (err) {
        console.error('Failed to fetch employees:', err);
        return [];
    }
}

export async function createEmployee(formData: FormData, targetPartnerId?: string | null) {
    try {
        const db = getEdgeDb();
        const session = await getAuthSession();
        if (!session) {
            return { success: false, error: 'Unauthorized.' };
        }

        const isPartner = isPartnerSession(session);
        const name = formData.get('name') as string;
        const age = parseInt(formData.get('age') as string, 10);
        const phone = formData.get('phone') as string;
        const position = (formData.get('position') as string || '').trim().toUpperCase();
        const parsedDailySalary = parseFloat(formData.get('dailySalary') as string);

        if (!name || !phone || !position || isNaN(age) || (!isPartner && isNaN(parsedDailySalary))) {
            return { success: false, error: 'Please fill in all required fields.' };
        }

        const partnerId = isPartner ? (session.partnerId as string) : (targetPartnerId || null);
        const dailySalary = isPartner ? 0 : parsedDailySalary;

        await db.insert(employees).values({
            id: `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
            name,
            age,
            phone,
            position,
            dailySalary,
            status: 'ACTIVE',
            createdAt: new Date().toISOString(),
            partnerId,
        }).run();

        revalidatePath('/employees');
        if (partnerId) {
            revalidatePath(`/partners/${partnerId}`);
        }
        return { success: true };
    } catch (err: any) {
        console.error('Failed to create employee:', err);
        return { success: false, error: err.message || 'Database error occurred.' };
    }
}

export async function updateEmployee(id: string, formData: FormData) {
    try {
        const db = getEdgeDb();
        const session = await getAuthSession();
        if (!session) {
            return { success: false, error: 'Unauthorized.' };
        }

        const isPartner = isPartnerSession(session);
        const existingRows = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
        const existing = existingRows[0];
        if (!existing) {
            return { success: false, error: 'Employee not found.' };
        }
        if (isPartner && existing.partnerId !== session.partnerId) {
            return { success: false, error: 'Unauthorized.' };
        }

        const name = formData.get('name') as string;
        const age = parseInt(formData.get('age') as string, 10);
        const phone = formData.get('phone') as string;
        const position = (formData.get('position') as string || '').trim().toUpperCase();
        const parsedDailySalary = parseFloat(formData.get('dailySalary') as string);

        if (!name || !phone || !position || isNaN(age) || (!isPartner && isNaN(parsedDailySalary))) {
            return { success: false, error: 'Please fill in all required fields.' };
        }

        const updatePayload: any = {
            name,
            age,
            phone,
            position,
        };
        if (!isPartner) {
            updatePayload.dailySalary = parsedDailySalary;
        }

        await db.update(employees).set(updatePayload).where(eq(employees.id, id)).run();

        revalidatePath('/employees');
        if (existing.partnerId) {
            revalidatePath(`/partners/${existing.partnerId}`);
        }
        return { success: true };
    } catch (err: any) {
        console.error('Failed to update employee:', err);
        return { success: false, error: err.message || 'Database error occurred.' };
    }
}

export async function updateEmployeeDailySalary(id: string, dailySalary: number) {
    try {
        const session = await getAuthSession();
        if (!session || isPartnerSession(session)) {
            return { success: false, error: 'Unauthorized: Admin access required.' };
        }
        if (isNaN(dailySalary) || dailySalary < 0) {
            return { success: false, error: 'Invalid daily salary amount.' };
        }

        const db = getEdgeDb();
        const existingRows = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
        const existing = existingRows[0];
        if (!existing) {
            return { success: false, error: 'Employee not found.' };
        }

        await db.update(employees).set({ dailySalary }).where(eq(employees.id, id)).run();

        revalidatePath('/employees');
        revalidatePath('/salary');
        if (existing.partnerId) {
            revalidatePath(`/partners/${existing.partnerId}`);
        }
        return { success: true };
    } catch (err: any) {
        console.error('Failed to update employee salary:', err);
        return { success: false, error: err.message || 'Database error occurred.' };
    }
}

export async function deleteEmployee(id: string) {
    try {
        const db = getEdgeDb();
        const session = await getAuthSession();
        if (!session) {
            return { success: false, error: 'Unauthorized.' };
        }

        const isPartner = isPartnerSession(session);
        const existingRows = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
        const existing = existingRows[0];
        if (!existing) {
            return { success: false, error: 'Employee not found.' };
        }
        if (isPartner && existing.partnerId !== session.partnerId) {
            return { success: false, error: 'Unauthorized.' };
        }

        // First delete related records to avoid foreign key constraints
        await db.delete(attendance).where(eq(attendance.employeeId, id)).run();
        await db.delete(salaryAdvances).where(eq(salaryAdvances.employeeId, id)).run();
        // Finally, delete the employee
        await db.delete(employees).where(eq(employees.id, id)).run();
        
        revalidatePath('/employees');
        if (existing.partnerId) {
            revalidatePath(`/partners/${existing.partnerId}`);
        }
        return { success: true };
    } catch (err: any) {
        console.error('Failed to delete employee:', err);
        return { success: false, error: err.message || 'Failed to completely delete employee.' };
    }
}
