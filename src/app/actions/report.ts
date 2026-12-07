'use server';

import { getDb } from '@/db';
import { partners, employees, attendance, salaryAdvances, billing } from '@/db/schema';
import { desc, like } from 'drizzle-orm';
import { getAuthSession, isPartnerSession } from '@/utils/auth';

export interface BranchSalaryRow {
    employee: {
        id: string;
        name: string;
        age: number;
        phone: string;
        position: string;
        dailySalary: number;
        status: string;
        createdAt: string;
    };
    stats: {
        daysPresent: number;
        halfDays: number;
        weekOffs: number;
        absents: number;
        basePay: number;
        totalOvertimePay: number;
        totalLateDeductions: number;
        totalAdvances: number;
        grossPay: number;
        totalDeductions: number;
        netPay: number;
    };
}

export interface BranchAttendanceRow {
    id: string;
    employeeId: string;
    employeeName: string;
    employeePosition: string;
    date: string;
    status: string;
    isLate: boolean;
    lateDeduction: number;
    overtimePay: number;
    advanceAmount: number;
    notes: string;
    timestamp: string | null;
}

export interface BranchReport {
    id: string | null;
    name: string;
    username: string | null;
    createdAt: string | null;
    summary: {
        totalStaff: number;
        activeStaff: number;
        totalBasePay: number;
        totalOvertimePay: number;
        totalLateDeductions: number;
        totalAdvances: number;
        totalNetPayroll: number;
        billCount: number;
        totalRevenue: number;
        revenueByMode: Record<string, number>;
    };
    salaryRows: BranchSalaryRow[];
    attendanceLogs: BranchAttendanceRow[];
    bills: any[];
}

export interface FullSystemReport {
    generatedAt: string;
    generatedBy: string;
    scope: 'all' | 'month';
    monthPrefix: string;
    grandTotals: {
        showroomCount: number;
        totalStaff: number;
        activeStaff: number;
        billCount: number;
        totalRevenue: number;
        totalNetPayroll: number;
        totalOvertimePay: number;
        totalLateDeductions: number;
        totalAdvances: number;
    };
    mainBranch: BranchReport;
    showrooms: BranchReport[];
}

function buildBranchReport(
    meta: { id: string | null; name: string; username: string | null; createdAt: string | null },
    branchEmployees: any[],
    branchAttendance: any[],
    branchAdvances: any[],
    branchBills: any[]
): BranchReport {
    const empMap = new Map(branchEmployees.map((e) => [e.id, e]));

    const salaryRows: BranchSalaryRow[] = branchEmployees.map((emp) => {
        const empAtt = branchAttendance.filter((a) => a.employeeId === emp.id);
        const empAdv = branchAdvances.filter((a) => a.employeeId === emp.id);

        const daysPresent = empAtt.filter((a) => a.status === 'PRESENT').length;
        const halfDays = empAtt.filter((a) => a.status === 'HALF_DAY').length;
        const weekOffs = empAtt.filter((a) => a.status === 'WEEK_OFF').length;
        const absents = empAtt.filter((a) => a.status === 'ABSENT').length;

        const totalOvertimePay = empAtt.reduce((sum, a) => sum + (a.overtimePay || 0), 0);
        const totalLateDeductions = empAtt.reduce((sum, a) => sum + (a.lateDeduction || 0), 0);
        const totalAdvances = empAdv.reduce((sum, a) => sum + (a.amount || 0), 0);

        const basePay = daysPresent * emp.dailySalary + halfDays * (emp.dailySalary / 2);
        const grossPay = basePay + totalOvertimePay;
        const totalDeductions = totalAdvances + totalLateDeductions;
        const netPay = grossPay - totalDeductions;

        return {
            employee: emp,
            stats: {
                daysPresent,
                halfDays,
                weekOffs,
                absents,
                basePay,
                totalOvertimePay,
                totalLateDeductions,
                totalAdvances,
                grossPay,
                totalDeductions,
                netPay,
            },
        };
    });

    // Merge attendance and advances per (employeeId, date)
    const logMap = new Map<string, BranchAttendanceRow>();
    for (const att of branchAttendance) {
        const emp = empMap.get(att.employeeId);
        if (!emp) continue;
        const key = `${att.employeeId}__${att.date}`;
        logMap.set(key, {
            id: att.id,
            employeeId: emp.id,
            employeeName: emp.name,
            employeePosition: emp.position,
            date: att.date,
            status: att.status,
            isLate: Boolean(att.isLate),
            lateDeduction: att.lateDeduction || 0,
            overtimePay: att.overtimePay || 0,
            advanceAmount: 0,
            notes: att.notes || '',
            timestamp: att.timestamp || null,
        });
    }

    for (const adv of branchAdvances) {
        const emp = empMap.get(adv.employeeId);
        if (!emp) continue;
        const key = `${adv.employeeId}__${adv.datePaid}`;
        const existing = logMap.get(key);
        if (existing) {
            existing.advanceAmount += adv.amount || 0;
            if (adv.notes && !existing.notes) {
                existing.notes = adv.notes;
            }
        } else {
            logMap.set(key, {
                id: adv.id,
                employeeId: emp.id,
                employeeName: emp.name,
                employeePosition: emp.position,
                date: adv.datePaid,
                status: 'ADVANCE_ONLY',
                isLate: false,
                lateDeduction: 0,
                overtimePay: 0,
                advanceAmount: adv.amount || 0,
                notes: adv.notes || 'Cash Advance',
                timestamp: null,
            });
        }
    }

    const attendanceLogs = Array.from(logMap.values()).sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return a.employeeName.localeCompare(b.employeeName);
    });

    const revenueByMode = branchBills.reduce((acc, bill) => {
        const mode = (bill.paymentMode || 'OTHER').toUpperCase();
        acc[mode] = (acc[mode] || 0) + (bill.amount || 0);
        return acc;
    }, {} as Record<string, number>);

    const totalBasePay = salaryRows.reduce((s, r) => s + r.stats.basePay, 0);
    const totalOvertimePay = salaryRows.reduce((s, r) => s + r.stats.totalOvertimePay, 0);
    const totalLateDeductions = salaryRows.reduce((s, r) => s + r.stats.totalLateDeductions, 0);
    const totalAdvances = salaryRows.reduce((s, r) => s + r.stats.totalAdvances, 0);
    const totalNetPayroll = salaryRows.reduce((s, r) => s + r.stats.netPay, 0);
    const totalRevenue = branchBills.reduce((s, b) => s + (b.amount || 0), 0);

    return {
        id: meta.id,
        name: meta.name,
        username: meta.username,
        createdAt: meta.createdAt,
        summary: {
            totalStaff: branchEmployees.length,
            activeStaff: branchEmployees.filter((e) => e.status === 'ACTIVE').length,
            totalBasePay,
            totalOvertimePay,
            totalLateDeductions,
            totalAdvances,
            totalNetPayroll,
            billCount: branchBills.length,
            totalRevenue,
            revenueByMode,
        },
        salaryRows,
        attendanceLogs,
        bills: branchBills,
    };
}

export async function getFullSystemReport(
    scope: 'all' | 'month' = 'all',
    monthPrefix?: string
): Promise<FullSystemReport | null> {
    const session = await getAuthSession();
    if (!session || isPartnerSession(session)) {
        return null;
    }

    const effectiveMonth = monthPrefix || new Date().toISOString().slice(0, 7);
    const db = getDb();

    const [allPartners, allEmployees, filteredAttendance, filteredAdvances, filteredBills] = await Promise.all([
        db
            .select({
                id: partners.id,
                name: partners.name,
                username: partners.username,
                createdAt: partners.createdAt,
            })
            .from(partners)
            .all(),
        db.select().from(employees).all(),
        scope === 'month'
            ? db.select().from(attendance).where(like(attendance.date, `${effectiveMonth}-%`)).all()
            : db.select().from(attendance).all(),
        scope === 'month'
            ? db.select().from(salaryAdvances).where(like(salaryAdvances.datePaid, `${effectiveMonth}-%`)).all()
            : db.select().from(salaryAdvances).all(),
        scope === 'month'
            ? db
                .select()
                .from(billing)
                .where(like(billing.date, `${effectiveMonth}-%`))
                .orderBy(desc(billing.date), desc(billing.serialNumber))
                .all()
            : db.select().from(billing).orderBy(desc(billing.date), desc(billing.serialNumber)).all(),
    ]);

    const mainEmployees = allEmployees.filter((e) => !e.partnerId);
    const mainEmpIds = new Set(mainEmployees.map((e) => e.id));
    const mainBranch = buildBranchReport(
        { id: null, name: 'Main Branch (KL-01 Car Spa)', username: null, createdAt: null },
        mainEmployees,
        filteredAttendance.filter((a) => mainEmpIds.has(a.employeeId)),
        filteredAdvances.filter((a) => mainEmpIds.has(a.employeeId)),
        filteredBills.filter((b) => !b.partnerId)
    );

    const showrooms: BranchReport[] = allPartners.map((partner) => {
        const pEmployees = allEmployees.filter((e) => e.partnerId === partner.id);
        const pEmpIds = new Set(pEmployees.map((e) => e.id));
        return buildBranchReport(
            { id: partner.id, name: partner.name, username: partner.username, createdAt: partner.createdAt },
            pEmployees,
            filteredAttendance.filter((a) => pEmpIds.has(a.employeeId)),
            filteredAdvances.filter((a) => pEmpIds.has(a.employeeId)),
            filteredBills.filter((b) => b.partnerId === partner.id)
        );
    });

    const allBranches = [mainBranch, ...showrooms];
    const grandTotals = {
        showroomCount: showrooms.length,
        totalStaff: allBranches.reduce((s, b) => s + b.summary.totalStaff, 0),
        activeStaff: allBranches.reduce((s, b) => s + b.summary.activeStaff, 0),
        billCount: allBranches.reduce((s, b) => s + b.summary.billCount, 0),
        totalRevenue: allBranches.reduce((s, b) => s + b.summary.totalRevenue, 0),
        totalNetPayroll: allBranches.reduce((s, b) => s + b.summary.totalNetPayroll, 0),
        totalOvertimePay: allBranches.reduce((s, b) => s + b.summary.totalOvertimePay, 0),
        totalLateDeductions: allBranches.reduce((s, b) => s + b.summary.totalLateDeductions, 0),
        totalAdvances: allBranches.reduce((s, b) => s + b.summary.totalAdvances, 0),
    };

    return {
        generatedAt: new Date().toISOString(),
        generatedBy: String(session.username || session.email || 'Admin'),
        scope,
        monthPrefix: effectiveMonth,
        grandTotals,
        mainBranch,
        showrooms,
    };
}
