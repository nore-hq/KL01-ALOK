'use server';

import { attendance, salaryAdvances, employees } from '@/db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { getAuthSession, isPartnerSession } from '@/utils/auth';
import { drizzle } from 'drizzle-orm/d1';
import { getRequestContext } from '@cloudflare/next-on-pages';

function getEdgeDb() {
    const ctx = getRequestContext();
    const env = ctx?.env as any;
    const dbBinding = env?.DB || (process.env as any).DB || (globalThis as any).__env__?.DB;
    if (!dbBinding) throw new Error("CRITICAL: Cloudflare DB binding not found.");
    return drizzle(dbBinding);
}

async function assertEmployeeAccess(db: ReturnType<typeof drizzle>, employeeId: string, session: any) {
    if (!session) return { ok: false, error: 'Unauthorized.' };
    const rows = await db.select().from(employees).where(eq(employees.id, employeeId)).limit(1);
    const emp = rows[0];
    if (!emp) return { ok: false, error: 'Employee not found.' };
    if (isPartnerSession(session) && emp.partnerId !== session.partnerId) {
        return { ok: false, error: 'Unauthorized.' };
    }
    return { ok: true, employee: emp };
}

    export async function getDailyAttendance(dateString: string, targetPartnerId?: string | null) {
        try {
            const db = getEdgeDb();
            const session = await getAuthSession();
            if (!session) return [];

            const isPartner = isPartnerSession(session);
            const partnerId = isPartner ? (session.partnerId as string) : (targetPartnerId || null);
            
            let staffQuery = db.select().from(employees);
            if (partnerId) {
                staffQuery = staffQuery.where(and(eq(employees.status, 'ACTIVE'), eq(employees.partnerId, partnerId))) as any;
            } else {
                staffQuery = staffQuery.where(and(eq(employees.status, 'ACTIVE'), isNull(employees.partnerId))) as any;
            }
            
            const activeStaff = await staffQuery;
            const attendanceRecords = await db.select().from(attendance).where(eq(attendance.date, dateString));
        const advanceRecords = await db.select().from(salaryAdvances).where(eq(salaryAdvances.datePaid, dateString));

        return activeStaff.map((emp) => {
            const record = attendanceRecords.find((a) => a.employeeId === emp.id);
            const advances = advanceRecords.filter((adv) => adv.employeeId === emp.id);
            const totalAdvanceToday = advances.reduce((sum, item) => sum + item.amount, 0);

            const safeEmployee = isPartner
                ? (({ dailySalary: _dailySalary, ...rest }) => rest)(emp)
                : emp;

            return {
                employee: safeEmployee,
                attendance: record || null,
                advancePaidToday: totalAdvanceToday,
            };
        });
    } catch (err) {
        console.error('Failed to fetch attendance:', err);
        return [];
    }
}

export async function saveAttendanceRecord(data: { employeeId: string; date: string; status: 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'WEEK_OFF'; isLate: boolean; lateDeduction: number; overtimePay: number; notes?: string; }) {
    try {
        const db = getEdgeDb();
        const session = await getAuthSession();
        const access = await assertEmployeeAccess(db, data.employeeId, session);
        if (!access.ok) return { success: false, error: access.error };

        const existing = await db.select().from(attendance).where(and(eq(attendance.employeeId, data.employeeId), eq(attendance.date, data.date)));

        const ts = new Date().toISOString();

        if (existing.length > 0) {
            await db.update(attendance).set({ status: data.status, isLate: data.isLate, lateDeduction: data.lateDeduction, overtimePay: data.overtimePay, notes: data.notes || '', timestamp: ts }).where(eq(attendance.id, existing[0].id)).run();
        } else {
            await db.insert(attendance).values({ id: crypto.randomUUID(), employeeId: data.employeeId, date: data.date, status: data.status, isLate: data.isLate, lateDeduction: data.lateDeduction, overtimePay: data.overtimePay, notes: data.notes || '', timestamp: ts }).run();
        }
        revalidatePath('/attendance');
        return { success: true };
    } catch (err: any) {
        console.error('saveAttendanceRecord Error:', err);
        return { success: false, error: err.message || 'Database update failed.' };
    }
}

export async function recordSalaryAdvance(data: { employeeId: string; amount: number; datePaid: string; notes?: string; }) {
    try {
        const db = getEdgeDb();
        const session = await getAuthSession();
        const access = await assertEmployeeAccess(db, data.employeeId, session);
        if (!access.ok) return { success: false, error: access.error };

        await db.insert(salaryAdvances).values({ id: crypto.randomUUID(), employeeId: data.employeeId, amount: data.amount, datePaid: data.datePaid, notes: data.notes || 'Cash Advance' }).run();
        revalidatePath('/attendance');
        revalidatePath('/attendance-list');
        revalidatePath('/salary');
        revalidatePath('/');
        return { success: true };
    } catch (err) {
        return { success: false, error: 'Failed to record advance cash.' };
    }
}

export async function updateSalaryAdvance(data: { employeeId: string; datePaid: string; newAmount: number; notes?: string; }) {
    try {
        const db = getEdgeDb();
        const session = await getAuthSession();
        const access = await assertEmployeeAccess(db, data.employeeId, session);
        if (!access.ok) return { success: false, error: access.error };

        const existing = await db.select().from(salaryAdvances).where(
            and(
                eq(salaryAdvances.employeeId, data.employeeId),
                eq(salaryAdvances.datePaid, data.datePaid)
            )
        );

        if (data.newAmount <= 0) {
            if (existing.length > 0) {
                await db.delete(salaryAdvances).where(
                    and(
                        eq(salaryAdvances.employeeId, data.employeeId),
                        eq(salaryAdvances.datePaid, data.datePaid)
                    )
                ).run();
            }
        } else if (existing.length > 0) {
            // Update the primary record
            await db.update(salaryAdvances)
                .set({ amount: data.newAmount, notes: data.notes || 'Cash Advance' })
                .where(eq(salaryAdvances.id, existing[0].id))
                .run();

            // If duplicate records existed for that employee on the same date, clean them up
            if (existing.length > 1) {
                for (let i = 1; i < existing.length; i++) {
                    await db.delete(salaryAdvances).where(eq(salaryAdvances.id, existing[i].id)).run();
                }
            }
        } else {
            // If no record existed yet, insert one
            await db.insert(salaryAdvances).values({
                id: crypto.randomUUID(),
                employeeId: data.employeeId,
                amount: data.newAmount,
                datePaid: data.datePaid,
                notes: data.notes || 'Cash Advance'
            }).run();
        }

        revalidatePath('/attendance');
        revalidatePath('/attendance-list');
        revalidatePath('/salary');
        revalidatePath('/');
        return { success: true };
    } catch (err: any) {
        console.error('updateSalaryAdvance Error:', err);
        return { success: false, error: err.message || 'Failed to update advance.' };
    }
}

export async function deleteSalaryAdvance(data: { employeeId: string; datePaid: string }) {
    try {
        const db = getEdgeDb();
        const session = await getAuthSession();
        const access = await assertEmployeeAccess(db, data.employeeId, session);
        if (!access.ok) return { success: false, error: access.error };

        await db.delete(salaryAdvances).where(
            and(
                eq(salaryAdvances.employeeId, data.employeeId),
                eq(salaryAdvances.datePaid, data.datePaid)
            )
        ).run();

        revalidatePath('/attendance');
        revalidatePath('/attendance-list');
        revalidatePath('/salary');
        revalidatePath('/');
        return { success: true };
    } catch (err: any) {
        console.error('deleteSalaryAdvance Error:', err);
        return { success: false, error: err.message || 'Failed to delete advance.' };
    }
}
