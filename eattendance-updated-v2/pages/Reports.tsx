import React, { useState, useEffect } from 'react';
import { FileText, Download, Printer, Calendar, Users, Filter, Info } from 'lucide-react';
import { api } from '../services/api';
import { ClassSection, Role } from '../types';
import { useAuth } from '../context/AuthContext';

const Reports: React.FC = () => {
  const { user } = useAuth();
  const [exporting, setExporting] = useState<string | null>(null);
  
  // On-Screen Report State
  const [viewMode, setViewMode] = useState<'daily' | 'monthly'>('daily');
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('');
  
  // Date State
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  
  // Month/Year Selection State
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1); // 1-12

  const [reportData, setReportData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Load classes based on role
  useEffect(() => {
    const loadClasses = async () => {
        if (!user) return;
        
        let availableClasses = await api.getClasses();

        if (user.role === Role.TEACHER) {
             const teachers = await api.getTeachers();
             const myProfile = teachers.find(t => t.id === user.id);
             
             if (myProfile && myProfile.assignedClassId) {
                 // Filter to only assigned class
                 availableClasses = availableClasses.filter(c => c.id === myProfile.assignedClassId);
                 // Auto select
                 if (availableClasses.length > 0) {
                     setSelectedClass(availableClasses[0].id);
                 }
             } else {
                 availableClasses = [];
             }
        } else {
            // Admin: Default select first class if available
             if (availableClasses.length > 0) setSelectedClass(availableClasses[0].id);
        }

        setClasses(availableClasses);
    };
    loadClasses();
  }, [user]);

  useEffect(() => {
      fetchReport();
  }, [viewMode, date, selectedYear, selectedMonth, selectedClass]);

  const getMonthString = () => {
      return `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
  };

  const fetchReport = async () => {
      // Logic adjustment: allow daily view to fetch without class only if user is Admin
      if (viewMode === 'monthly' && !selectedClass) return;
      if (viewMode === 'daily' && !selectedClass && user?.role === Role.TEACHER) return;

      setLoading(true);
      try {
          const dateParam = viewMode === 'daily' ? date : getMonthString();
          const data = await api.getReportData(viewMode, dateParam, selectedClass);
          setReportData(data);
      } finally {
          setLoading(false);
      }
  };

  const handleExport = async (type: 'daily' | 'monthly', title: string) => {
    setExporting(title);
    try {
        const dateParam = type === 'daily' ? date : getMonthString();
        const blob = await api.exportReport(type, dateParam, selectedClass);
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${type}_attendance_${dateParam}.csv`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
    } catch (e) {
        console.error("Export failed", e);
        alert("Failed to export report");
    } finally {
        setExporting(null);
    }
  };

  // Helper to generate day columns for month view
  const getDaysInMonth = () => {
      const days = new Date(selectedYear, selectedMonth, 0).getDate();
      return Array.from({ length: days }, (_, i) => i + 1);
  };
  
  const daysColumns = viewMode === 'monthly' ? getDaysInMonth() : [];

  const months = [
      { v: 1, l: 'January' }, { v: 2, l: 'February' }, { v: 3, l: 'March' }, { v: 4, l: 'April' },
      { v: 5, l: 'May' }, { v: 6, l: 'June' }, { v: 7, l: 'July' }, { v: 8, l: 'August' },
      { v: 9, l: 'September' }, { v: 10, l: 'October' }, { v: 11, l: 'November' }, { v: 12, l: 'December' }
  ];
  const years = [currentYear - 1, currentYear, currentYear + 1];

  return (
    <div className="space-y-8 pb-10">
      <div className="flex justify-between items-center">
         <h2 className="text-2xl font-bold text-gray-800">Attendance Reports</h2>
      </div>
      
      {/* Standard Export Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
        {[
            { title: 'Daily Export', type: 'daily', desc: 'Detailed CSV for specific day' }, 
            { title: 'Monthly Export', type: 'monthly', desc: 'Summary CSV for specific month' }
        ].map((item, idx) => (
          <div key={idx} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 bg-indigo-50 rounded-lg flex items-center justify-center text-primary">
                <FileText size={24} />
                </div>
                <button 
                    onClick={() => handleExport(item.type as any, item.title)}
                    disabled={exporting === item.title}
                    className="flex items-center space-x-2 bg-white border border-gray-200 text-gray-700 px-3 py-1.5 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-70"
                >
                    {exporting === item.title ? <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div> : <Download size={16} />}
                    <span>CSV</span>
                </button>
            </div>
            <h3 className="text-lg font-semibold text-gray-800 mb-1">{item.title}</h3>
            <p className="text-sm text-gray-500">{item.desc}</p>
          </div>
        ))}
      </div>

      {/* On-Screen Report Viewer */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
         {/* Tabs & Filters */}
         <div className="p-6 border-b border-gray-100 flex flex-col gap-6">
             <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                 <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
                     <button 
                        onClick={() => setViewMode('daily')}
                        className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${viewMode === 'daily' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
                     >
                         Daily View
                     </button>
                     <button 
                        onClick={() => setViewMode('monthly')}
                        className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${viewMode === 'monthly' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
                     >
                         Monthly View
                     </button>
                 </div>
                 
                 {viewMode === 'monthly' && (
                     <div className="flex items-center gap-2 text-xs text-gray-500 bg-blue-50 px-3 py-2 rounded border border-blue-100">
                        <Info size={14} className="text-blue-500" />
                        <span>P: Present, A: Absent, L: Late, E: Excused</span>
                     </div>
                 )}
             </div>

             <div className="flex flex-wrap gap-4 items-center p-4 bg-gray-50 rounded-lg">
                 <Filter size={20} className="text-gray-400" />
                 
                 {/* Class Filter */}
                 <div className="relative">
                    <select 
                        className={`pl-3 pr-8 py-2 border rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary ${user?.role === Role.TEACHER ? 'cursor-not-allowed opacity-80' : ''}`}
                        value={selectedClass}
                        onChange={(e) => setSelectedClass(e.target.value)}
                        disabled={user?.role === Role.TEACHER}
                    >
                        {user?.role === Role.ADMIN && <option value="">All Classes (Daily only)</option>}
                        {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        {classes.length === 0 && <option value="">No classes found</option>}
                    </select>
                 </div>

                 {viewMode === 'daily' ? (
                     <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-600">Date:</span>
                        <input 
                            type="date" 
                            className="p-2 border rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                        />
                     </div>
                 ) : (
                    <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-600">Month:</span>
                        <div className="flex space-x-2">
                            <select 
                                className="p-2 border rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                value={selectedMonth}
                                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                            >
                                {months.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
                            </select>
                            <select 
                                className="p-2 border rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                value={selectedYear}
                                onChange={(e) => setSelectedYear(Number(e.target.value))}
                            >
                                {years.map(y => <option key={y} value={y}>{y}</option>)}
                            </select>
                        </div>
                     </div>
                 )}
             </div>
         </div>
         
         {/* Table Content */}
         <div className="overflow-x-auto">
             <table className="w-full text-left border-collapse">
                 <thead className="bg-gray-50 border-b">
                     {viewMode === 'daily' ? (
                         <tr>
                             <th className="p-4 text-xs font-semibold text-gray-500 uppercase sticky left-0 bg-gray-50 z-10">Class</th>
                             <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Roll No</th>
                             <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Student Name</th>
                             <th className="p-4 text-xs font-semibold text-gray-500 uppercase text-center">Status (FN)</th>
                             <th className="p-4 text-xs font-semibold text-gray-500 uppercase text-center">Status (AN)</th>
                         </tr>
                     ) : (
                         <tr>
                             <th className="p-4 text-xs font-semibold text-gray-500 uppercase sticky left-0 bg-gray-50 z-10 shadow-sm border-r">Roll No</th>
                             <th className="p-4 text-xs font-semibold text-gray-500 uppercase sticky left-16 bg-gray-50 z-10 shadow-sm border-r min-w-[150px]">Student Name</th>
                             {daysColumns.map(d => (
                                 <th key={d} className="p-2 text-xs font-semibold text-gray-500 uppercase text-center min-w-[50px] border-r">
                                     {d}
                                 </th>
                             ))}
                             <th className="p-4 text-xs font-semibold text-green-700 bg-green-50 uppercase text-center min-w-[80px]">Total P</th>
                             <th className="p-4 text-xs font-semibold text-red-700 bg-red-50 uppercase text-center min-w-[80px]">Total A</th>
                         </tr>
                     )}
                 </thead>
                 <tbody className="divide-y divide-gray-100">
                     {loading ? (
                         <tr><td colSpan={viewMode === 'monthly' ? daysColumns.length + 4 : 5} className="p-8 text-center text-gray-500">Loading data...</td></tr>
                     ) : reportData.length > 0 ? (
                         reportData.map((item, idx) => (
                             viewMode === 'daily' ? (
                                <tr key={idx} className="hover:bg-gray-50">
                                    <td className="p-4 text-sm text-gray-600 sticky left-0 bg-white">{item.className}</td>
                                    <td className="p-4 text-sm text-gray-500 font-mono">{item.rollNo}</td>
                                    <td className="p-4 font-medium text-gray-900">{item.name}</td>
                                    <td className="p-4 text-center">
                                        <span className={`inline-block px-2 py-1 rounded-full text-xs font-bold 
                                            ${item.statusFN === 'PRESENT' ? 'bg-green-100 text-green-800' : 
                                              item.statusFN === 'ABSENT' ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-600'}`}>
                                            {item.statusFN}
                                        </span>
                                    </td>
                                    <td className="p-4 text-center">
                                        <span className={`inline-block px-2 py-1 rounded-full text-xs font-bold 
                                            ${item.statusAN === 'PRESENT' ? 'bg-green-100 text-green-800' : 
                                              item.statusAN === 'ABSENT' ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-600'}`}>
                                            {item.statusAN}
                                        </span>
                                    </td>
                                </tr>
                             ) : (
                                <tr key={idx} className="hover:bg-gray-50">
                                    <td className="p-4 text-sm text-gray-500 font-mono sticky left-0 bg-white z-10 shadow-sm border-r">{item.rollNo}</td>
                                    <td className="p-4 font-medium text-gray-900 sticky left-16 bg-white z-10 shadow-sm border-r">{item.name}</td>
                                    {daysColumns.map(d => {
                                        const dayData = item.days[d];
                                        const fn = dayData?.FN || '-';
                                        const an = dayData?.AN || '-';
                                        
                                        // Color logic
                                        const getColor = (s: string) => {
                                            if (s === 'P') return 'text-green-600';
                                            if (s === 'A') return 'text-red-600';
                                            if (s === 'L') return 'text-yellow-600';
                                            if (s === 'E') return 'text-blue-600';
                                            return 'text-gray-300';
                                        };

                                        return (
                                            <td key={d} className="p-2 text-center border-r text-[10px] font-mono">
                                                <span className={getColor(fn)}>{fn}</span>
                                                <span className="text-gray-300 mx-0.5">/</span>
                                                <span className={getColor(an)}>{an}</span>
                                            </td>
                                        );
                                    })}
                                    <td className="p-4 text-center text-green-700 font-bold bg-green-50">{item.totalPresent}</td>
                                    <td className="p-4 text-center text-red-700 font-bold bg-red-50">{item.totalAbsent}</td>
                                </tr>
                             )
                         ))
                     ) : (
                         <tr><td colSpan={viewMode === 'monthly' ? daysColumns.length + 4 : 5} className="p-8 text-center text-gray-500">No records found for selection.</td></tr>
                     )}
                 </tbody>
             </table>
         </div>
      </div>
    </div>
  );
};

export default Reports;