'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
    ArrowLeft,
    Building2,
    Banknote,
    Receipt,
    Users,
    Calendar,
    Printer,
    Plus,
    Search,
    Trash2,
    Edit2,
    Check,
    X,
    ChevronLeft,
    ChevronRight,
    CheckCircle,
    Clock,
    XCircle,
    Pencil,
    Loader2,
} from 'lucide-react';
import { getMonthlySalaryReport, getEmployeeSalaryDetails } from '@/app/actions/salary';
import { getBills, createBill, updateBill, deleteBill, getUniquePaymentModes } from '@/app/actions/billing';
import { getEmployees, createEmployee, updateEmployee, updateEmployeeDailySalary, deleteEmployee } from '@/app/actions/employees';
import { getWeeklyAttendanceReport } from '@/app/actions/attendance-list';

interface PartnerInfo {
    id: string;
    name: string;
    username: string;
    createdAt: string;
}

type TabKey = 'salary' | 'billing' | 'staff' | 'attendance';

function getMonday(d: Date) {
    const copy = new Date(d);
    const day = copy.getDay();
    const diff = copy.getDate() - day + (day === 0 ? -6 : 1);
    copy.setDate(diff);
    return copy;
}

function getWeekDays(start: Date) {
    const days: string[] = [];
    for (let i = 0; i < 7; i++) {
        const current = new Date(start);
        current.setDate(start.getDate() + i);
        days.push(current.toISOString().split('T')[0]);
    }
    return days;
}

export default function PartnerAnalyticsClient({ partner }: { partner: PartnerInfo }) {
    const [activeTab, setActiveTab] = useState<TabKey>('salary');
    const [selectedMonth, setSelectedMonth] = useState<string>(new Date().toISOString().slice(0, 7));

    // Data states
    const [salaryReport, setSalaryReport] = useState<any[]>([]);
    const [bills, setBills] = useState<any[]>([]);
    const [paymentModes, setPaymentModes] = useState<string[]>(['Cash', 'Card', 'UPI', 'Bank Transfer']);
    const [staff, setStaff] = useState<any[]>([]);
    const [weeklyAttendance, setWeeklyAttendance] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // Inline rate editing in Salary tab
    const [editingRateEmpId, setEditingRateEmpId] = useState<string | null>(null);
    const [rateInput, setRateInput] = useState<string>('');
    const [savingRate, setSavingRate] = useState(false);

    // Employee Salary Breakdown Modal
    const [salaryDetailData, setSalaryDetailData] = useState<any>(null);
    const [loadingDetail, setLoadingDetail] = useState(false);

    // Billing filters & forms
    const [billSearch, setBillSearch] = useState('');
    const [billFilterDay, setBillFilterDay] = useState('');
    const [showNewBillForm, setShowNewBillForm] = useState(false);
    const [isSavingBill, setIsSavingBill] = useState(false);
    const [newBillForm, setNewBillForm] = useState({
        customerName: '',
        vehicleNumber: '',
        vehicleModel: '',
        serviceType: '',
        paymentMode: 'CASH',
        amount: '',
        date: new Date().toISOString().split('T')[0],
    });
    const [editingBillId, setEditingBillId] = useState<string | null>(null);
    const [editBillForm, setEditBillForm] = useState<any>({});

    // Staff modal
    const [showStaffModal, setShowStaffModal] = useState(false);
    const [editStaffItem, setEditStaffItem] = useState<any>(null);
    const [isSavingStaff, setIsSavingStaff] = useState(false);

    // Attendance week selector
    const [selectedDateStr, setSelectedDateStr] = useState<string>(new Date().toISOString().split('T')[0]);
    const weekStart = getMonday(new Date(selectedDateStr));
    const weekDays = getWeekDays(weekStart);

    const loadAllData = useCallback(async () => {
        setLoading(true);
        try {
            const [salaryData, billsData, modesData, staffData, attendanceData] = await Promise.all([
                getMonthlySalaryReport(selectedMonth, partner.id),
                getBills(partner.id),
                getUniquePaymentModes(partner.id),
                getEmployees(partner.id),
                getWeeklyAttendanceReport(weekDays[0], weekDays[6], partner.id),
            ]);
            setSalaryReport(salaryData);
            setBills(billsData);
            if (modesData.length > 0) {
                setPaymentModes(Array.from(new Set(['Cash', 'Card', 'UPI', 'Bank Transfer', ...modesData])));
            }
            setStaff(staffData);
            setWeeklyAttendance(attendanceData);
        } finally {
            setLoading(false);
        }
    }, [partner.id, selectedMonth, weekDays[0], weekDays[6]]);

    useEffect(() => {
        loadAllData();
    }, [loadAllData]);

    // Summary metrics for selected month
    const totalNetPayroll = salaryReport.reduce((sum, item) => sum + (item.stats?.netPay || 0), 0);
    const totalOvertime = salaryReport.reduce((sum, item) => sum + (item.stats?.totalOvertimePay || 0), 0);
    const totalAdvancesAndFines = salaryReport.reduce((sum, item) => sum + (item.stats?.totalDeductions || 0), 0);
    const activeStaffCount = staff.filter((s) => s.status === 'ACTIVE').length;

    const filteredBills = bills.filter((b) => {
        const matchesSearch =
            b.customerName.toLowerCase().includes(billSearch.toLowerCase()) ||
            b.vehicleNumber.toLowerCase().includes(billSearch.toLowerCase()) ||
            b.serialNumber.toString().includes(billSearch);
        const matchesPeriod = billFilterDay ? b.date === billFilterDay : b.date.startsWith(selectedMonth);
        return matchesSearch && matchesPeriod;
    });

    const filteredBillRevenue = filteredBills.reduce((sum, b) => sum + (b.amount || 0), 0);
    const revenueByMode = filteredBills.reduce((acc, b) => {
        const mode = (b.paymentMode || 'OTHER').toUpperCase();
        acc[mode] = (acc[mode] || 0) + (b.amount || 0);
        return acc;
    }, {} as Record<string, number>);

    const handleSaveDailyRate = async (employeeId: string) => {
        const parsed = parseFloat(rateInput);
        if (isNaN(parsed) || parsed < 0) {
            alert('Please enter a valid daily rate.');
            return;
        }
        setSavingRate(true);
        const res = await updateEmployeeDailySalary(employeeId, parsed);
        setSavingRate(false);
        if (res.success) {
            setEditingRateEmpId(null);
            loadAllData();
        } else {
            alert(res.error || 'Failed to update daily rate.');
        }
    };

    const handleOpenSalaryDetail = async (employeeId: string) => {
        setLoadingDetail(true);
        const detail = await getEmployeeSalaryDetails(employeeId, selectedMonth, partner.id);
        setSalaryDetailData(detail);
        setLoadingDetail(false);
    };

    const handleCreateBill = async (e: React.FormEvent) => {
        e.preventDefault();
        const amount = parseFloat(newBillForm.amount);
        if (!newBillForm.customerName || !newBillForm.vehicleNumber || isNaN(amount)) return;

        setIsSavingBill(true);
        const res = await createBill({
            ...newBillForm,
            amount,
            partnerId: partner.id,
        });
        setIsSavingBill(false);

        if (res.success) {
            setNewBillForm({
                customerName: '',
                vehicleNumber: '',
                vehicleModel: '',
                serviceType: '',
                paymentMode: 'CASH',
                amount: '',
                date: newBillForm.date,
            });
            setShowNewBillForm(false);
            loadAllData();
        } else {
            alert(res.error || 'Failed to create bill.');
        }
    };

    const handleSaveEditBill = async (id: string) => {
        const res = await updateBill(id, {
            ...editBillForm,
            amount: parseFloat(editBillForm.amount) || 0,
        });
        if (res.success) {
            setEditingBillId(null);
            loadAllData();
        } else {
            alert(res.error || 'Failed to update bill.');
        }
    };

    const handleDeleteBill = async (id: string) => {
        if (!confirm('Are you sure you want to delete this bill?')) return;
        const res = await deleteBill(id);
        if (res.success) loadAllData();
        else alert(res.error || 'Failed to delete bill.');
    };

    const handleSaveStaff = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsSavingStaff(true);
        const formData = new FormData(e.currentTarget);
        const res = editStaffItem
            ? await updateEmployee(editStaffItem.id, formData)
            : await createEmployee(formData, partner.id);
        setIsSavingStaff(false);
        if (res.success) {
            setShowStaffModal(false);
            setEditStaffItem(null);
            loadAllData();
        } else {
            alert(res.error || 'Failed to save staff member.');
        }
    };

    const handleDeleteStaff = async (emp: any) => {
        if (!confirm(`Delete ${emp.name}? All their attendance and advance records will be permanently removed.`)) return;
        const res = await deleteEmployee(emp.id);
        if (res.success) loadAllData();
        else alert(res.error || 'Failed to delete staff member.');
    };

    const handleShiftWeek = (daysDelta: number) => {
        const current = new Date(selectedDateStr);
        current.setDate(current.getDate() + daysDelta);
        setSelectedDateStr(current.toISOString().split('T')[0]);
    };

    const getStatusIndicator = (status: string, isLate: boolean, notes?: string) => {
        if (status === 'PRESENT' && !isLate) return <span className="text-green-600 font-bold" title="Present">P</span>;
        if (status === 'PRESENT' && isLate) return <span className="text-amber-500 font-bold" title="Late">L</span>;
        if (status === 'HALF_DAY') return <span className="text-orange-500 font-bold" title="Half Day">HD</span>;
        if (status === 'WEEK_OFF') return <span className="text-indigo-600 font-bold" title={notes ? `Week Off: ${notes}` : 'Week Off'}>WO</span>;
        if (status === 'ABSENT') return <span className="text-red-500 font-bold" title="Absent">A</span>;
        return <span className="text-gray-300">-</span>;
    };

    const tabs: { key: TabKey; label: string; icon: any }[] = [
        { key: 'salary', label: 'Salary Calculations', icon: Banknote },
        { key: 'billing', label: 'Bill Listing & Revenue', icon: Receipt },
        { key: 'staff', label: 'Staff & Daily Rates', icon: Users },
        { key: 'attendance', label: 'Attendance Log', icon: Calendar },
    ];

    return (
        <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8">
            {/* Back Link & Header */}
            <div className="space-y-4">
                <Link
                    href="/partners"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-[#143d30] transition-colors print:hidden"
                >
                    <ArrowLeft className="w-4 h-4" /> Back to Contract Showrooms
                </Link>

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-2xl bg-[#143d30] text-[#E2F898] flex items-center justify-center shadow-sm shrink-0">
                            <Building2 className="w-6 h-6" />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">{partner.name}</h1>
                                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                    @{partner.username}
                                </span>
                            </div>
                            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                                Showroom Analytics • Payroll, Billing, Staff Rates & Attendance (Created {new Date(partner.createdAt).toLocaleDateString()})
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 print:hidden">
                        <div>
                            <label className="block text-[11px] font-semibold text-gray-500 mb-1 uppercase tracking-wider">Month</label>
                            <input
                                type="month"
                                value={selectedMonth}
                                onChange={(e) => {
                                    setSelectedMonth(e.target.value);
                                    setBillFilterDay('');
                                }}
                                className="w-full sm:w-auto bg-white border border-gray-200 rounded-xl px-4 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#143d30]/20 shadow-sm"
                            />
                        </div>
                        <button
                            onClick={() => window.print()}
                            className="bg-[#143d30] text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm hover:bg-[#1a4f3f] transition-colors flex items-center justify-center gap-2 h-[42px]"
                        >
                            <Printer className="w-4 h-4" /> Print
                        </button>
                    </div>
                </div>
            </div>

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 shadow-sm">
                    <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Active Staff</div>
                    <div className="text-2xl sm:text-3xl font-bold text-gray-900 mt-1">{activeStaffCount}</div>
                    <div className="text-xs text-gray-400 mt-1">Assigned to showroom</div>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 shadow-sm">
                    <div className="text-xs font-semibold text-[#143d30] uppercase tracking-wider">Net Payroll ({selectedMonth})</div>
                    <div className="text-2xl sm:text-3xl font-bold text-[#143d30] mt-1">₹{totalNetPayroll.toFixed(2)}</div>
                    <div className="text-xs text-gray-400 mt-1">OT: ₹{totalOvertime.toFixed(0)} • Ded: ₹{totalAdvancesAndFines.toFixed(0)}</div>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 shadow-sm">
                    <div className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">Billing Revenue</div>
                    <div className="text-2xl sm:text-3xl font-bold text-emerald-700 mt-1">₹{filteredBillRevenue.toFixed(2)}</div>
                    <div className="text-xs text-gray-400 mt-1">{filteredBills.length} bills in selected period</div>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 shadow-sm">
                    <div className="text-xs font-semibold text-rose-600 uppercase tracking-wider">Advances & Fines</div>
                    <div className="text-2xl sm:text-3xl font-bold text-rose-700 mt-1">₹{totalAdvancesAndFines.toFixed(2)}</div>
                    <div className="text-xs text-gray-400 mt-1">Monthly deductions</div>
                </div>
            </div>

            {/* Tab Bar */}
            <div className="flex flex-wrap gap-2 bg-white border border-gray-200 p-1.5 rounded-2xl shadow-sm print:hidden">
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.key;
                    return (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key)}
                            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                                active
                                    ? 'bg-[#E2F898] text-[#143d30] shadow-xs'
                                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                            }`}
                        >
                            <Icon className="w-4 h-4" />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* TAB 1: SALARY CALCULATIONS */}
            {activeTab === 'salary' && (
                <div className="space-y-4">
                    <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
                        <div className="px-5 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <h2 className="text-base sm:text-lg font-bold text-gray-900">Monthly Salary Calculations ({selectedMonth})</h2>
                                <p className="text-xs text-gray-500">Click an employee row to view day-by-day breakdown, or click the pencil on Daily Rate to set their pay rate.</p>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-gray-900 whitespace-nowrap">
                                <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500 font-semibold border-b border-gray-200">
                                    <tr>
                                        <th className="p-4 sm:p-5">Employee</th>
                                        <th className="p-4 sm:p-5">Daily Rate</th>
                                        <th className="p-4 sm:p-5">Present / Half Days</th>
                                        <th className="p-4 sm:p-5 text-emerald-600">Overtime Pay</th>
                                        <th className="p-4 sm:p-5 text-rose-600">Advances & Fines</th>
                                        <th className="p-4 sm:p-5 text-right text-[#143d30]">Net Payable</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {loading ? (
                                        <tr><td colSpan={6} className="p-8 text-center text-gray-500">Calculating showroom payroll...</td></tr>
                                    ) : salaryReport.length === 0 ? (
                                        <tr><td colSpan={6} className="p-8 text-center text-gray-500">No active staff found for this showroom.</td></tr>
                                    ) : (
                                        salaryReport.map(({ employee, stats }) => (
                                            <tr
                                                key={employee.id}
                                                onClick={() => {
                                                    if (editingRateEmpId !== employee.id) handleOpenSalaryDetail(employee.id);
                                                }}
                                                className="hover:bg-gray-50/80 transition-colors cursor-pointer group"
                                            >
                                                <td className="p-4 sm:p-5">
                                                    <div className="font-semibold text-gray-900 group-hover:text-[#143d30]">{employee.name}</div>
                                                    <div className="text-xs text-gray-500 mt-0.5">{employee.position}</div>
                                                </td>
                                                <td className="p-4 sm:p-5" onClick={(e) => e.stopPropagation()}>
                                                    {editingRateEmpId === employee.id ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-xs text-gray-400">₹</span>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                step="1"
                                                                autoFocus
                                                                value={rateInput}
                                                                onChange={(e) => setRateInput(e.target.value)}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') handleSaveDailyRate(employee.id);
                                                                    if (e.key === 'Escape') setEditingRateEmpId(null);
                                                                }}
                                                                className="w-20 bg-white border-2 border-[#143d30] rounded-lg px-2 py-1 text-xs font-bold"
                                                            />
                                                            <button
                                                                type="button"
                                                                disabled={savingRate}
                                                                onClick={() => handleSaveDailyRate(employee.id)}
                                                                className="p-1 rounded bg-[#143d30] text-white"
                                                            >
                                                                <Check className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditingRateEmpId(null)}
                                                                className="p-1 rounded bg-gray-100 text-gray-500"
                                                            >
                                                                <X className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="inline-flex items-center gap-2">
                                                            <span className={`font-medium ${employee.dailySalary === 0 ? 'text-amber-700 bg-amber-50 px-2 py-0.5 rounded text-xs font-semibold' : 'text-gray-700'}`}>
                                                                ₹{employee.dailySalary}{employee.dailySalary === 0 ? ' (Unset)' : ''}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                title="Edit Daily Rate"
                                                                onClick={() => {
                                                                    setEditingRateEmpId(employee.id);
                                                                    setRateInput(String(employee.dailySalary ?? 0));
                                                                }}
                                                                className="p-1 text-gray-400 hover:text-[#143d30] hover:bg-gray-100 rounded transition-colors"
                                                            >
                                                                <Pencil className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="p-4 sm:p-5">
                                                    <div className="font-medium text-gray-900">{stats.daysPresent} Full / {stats.halfDays} Half</div>
                                                    <div className="text-xs text-gray-500 mt-0.5">Base: ₹{stats.basePay.toFixed(2)}</div>
                                                </td>
                                                <td className="p-4 sm:p-5 font-medium text-emerald-600">
                                                    ₹{stats.totalOvertimePay.toFixed(2)}
                                                </td>
                                                <td className="p-4 sm:p-5 text-rose-600 font-medium">
                                                    <div>- ₹{stats.totalDeductions.toFixed(2)}</div>
                                                    <div className="text-[10px] text-gray-500 mt-0.5">Adv: ₹{stats.totalAdvances} | Late: ₹{stats.totalLateDeductions}</div>
                                                </td>
                                                <td className="p-4 sm:p-5 text-right">
                                                    <span className="inline-flex items-center justify-center bg-[#E2F898]/40 text-[#143d30] px-3 py-1.5 rounded-lg text-base font-bold border border-[#E2F898]">
                                                        ₹{stats.netPay.toFixed(2)}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: BILL LISTING & BILLING */}
            {activeTab === 'billing' && (
                <div className="space-y-5">
                    {/* Controls & New Bill Toggle */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-gray-200 p-3 sm:p-4 rounded-2xl shadow-sm print:hidden">
                        <div className="flex flex-wrap items-center gap-2.5 flex-1">
                            <div className="relative flex-1 min-w-[200px] max-w-sm">
                                <input
                                    type="text"
                                    placeholder="Search customer, vehicle, or #..."
                                    value={billSearch}
                                    onChange={(e) => setBillSearch(e.target.value)}
                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#143d30]/20"
                                />
                                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                            </div>
                            <input
                                type="date"
                                value={billFilterDay}
                                onChange={(e) => setBillFilterDay(e.target.value)}
                                className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700"
                                title="Filter by specific day (optional)"
                            />
                            {billFilterDay && (
                                <button
                                    onClick={() => setBillFilterDay('')}
                                    className="text-xs font-semibold text-gray-500 hover:text-gray-900 px-2 py-1"
                                >
                                    Clear day
                                </button>
                            )}
                        </div>
                        <button
                            onClick={() => setShowNewBillForm(!showNewBillForm)}
                            className="bg-[#143d30] hover:bg-[#1a4f3f] text-white px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                        >
                            <Plus className="w-4 h-4" /> {showNewBillForm ? 'Close Form' : 'Add Showroom Bill'}
                        </button>
                    </div>

                    {/* New Bill Form */}
                    {showNewBillForm && (
                        <form onSubmit={handleCreateBill} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-4 print:hidden">
                            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">New Bill for {partner.name}</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                <input
                                    type="date"
                                    required
                                    value={newBillForm.date}
                                    onChange={(e) => setNewBillForm({ ...newBillForm, date: e.target.value })}
                                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm"
                                />
                                <input
                                    type="text"
                                    required
                                    placeholder="Customer Name"
                                    value={newBillForm.customerName}
                                    onChange={(e) => setNewBillForm({ ...newBillForm, customerName: e.target.value })}
                                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm"
                                />
                                <input
                                    type="text"
                                    required
                                    placeholder="Vehicle Number"
                                    value={newBillForm.vehicleNumber}
                                    onChange={(e) => setNewBillForm({ ...newBillForm, vehicleNumber: e.target.value })}
                                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm"
                                />
                                <input
                                    type="text"
                                    required
                                    placeholder="Vehicle Model"
                                    value={newBillForm.vehicleModel}
                                    onChange={(e) => setNewBillForm({ ...newBillForm, vehicleModel: e.target.value })}
                                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm"
                                />
                                <input
                                    type="text"
                                    required
                                    placeholder="Service Type"
                                    value={newBillForm.serviceType}
                                    onChange={(e) => setNewBillForm({ ...newBillForm, serviceType: e.target.value })}
                                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm"
                                />
                                <select
                                    value={newBillForm.paymentMode}
                                    onChange={(e) => setNewBillForm({ ...newBillForm, paymentMode: e.target.value })}
                                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm"
                                >
                                    {paymentModes.map((mode) => (
                                        <option key={mode} value={mode.toUpperCase()}>
                                            {mode}
                                        </option>
                                    ))}
                                </select>
                                <input
                                    type="number"
                                    step="0.01"
                                    required
                                    placeholder="Amount (₹)"
                                    value={newBillForm.amount}
                                    onChange={(e) => setNewBillForm({ ...newBillForm, amount: e.target.value })}
                                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm"
                                />
                                <button
                                    type="submit"
                                    disabled={isSavingBill}
                                    className="bg-[#E2F898] hover:bg-[#d4ed79] text-[#143d30] font-bold rounded-xl px-4 py-2 text-sm transition-colors disabled:opacity-50"
                                >
                                    {isSavingBill ? 'Saving...' : 'Save Bill'}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Payment Mode Breakdown */}
                    {Object.keys(revenueByMode).length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {Object.entries(revenueByMode).map(([mode, total]) => (
                                <div key={mode} className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
                                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{mode}</div>
                                    <div className="text-lg font-bold text-gray-900 mt-1">₹{(total as number).toFixed(2)}</div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Bill Listing Table */}
                    <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-gray-900 whitespace-nowrap">
                                <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500 font-semibold border-b border-gray-200">
                                    <tr>
                                        <th className="p-4">#</th>
                                        <th className="p-4">Date</th>
                                        <th className="p-4">Customer</th>
                                        <th className="p-4">Vehicle</th>
                                        <th className="p-4">Service</th>
                                        <th className="p-4">Payment</th>
                                        <th className="p-4 text-right">Amount</th>
                                        <th className="p-4 text-right print:hidden">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {loading ? (
                                        <tr><td colSpan={8} className="p-8 text-center text-gray-500">Loading bills...</td></tr>
                                    ) : filteredBills.length === 0 ? (
                                        <tr><td colSpan={8} className="p-8 text-center text-gray-500">No bills found for this showroom in the selected period.</td></tr>
                                    ) : (
                                        filteredBills.map((bill) => {
                                            const isEditing = editingBillId === bill.id;
                                            return (
                                                <tr key={bill.id} className="hover:bg-gray-50/60">
                                                    <td className="p-4 font-mono text-xs text-gray-500">#{bill.serialNumber}</td>
                                                    <td className="p-4 text-gray-600">
                                                        {isEditing ? (
                                                            <input
                                                                type="date"
                                                                value={editBillForm.date}
                                                                onChange={(e) => setEditBillForm({ ...editBillForm, date: e.target.value })}
                                                                className="border rounded px-2 py-1 text-xs"
                                                            />
                                                        ) : (
                                                            bill.date
                                                        )}
                                                    </td>
                                                    <td className="p-4 font-semibold text-gray-900">
                                                        {isEditing ? (
                                                            <input
                                                                type="text"
                                                                value={editBillForm.customerName}
                                                                onChange={(e) => setEditBillForm({ ...editBillForm, customerName: e.target.value })}
                                                                className="border rounded px-2 py-1 text-xs w-32"
                                                            />
                                                        ) : (
                                                            bill.customerName
                                                        )}
                                                    </td>
                                                    <td className="p-4">
                                                        {isEditing ? (
                                                            <div className="flex gap-1">
                                                                <input
                                                                    type="text"
                                                                    value={editBillForm.vehicleNumber}
                                                                    onChange={(e) => setEditBillForm({ ...editBillForm, vehicleNumber: e.target.value })}
                                                                    className="border rounded px-2 py-1 text-xs w-24"
                                                                />
                                                                <input
                                                                    type="text"
                                                                    value={editBillForm.vehicleModel}
                                                                    onChange={(e) => setEditBillForm({ ...editBillForm, vehicleModel: e.target.value })}
                                                                    className="border rounded px-2 py-1 text-xs w-24"
                                                                />
                                                            </div>
                                                        ) : (
                                                            <div>
                                                                <div className="font-medium text-gray-900">{bill.vehicleNumber}</div>
                                                                <div className="text-xs text-gray-400">{bill.vehicleModel}</div>
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="p-4 text-gray-600">
                                                        {isEditing ? (
                                                            <input
                                                                type="text"
                                                                value={editBillForm.serviceType}
                                                                onChange={(e) => setEditBillForm({ ...editBillForm, serviceType: e.target.value })}
                                                                className="border rounded px-2 py-1 text-xs w-28"
                                                            />
                                                        ) : (
                                                            bill.serviceType
                                                        )}
                                                    </td>
                                                    <td className="p-4">
                                                        {isEditing ? (
                                                            <input
                                                                type="text"
                                                                value={editBillForm.paymentMode}
                                                                onChange={(e) => setEditBillForm({ ...editBillForm, paymentMode: e.target.value })}
                                                                className="border rounded px-2 py-1 text-xs w-24"
                                                            />
                                                        ) : (
                                                            <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-gray-100 text-gray-700">
                                                                {bill.paymentMode}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="p-4 text-right font-bold text-gray-900">
                                                        {isEditing ? (
                                                            <input
                                                                type="number"
                                                                step="0.01"
                                                                value={editBillForm.amount}
                                                                onChange={(e) => setEditBillForm({ ...editBillForm, amount: e.target.value })}
                                                                className="border rounded px-2 py-1 text-xs w-20 text-right"
                                                            />
                                                        ) : (
                                                            `₹${bill.amount.toFixed(2)}`
                                                        )}
                                                    </td>
                                                    <td className="p-4 text-right print:hidden">
                                                        {isEditing ? (
                                                            <div className="inline-flex items-center gap-1">
                                                                <button onClick={() => handleSaveEditBill(bill.id)} className="p-1.5 rounded bg-[#143d30] text-white"><Check className="w-3.5 h-3.5" /></button>
                                                                <button onClick={() => setEditingBillId(null)} className="p-1.5 rounded bg-gray-100 text-gray-600"><X className="w-3.5 h-3.5" /></button>
                                                            </div>
                                                        ) : (
                                                            <div className="inline-flex items-center gap-1">
                                                                <button
                                                                    onClick={() => {
                                                                        setEditingBillId(bill.id);
                                                                        setEditBillForm({
                                                                            customerName: bill.customerName,
                                                                            vehicleNumber: bill.vehicleNumber,
                                                                            vehicleModel: bill.vehicleModel,
                                                                            serviceType: bill.serviceType,
                                                                            paymentMode: bill.paymentMode,
                                                                            amount: bill.amount,
                                                                            date: bill.date,
                                                                        });
                                                                    }}
                                                                    className="p-1.5 text-gray-400 hover:text-[#143d30] hover:bg-gray-100 rounded-lg"
                                                                >
                                                                    <Edit2 className="w-3.5 h-3.5" />
                                                                </button>
                                                                <button
                                                                    onClick={() => handleDeleteBill(bill.id)}
                                                                    className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 3: STAFF & DAILY RATES */}
            {activeTab === 'staff' && (
                <div className="space-y-4">
                    <div className="flex justify-between items-center bg-white border border-gray-200 p-4 rounded-2xl shadow-sm">
                        <div>
                            <h2 className="text-base sm:text-lg font-bold text-gray-900">Showroom Staff & Daily Rates</h2>
                            <p className="text-xs text-gray-500">Contractors cannot see or edit Daily Rate. Manage showroom staff rates here.</p>
                        </div>
                        <button
                            onClick={() => {
                                setEditStaffItem(null);
                                setShowStaffModal(true);
                            }}
                            className="bg-[#143d30] hover:bg-[#1a4f3f] text-white px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2"
                        >
                            <Plus className="w-4 h-4" /> Add Staff
                        </button>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-gray-900 whitespace-nowrap">
                                <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500 font-semibold border-b border-gray-200">
                                    <tr>
                                        <th className="p-4 pl-6">Employee</th>
                                        <th className="p-4">Position</th>
                                        <th className="p-4">Phone</th>
                                        <th className="p-4">Daily Rate</th>
                                        <th className="p-4">Status</th>
                                        <th className="p-4 pr-6 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {loading ? (
                                        <tr><td colSpan={6} className="p-8 text-center text-gray-500">Loading staff...</td></tr>
                                    ) : staff.length === 0 ? (
                                        <tr><td colSpan={6} className="p-8 text-center text-gray-500">No staff registered for this showroom yet.</td></tr>
                                    ) : (
                                        staff.map((emp) => (
                                            <tr key={emp.id} className="hover:bg-gray-50/50">
                                                <td className="p-4 pl-6">
                                                    <Link href={`/employees/${emp.id}`} className="font-semibold text-gray-900 hover:text-[#143d30] hover:underline">
                                                        {emp.name}
                                                    </Link>
                                                    <div className="text-xs text-gray-400">#{emp.id} • {emp.age} yrs</div>
                                                </td>
                                                <td className="p-4 font-medium text-gray-600">{emp.position}</td>
                                                <td className="p-4 text-gray-500">{emp.phone}</td>
                                                <td className="p-4 font-bold text-[#143d30]">₹{emp.dailySalary ?? 0}</td>
                                                <td className="p-4">
                                                    <span className={`inline-flex px-2.5 py-1 text-[10px] font-bold rounded uppercase tracking-wider ${emp.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                        {emp.status}
                                                    </span>
                                                </td>
                                                <td className="p-4 pr-6 text-right">
                                                    <button
                                                        onClick={() => {
                                                            setEditStaffItem(emp);
                                                            setShowStaffModal(true);
                                                        }}
                                                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded transition mr-2"
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteStaff(emp)}
                                                        className="text-xs font-semibold text-red-600 hover:text-red-800 bg-red-100 hover:bg-red-200 px-3 py-1.5 rounded transition"
                                                    >
                                                        Delete
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 4: ATTENDANCE LOG */}
            {activeTab === 'attendance' && (
                <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-gray-200 p-4 rounded-2xl shadow-sm">
                        <div>
                            <h2 className="text-base sm:text-lg font-bold text-gray-900">Weekly Attendance Log</h2>
                            <p className="text-xs text-gray-500">Attendance, overtime, fines, and advances recorded for {partner.name}.</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <button onClick={() => handleShiftWeek(-7)} className="p-2 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100">
                                <ChevronLeft className="w-4 h-4 text-gray-600" />
                            </button>
                            <input
                                type="date"
                                value={selectedDateStr}
                                onChange={(e) => e.target.value && setSelectedDateStr(e.target.value)}
                                className="text-sm font-semibold text-gray-700 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2"
                            />
                            <button onClick={() => handleShiftWeek(7)} className="p-2 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100">
                                <ChevronRight className="w-4 h-4 text-gray-600" />
                            </button>
                        </div>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-gray-900 whitespace-nowrap">
                                <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500 font-semibold border-b border-gray-200">
                                    <tr>
                                        <th className="p-4">Employee</th>
                                        {weekDays.map((dateStr) => {
                                            const date = new Date(dateStr);
                                            return (
                                                <th key={dateStr} className="p-4 text-center border-l border-gray-100">
                                                    <div>{date.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                                                    <div className="text-gray-400 text-[10px]">{date.getDate()}</div>
                                                </th>
                                            );
                                        })}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {loading ? (
                                        <tr><td colSpan={8} className="p-8 text-center text-gray-500">Loading attendance...</td></tr>
                                    ) : weeklyAttendance.length === 0 ? (
                                        <tr><td colSpan={8} className="p-8 text-center text-gray-500">No active staff found.</td></tr>
                                    ) : (
                                        weeklyAttendance.map(({ employee, records }) => (
                                            <tr key={employee.id} className="hover:bg-gray-50/50">
                                                <td className="p-4">
                                                    <div className="font-semibold text-gray-900">{employee.name}</div>
                                                    <div className="text-xs text-gray-500">{employee.position}</div>
                                                </td>
                                                {weekDays.map((dateStr) => {
                                                    const record = records.find((r: any) => r.date === dateStr);
                                                    return (
                                                        <td key={dateStr} className="p-4 text-center border-l border-gray-100">
                                                            {record ? (
                                                                <div className="flex flex-col items-center gap-1">
                                                                    {getStatusIndicator(record.status, record.isLate, record.notes)}
                                                                    {record.overtimePay > 0 && <span className="text-[10px] text-emerald-600 font-medium">OT: ₹{record.overtimePay}</span>}
                                                                    {record.lateDeduction > 0 && <span className="text-[10px] text-red-500 font-medium">Fine: ₹{record.lateDeduction}</span>}
                                                                    {record.advanceAmount > 0 && <span className="text-[10px] text-amber-600 font-medium">Adv: ₹{record.advanceAmount}</span>}
                                                                </div>
                                                            ) : (
                                                                <span className="text-gray-300">-</span>
                                                            )}
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Add / Edit Showroom Staff */}
            {showStaffModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex justify-between items-center">
                            <h3 className="text-lg font-bold text-gray-900">
                                {editStaffItem ? `Edit ${editStaffItem.name}` : `Add Staff to ${partner.name}`}
                            </h3>
                            <button onClick={() => { setShowStaffModal(false); setEditStaffItem(null); }} className="text-gray-400 hover:text-gray-900">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleSaveStaff} className="p-5 space-y-4 bg-gray-50">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1 uppercase">Full Name</label>
                                <input name="name" defaultValue={editStaffItem?.name || ''} required className="w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-sm" />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1 uppercase">Age</label>
                                    <input name="age" type="number" defaultValue={editStaffItem?.age || ''} required className="w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1 uppercase">Phone</label>
                                    <input name="phone" defaultValue={editStaffItem?.phone || ''} required className="w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-sm" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1 uppercase">Position</label>
                                    <input name="position" defaultValue={editStaffItem?.position || ''} required placeholder="e.g. MECHANIC" className="w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1 uppercase">Daily Rate (₹)</label>
                                    <input name="dailySalary" type="number" step="0.01" defaultValue={editStaffItem?.dailySalary ?? 0} required className="w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-sm font-mono" />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => { setShowStaffModal(false); setEditStaffItem(null); }} className="px-4 py-2 text-sm font-semibold text-gray-600 rounded-xl hover:bg-gray-200">
                                    Cancel
                                </button>
                                <button type="submit" disabled={isSavingStaff} className="bg-[#143d30] text-white px-5 py-2 rounded-xl text-sm font-bold disabled:opacity-50">
                                    {isSavingStaff ? 'Saving...' : 'Save Staff'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Day-by-Day Employee Salary Breakdown */}
            {(loadingDetail || salaryDetailData) && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex justify-between items-center">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">
                                    {loadingDetail ? 'Loading Breakdown...' : `${salaryDetailData.employee.name} — ${selectedMonth}`}
                                </h3>
                                {!loadingDetail && salaryDetailData && (
                                    <p className="text-xs text-gray-500">
                                        {salaryDetailData.employee.position} • Daily Rate: ₹{salaryDetailData.employee.dailySalary} • Net Pay: ₹{salaryDetailData.stats.netPay.toFixed(2)}
                                    </p>
                                )}
                            </div>
                            <button onClick={() => setSalaryDetailData(null)} className="text-gray-400 hover:text-gray-900">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-4">
                            {loadingDetail ? (
                                <div className="py-12 flex items-center justify-center text-gray-400 gap-2">
                                    <Loader2 className="w-5 h-5 animate-spin" /> Loading salary log...
                                </div>
                            ) : salaryDetailData && (
                                <>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        <div className="bg-gray-50 rounded-xl p-3">
                                            <div className="text-[11px] font-semibold text-gray-500 uppercase">Base Pay</div>
                                            <div className="text-lg font-bold text-gray-900">₹{salaryDetailData.stats.basePay.toFixed(2)}</div>
                                        </div>
                                        <div className="bg-emerald-50 rounded-xl p-3">
                                            <div className="text-[11px] font-semibold text-emerald-700 uppercase">Overtime</div>
                                            <div className="text-lg font-bold text-emerald-700">+ ₹{salaryDetailData.stats.totalOvertimePay.toFixed(2)}</div>
                                        </div>
                                        <div className="bg-amber-50 rounded-xl p-3">
                                            <div className="text-[11px] font-semibold text-amber-700 uppercase">Late Fines</div>
                                            <div className="text-lg font-bold text-amber-700">- ₹{salaryDetailData.stats.totalLateDeductions.toFixed(2)}</div>
                                        </div>
                                        <div className="bg-rose-50 rounded-xl p-3">
                                            <div className="text-[11px] font-semibold text-rose-700 uppercase">Advances</div>
                                            <div className="text-lg font-bold text-rose-700">- ₹{salaryDetailData.stats.totalAdvances.toFixed(2)}</div>
                                        </div>
                                    </div>

                                    <div className="border border-gray-200 rounded-xl divide-y divide-gray-100">
                                        {(() => {
                                            const logMap: Record<string, any> = {};
                                            salaryDetailData.attendance.forEach((a: any) => {
                                                if (!logMap[a.date]) logMap[a.date] = { date: a.date, attendance: null, advance: 0 };
                                                logMap[a.date].attendance = a;
                                            });
                                            salaryDetailData.advances.forEach((a: any) => {
                                                if (!logMap[a.datePaid]) logMap[a.datePaid] = { date: a.datePaid, attendance: null, advance: 0 };
                                                logMap[a.datePaid].advance += a.amount;
                                            });
                                            const logs = Object.values(logMap).sort((a: any, b: any) => a.date.localeCompare(b.date));
                                            if (logs.length === 0) {
                                                return <div className="p-6 text-center text-sm text-gray-500">No attendance or advance entries for {selectedMonth}.</div>;
                                            }
                                            return logs.map((log: any, idx: number) => (
                                                <div key={idx} className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                                                    <div className="font-semibold text-gray-700">{log.date}</div>
                                                    <div className="flex flex-wrap items-center gap-3 text-xs">
                                                        {log.attendance && (
                                                            <span className="inline-flex items-center gap-1 font-bold text-gray-800">
                                                                {log.attendance.status === 'PRESENT' && <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />}
                                                                {log.attendance.status === 'HALF_DAY' && <Clock className="w-3.5 h-3.5 text-amber-500" />}
                                                                {log.attendance.status === 'ABSENT' && <XCircle className="w-3.5 h-3.5 text-rose-500" />}
                                                                {log.attendance.status.replace('_', ' ')}
                                                            </span>
                                                        )}
                                                        {log.attendance?.overtimePay > 0 && <span className="text-emerald-700 font-semibold">OT +₹{log.attendance.overtimePay}</span>}
                                                        {log.attendance?.lateDeduction > 0 && <span className="text-amber-700 font-semibold">Fine -₹{log.attendance.lateDeduction}</span>}
                                                        {log.advance > 0 && <span className="text-rose-700 font-semibold">Adv -₹{log.advance}</span>}
                                                    </div>
                                                </div>
                                            ));
                                        })()}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
