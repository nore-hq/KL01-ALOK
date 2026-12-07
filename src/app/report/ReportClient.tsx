'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    ArrowLeft,
    Printer,
    Building2,
    Users,
    Receipt,
    Banknote,
    Calendar,
    Clock,
    Loader2,
} from 'lucide-react';
import type { FullSystemReport, BranchReport } from '@/app/actions/report';

function formatDateTime(iso: string | null) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
}

function BranchReportSection({ branch, isShowroom }: { branch: BranchReport; isShowroom: boolean }) {
    const modeEntries = Object.entries(branch.summary.revenueByMode);

    return (
        <section className={`space-y-6 ${isShowroom ? 'pt-8 border-t-2 border-dashed border-gray-300 print:break-before-page print:pt-0 print:border-t-0' : ''}`}>
            {/* Branch Banner */}
            <div className="bg-[#143d30] text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:bg-[#143d30] print:text-white">
                <div className="flex items-center gap-3.5">
                    <div className="h-10 w-10 rounded-xl bg-[#E2F898] text-[#143d30] flex items-center justify-center font-bold shrink-0">
                        <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-[11px] uppercase tracking-wider font-bold text-[#E2F898]">
                            {isShowroom ? 'Contract Showroom' : 'Main Branch'}
                        </div>
                        <h2 className="text-xl font-bold tracking-tight">{branch.name}</h2>
                        {isShowroom && (
                            <p className="text-xs text-white/75 mt-0.5">
                                Account: @{branch.username} • Created: {formatDateTime(branch.createdAt)}
                            </p>
                        )}
                    </div>
                </div>
                <div className="text-left sm:text-right text-xs text-white/80 space-y-0.5">
                    <div>Staff: <strong className="text-white">{branch.summary.activeStaff} active</strong> / {branch.summary.totalStaff} total</div>
                    <div>Bills: <strong className="text-white">{branch.summary.billCount}</strong> • Revenue: <strong className="text-[#E2F898]">₹{branch.summary.totalRevenue.toFixed(2)}</strong></div>
                    <div>Net Payroll: <strong className="text-[#E2F898]">₹{branch.summary.totalNetPayroll.toFixed(2)}</strong></div>
                </div>
            </div>

            {/* Branch KPI Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-white border border-gray-200 rounded-xl p-3.5">
                    <div className="text-[10px] font-bold uppercase text-gray-500">Staff Count</div>
                    <div className="text-lg font-bold text-gray-900 mt-0.5">{branch.summary.activeStaff} <span className="text-xs font-normal text-gray-400">/ {branch.summary.totalStaff}</span></div>
                </div>
                <div className="bg-white border border-gray-200 rounded-xl p-3.5">
                    <div className="text-[10px] font-bold uppercase text-gray-500">Base Pay</div>
                    <div className="text-lg font-bold text-gray-900 mt-0.5">₹{branch.summary.totalBasePay.toFixed(2)}</div>
                </div>
                <div className="bg-white border border-gray-200 rounded-xl p-3.5">
                    <div className="text-[10px] font-bold uppercase text-emerald-700">Overtime</div>
                    <div className="text-lg font-bold text-emerald-700 mt-0.5">+ ₹{branch.summary.totalOvertimePay.toFixed(2)}</div>
                </div>
                <div className="bg-white border border-gray-200 rounded-xl p-3.5">
                    <div className="text-[10px] font-bold uppercase text-amber-700">Late Fines</div>
                    <div className="text-lg font-bold text-amber-700 mt-0.5">- ₹{branch.summary.totalLateDeductions.toFixed(2)}</div>
                </div>
                <div className="bg-white border border-gray-200 rounded-xl p-3.5">
                    <div className="text-[10px] font-bold uppercase text-rose-700">Advances</div>
                    <div className="text-lg font-bold text-rose-700 mt-0.5">- ₹{branch.summary.totalAdvances.toFixed(2)}</div>
                </div>
                <div className="bg-[#E2F898]/40 border border-[#b2d952] rounded-xl p-3.5">
                    <div className="text-[10px] font-bold uppercase text-[#143d30]">Net Payroll</div>
                    <div className="text-lg font-black text-[#143d30] mt-0.5">₹{branch.summary.totalNetPayroll.toFixed(2)}</div>
                </div>
            </div>

            {/* 1. Staff & Salary Calculation Table */}
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                        <Banknote className="w-4 h-4 text-[#143d30]" /> Staff Roster & Salary Calculations ({branch.salaryRows.length})
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-gray-900">
                        <thead className="bg-gray-50/70 text-[10px] uppercase tracking-wider text-gray-500 border-b border-gray-200">
                            <tr>
                                <th className="p-3">Employee</th>
                                <th className="p-3">Phone & Joined</th>
                                <th className="p-3">Daily Rate</th>
                                <th className="p-3">Attendance</th>
                                <th className="p-3">Base Pay</th>
                                <th className="p-3">OT (+)</th>
                                <th className="p-3">Fines & Adv (-)</th>
                                <th className="p-3 text-right">Net Payable</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {branch.salaryRows.length === 0 ? (
                                <tr><td colSpan={8} className="p-5 text-center text-gray-400">No employees recorded.</td></tr>
                            ) : (
                                branch.salaryRows.map(({ employee, stats }) => (
                                    <tr key={employee.id}>
                                        <td className="p-3">
                                            <div className="font-bold text-gray-900">{employee.name} <span className="font-normal text-gray-400">#{employee.id}</span></div>
                                            <div className="text-[11px] text-gray-500">{employee.position} • {employee.age} yrs • {employee.status}</div>
                                        </td>
                                        <td className="p-3 text-gray-600">
                                            <div>{employee.phone}</div>
                                            <div className="text-[10px] text-gray-400">{new Date(employee.createdAt).toLocaleDateString()}</div>
                                        </td>
                                        <td className="p-3 font-semibold">₹{employee.dailySalary}</td>
                                        <td className="p-3 text-gray-700">
                                            {stats.daysPresent}P / {stats.halfDays}HD / {stats.weekOffs}WO / {stats.absents}A
                                        </td>
                                        <td className="p-3 font-medium">₹{stats.basePay.toFixed(2)}</td>
                                        <td className="p-3 text-emerald-700 font-medium">₹{stats.totalOvertimePay.toFixed(2)}</td>
                                        <td className="p-3 text-rose-700 font-medium">
                                            ₹{stats.totalDeductions.toFixed(2)}
                                            <div className="text-[10px] text-gray-400">Adv ₹{stats.totalAdvances} | Fine ₹{stats.totalLateDeductions}</div>
                                        </td>
                                        <td className="p-3 text-right font-bold text-[#143d30]">₹{stats.netPay.toFixed(2)}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* 2. Bill Listing Table */}
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-[#143d30]" /> Bill Listing ({branch.bills.length}) — Total ₹{branch.summary.totalRevenue.toFixed(2)}
                    </h3>
                    {modeEntries.length > 0 && (
                        <div className="flex flex-wrap gap-2 text-[11px] text-gray-600">
                            {modeEntries.map(([mode, amt]) => (
                                <span key={mode} className="bg-white border border-gray-200 px-2 py-0.5 rounded font-semibold">
                                    {mode}: ₹{(amt as number).toFixed(2)}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-gray-900">
                        <thead className="bg-gray-50/70 text-[10px] uppercase tracking-wider text-gray-500 border-b border-gray-200">
                            <tr>
                                <th className="p-3">Bill #</th>
                                <th className="p-3">Bill Date & Created Time</th>
                                <th className="p-3">Customer</th>
                                <th className="p-3">Vehicle</th>
                                <th className="p-3">Service</th>
                                <th className="p-3">Mode</th>
                                <th className="p-3 text-right">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {branch.bills.length === 0 ? (
                                <tr><td colSpan={7} className="p-5 text-center text-gray-400">No bills recorded in this period.</td></tr>
                            ) : (
                                branch.bills.map((bill: any) => (
                                    <tr key={bill.id}>
                                        <td className="p-3 font-mono text-gray-500">#{bill.serialNumber}</td>
                                        <td className="p-3">
                                            <div className="font-semibold text-gray-800">{bill.date}</div>
                                            <div className="text-[10px] text-gray-400">Logged: {formatDateTime(bill.createdAt)}</div>
                                        </td>
                                        <td className="p-3 font-semibold">{bill.customerName}</td>
                                        <td className="p-3">
                                            <div className="font-medium uppercase">{bill.vehicleNumber}</div>
                                            <div className="text-[10px] text-gray-400">{bill.vehicleModel}</div>
                                        </td>
                                        <td className="p-3 text-gray-700">{bill.serviceType}</td>
                                        <td className="p-3 uppercase font-semibold text-gray-600">{bill.paymentMode}</td>
                                        <td className="p-3 text-right font-bold">₹{Number(bill.amount).toFixed(2)}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* 3. Attendance & Advances Log */}
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[#143d30]" /> Detailed Attendance & Cash Advances Log ({branch.attendanceLogs.length})
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-gray-900">
                        <thead className="bg-gray-50/70 text-[10px] uppercase tracking-wider text-gray-500 border-b border-gray-200">
                            <tr>
                                <th className="p-3">Date & Saved Time</th>
                                <th className="p-3">Employee</th>
                                <th className="p-3">Status</th>
                                <th className="p-3">Punctuality / Fine</th>
                                <th className="p-3">Overtime</th>
                                <th className="p-3">Cash Advance</th>
                                <th className="p-3">Notes</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {branch.attendanceLogs.length === 0 ? (
                                <tr><td colSpan={7} className="p-5 text-center text-gray-400">No attendance or advance logs in this period.</td></tr>
                            ) : (
                                branch.attendanceLogs.map((log, idx) => (
                                    <tr key={`${log.id}-${idx}`}>
                                        <td className="p-3">
                                            <div className="font-semibold text-gray-800">{log.date}</div>
                                            <div className="text-[10px] text-gray-400">{log.timestamp ? formatDateTime(log.timestamp) : '—'}</div>
                                        </td>
                                        <td className="p-3">
                                            <div className="font-semibold text-gray-900">{log.employeeName}</div>
                                            <div className="text-[10px] text-gray-400">{log.employeePosition}</div>
                                        </td>
                                        <td className="p-3 font-bold text-gray-700">{log.status.replace('_', ' ')}</td>
                                        <td className="p-3">
                                            {log.isLate ? (
                                                <span className="text-amber-700 font-semibold">Late (-₹{log.lateDeduction})</span>
                                            ) : (
                                                <span className="text-gray-500">On Time</span>
                                            )}
                                        </td>
                                        <td className="p-3 text-emerald-700 font-semibold">
                                            {log.overtimePay > 0 ? `+₹${log.overtimePay}` : '—'}
                                        </td>
                                        <td className="p-3 text-rose-700 font-semibold">
                                            {log.advanceAmount > 0 ? `-₹${log.advanceAmount}` : '—'}
                                        </td>
                                        <td className="p-3 text-gray-500">{log.notes || '—'}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    );
}

export default function ReportClient({ initialReport }: { initialReport: FullSystemReport }) {
    const router = useRouter();
    const [scope, setScope] = useState<'all' | 'month'>(initialReport.scope);
    const [month, setMonth] = useState<string>(initialReport.monthPrefix);
    const [isNavigating, setIsNavigating] = useState(false);

    const applyFilter = (nextScope: 'all' | 'month', nextMonth: string) => {
        setScope(nextScope);
        setMonth(nextMonth);
        setIsNavigating(true);
        const url = nextScope === 'all' ? '/report?scope=all' : `/report?scope=month&month=${encodeURIComponent(nextMonth)}`;
        router.push(url);
        setTimeout(() => setIsNavigating(false), 400);
    };

    const report = initialReport;

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-12 print:max-w-none print:space-y-6">
            {/* Top Action Toolbar (Hidden in Print / PDF) */}
            <div className="print:hidden bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-[#143d30] bg-gray-100 hover:bg-gray-200 px-3.5 py-2 rounded-xl transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" /> Dashboard
                    </Link>
                    <div>
                        <h1 className="text-base sm:text-lg font-bold text-gray-900">Universal System Report</h1>
                        <p className="text-xs text-gray-500">Main Branch + All Contract Showrooms • Print or Save as PDF</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Scope Toggle */}
                    <div className="inline-flex bg-gray-100 p-1 rounded-xl border border-gray-200">
                        <button
                            type="button"
                            onClick={() => applyFilter('all', month)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                scope === 'all' ? 'bg-[#143d30] text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'
                            }`}
                        >
                            Full (All-Time)
                        </button>
                        <button
                            type="button"
                            onClick={() => applyFilter('month', month)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                scope === 'month' ? 'bg-[#143d30] text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'
                            }`}
                        >
                            Select Month
                        </button>
                    </div>

                    {scope === 'month' && (
                        <input
                            type="month"
                            value={month}
                            onChange={(e) => e.target.value && applyFilter('month', e.target.value)}
                            className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-gray-900"
                        />
                    )}

                    {isNavigating && <Loader2 className="w-4 h-4 animate-spin text-[#143d30]" />}

                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="bg-[#E2F898] hover:bg-[#d4ed79] text-[#143d30] px-5 py-2.5 rounded-xl text-sm font-bold shadow-xs transition-colors flex items-center gap-2"
                    >
                        <Printer className="w-4 h-4" /> Print / Save as PDF
                    </button>
                </div>
            </div>

            {/* Report Document Header */}
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-gray-100 pb-5">
                    <div className="flex items-center gap-3.5">
                        <div className="h-12 w-12 rounded-2xl bg-[#143d30] text-white flex items-center justify-center font-black text-lg">
                            KL
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                                KL-01 CAR SPA — COMPLETE SYSTEM REPORT
                            </h2>
                            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                                Period:{' '}
                                <strong className="text-gray-900">
                                    {report.scope === 'all' ? 'Full History (All-Time)' : `Month: ${report.monthPrefix}`}
                                </strong>{' '}
                                • Includes Main Branch & {report.grandTotals.showroomCount} Contract Showroom(s)
                            </p>
                        </div>
                    </div>

                    <div className="text-left sm:text-right text-xs text-gray-500 space-y-1 bg-gray-50 px-3.5 py-2.5 rounded-xl border border-gray-100">
                        <div className="flex sm:justify-end items-center gap-1.5 font-semibold text-gray-800">
                            <Clock className="w-3.5 h-3.5 text-[#143d30]" />
                            Generated: {formatDateTime(report.generatedAt)}
                        </div>
                        <div>Exported By: <strong className="text-gray-800">{report.generatedBy}</strong></div>
                    </div>
                </div>

                {/* Combined Grand Totals */}
                <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-3">
                        System-Wide Grand Totals (Main Branch + All Showrooms)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <div className="bg-gray-50 border border-gray-200 rounded-xl p-3.5">
                            <div className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1"><Users className="w-3 h-3" /> Total Staff</div>
                            <div className="text-xl font-bold text-gray-900 mt-1">{report.grandTotals.activeStaff} <span className="text-xs font-normal text-gray-400">/ {report.grandTotals.totalStaff}</span></div>
                        </div>
                        <div className="bg-gray-50 border border-gray-200 rounded-xl p-3.5">
                            <div className="text-[10px] font-bold uppercase text-gray-500">Showrooms</div>
                            <div className="text-xl font-bold text-gray-900 mt-1">{report.grandTotals.showroomCount}</div>
                        </div>
                        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
                            <div className="text-[10px] font-bold uppercase text-emerald-700">Total Revenue</div>
                            <div className="text-xl font-bold text-emerald-800 mt-1">₹{report.grandTotals.totalRevenue.toFixed(2)}</div>
                            <div className="text-[10px] text-emerald-600">{report.grandTotals.billCount} bills</div>
                        </div>
                        <div className="bg-[#E2F898]/40 border border-[#b2d952] rounded-xl p-3.5">
                            <div className="text-[10px] font-bold uppercase text-[#143d30]">Total Net Payroll</div>
                            <div className="text-xl font-black text-[#143d30] mt-1">₹{report.grandTotals.totalNetPayroll.toFixed(2)}</div>
                        </div>
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5">
                            <div className="text-[10px] font-bold uppercase text-amber-700">Total Late Fines</div>
                            <div className="text-xl font-bold text-amber-800 mt-1">₹{report.grandTotals.totalLateDeductions.toFixed(2)}</div>
                        </div>
                        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5">
                            <div className="text-[10px] font-bold uppercase text-rose-700">Total Advances</div>
                            <div className="text-xl font-bold text-rose-800 mt-1">₹{report.grandTotals.totalAdvances.toFixed(2)}</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Branch Report */}
            <BranchReportSection branch={report.mainBranch} isShowroom={false} />

            {/* Contract Showrooms Reports */}
            {report.showrooms.map((showroom) => (
                <BranchReportSection key={showroom.id} branch={showroom} isShowroom={true} />
            ))}
        </div>
    );
}
