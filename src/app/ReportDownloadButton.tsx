'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Calendar, FileText, X } from 'lucide-react';

export default function ReportDownloadButton() {
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [selectedMonth, setSelectedMonth] = useState<string>(new Date().toISOString().slice(0, 7));

    const openReport = (scope: 'all' | 'month') => {
        setIsOpen(false);
        if (scope === 'all') {
            router.push('/report?scope=all');
        } else {
            router.push(`/report?scope=month&month=${encodeURIComponent(selectedMonth)}`);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={() => setIsOpen(true)}
                className="w-full sm:w-auto justify-center bg-[#E2F898] hover:bg-[#d4ed79] text-[#143d30] px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm flex items-center gap-2 border border-[#b2d952]"
            >
                <Download className="w-4 h-4" />
                <span>Download Full Report</span>
            </button>

            {isOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">Export System Report (PDF)</h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Includes Main Branch & all Contract Showrooms with timestamps.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-gray-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 bg-gray-50">
                            {/* Option 1: Full Report */}
                            <button
                                type="button"
                                onClick={() => openReport('all')}
                                className="w-full text-left bg-white hover:bg-[#E2F898]/25 border border-gray-200 hover:border-[#143d30]/40 rounded-xl p-4 transition-all flex items-start gap-3.5 group"
                            >
                                <div className="h-10 w-10 rounded-xl bg-[#143d30] text-[#E2F898] flex items-center justify-center shrink-0">
                                    <FileText className="w-5 h-5" />
                                </div>
                                <div>
                                    <div className="font-bold text-gray-900 group-hover:text-[#143d30]">
                                        Full System Report (All-Time)
                                    </div>
                                    <div className="text-xs text-gray-500 mt-0.5">
                                        All staff, salary calculations, bills, and attendance logs from day one.
                                    </div>
                                </div>
                            </button>

                            {/* Option 2: Selected Month */}
                            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
                                <div className="flex items-start gap-3.5">
                                    <div className="h-10 w-10 rounded-xl bg-emerald-100 text-[#143d30] flex items-center justify-center shrink-0">
                                        <Calendar className="w-5 h-5" />
                                    </div>
                                    <div className="flex-1">
                                        <div className="font-bold text-gray-900">Monthly Report</div>
                                        <div className="text-xs text-gray-500 mt-0.5">
                                            Choose a specific month for payroll, bills, and attendance.
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 pt-1">
                                    <input
                                        type="month"
                                        value={selectedMonth}
                                        onChange={(e) => setSelectedMonth(e.target.value)}
                                        className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#143d30]/20"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => openReport('month')}
                                        className="bg-[#143d30] hover:bg-[#1a4f3f] text-white px-4 py-2 rounded-xl text-sm font-bold transition-colors shrink-0"
                                    >
                                        Open PDF
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
