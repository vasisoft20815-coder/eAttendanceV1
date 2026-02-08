import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { api } from '../services/api';
import { Stats, Role, SubmissionReportItem, AttendanceSession, ClassSection, ClassStats, AttendanceStatus, Student, AttendanceRecord } from '../types';
import { Users, UserCheck, Calendar, TrendingUp, AlertCircle, Sun, Moon, BookOpen, AlertTriangle, User, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  
  // Admin State
  const [submissionDate, setSubmissionDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [submissionSession, setSubmissionSession] = useState<AttendanceSession>('FN');
  const [submissionReport, setSubmissionReport] = useState<SubmissionReportItem[]>([]);
  const [classStats, setClassStats] = useState<ClassStats[]>([]);
  const [loadingSubmission, setLoadingSubmission] = useState(false);

  // Teacher State
  const [teacherClass, setTeacherClass] = useState<ClassSection | null>(null);
  const [fnStatus, setFnStatus] = useState<'Marked' | 'Pending'>('Pending');
  const [anStatus, setAnStatus] = useState<'Marked' | 'Pending'>('Pending');
  const [teacherStudentCount, setTeacherStudentCount] = useState<number>(0);
  const [teacherClassAvg, setTeacherClassAvg] = useState<number>(0);
  const [teacherFnPerc, setTeacherFnPerc] = useState<number>(0);
  const [teacherAnPerc, setTeacherAnPerc] = useState<number>(0);
  const [atRiskStudents, setAtRiskStudents] = useState<{id: string, name: string, percentage: number}[]>([]);
  
  // New State for Teacher Student List
  const [teacherStudents, setTeacherStudents] = useState<Student[]>([]);
  const [todayRecords, setTodayRecords] = useState<{FN: AttendanceRecord[], AN: AttendanceRecord[]}>({ FN: [], AN: [] });

  useEffect(() => {
    // Shared Stats (still needed for some generic data if any)
    const fetchStats = async () => {
      const data = await api.getDashboardStats();
      setStats(data);
    };
    fetchStats();
  }, []);

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];

    // Admin Only Logic
    if (user?.role === Role.ADMIN) {
        const fetchData = async () => {
            setLoadingSubmission(true);
            try {
                const report = await api.getSubmissionReport(submissionDate, submissionSession);
                setSubmissionReport(report);
                const cStats = await api.getClassStats(submissionDate);
                setClassStats(cStats);
            } finally {
                setLoadingSubmission(false);
            }
        };
        fetchData();
    } 
    // Teacher Only Logic
    else if (user?.role === Role.TEACHER) {
        const loadTeacherData = async () => {
            const teachers = await api.getTeachers();
            const myself = teachers.find(t => t.id === user.id);
            if (myself && myself.assignedClassId) {
                const classes = await api.getClasses();
                const myClass = classes.find(c => c.id === myself.assignedClassId);
                setTeacherClass(myClass || null);
                
                // 1. Get Class Specific Student Count
                const classStudents = await api.getStudentsByClass(myself.assignedClassId);
                setTeacherStudentCount(classStudents.length);
                setTeacherStudents(classStudents);

                // 2. Check submission status
                const reportFN = await api.getSubmissionReport(today, 'FN');
                const myStatusFN = reportFN.find(r => r.className === myClass?.name);
                setFnStatus(myStatusFN?.status || 'Pending');

                const reportAN = await api.getSubmissionReport(today, 'AN');
                const myStatusAN = reportAN.find(r => r.className === myClass?.name);
                setAnStatus(myStatusAN?.status || 'Pending');

                // 3. Calculate Class Specific Average for Today and Get Records
                if (classStudents.length > 0) {
                    const recordsFN = await api.getAttendance(today, myself.assignedClassId, 'FN');
                    const recordsAN = await api.getAttendance(today, myself.assignedClassId, 'AN');
                    
                    setTodayRecords({ FN: recordsFN, AN: recordsAN });

                    let fnP = 0;
                    let anP = 0;

                    // Calc FN %
                    if (recordsFN.length > 0) {
                        const present = recordsFN.filter(r => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.LATE).length;
                        fnP = Math.round((present / classStudents.length) * 100);
                        setTeacherFnPerc(fnP);
                    } else {
                        setTeacherFnPerc(0);
                    }

                    // Calc AN %
                    if (recordsAN.length > 0) {
                        const present = recordsAN.filter(r => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.LATE).length;
                        anP = Math.round((present / classStudents.length) * 100);
                        setTeacherAnPerc(anP);
                    } else {
                         setTeacherAnPerc(0);
                    }

                    // Daily Avg
                    if (recordsFN.length > 0 && recordsAN.length > 0) {
                         setTeacherClassAvg(Math.round((fnP + anP) / 2));
                    } else if (recordsFN.length > 0) {
                         setTeacherClassAvg(fnP);
                    } else {
                         setTeacherClassAvg(0);
                    }
                } else {
                    setTeacherClassAvg(0);
                    setTeacherFnPerc(0);
                    setTeacherAnPerc(0);
                    setTodayRecords({ FN: [], AN: [] });
                }

                // 4. Get At Risk Students
                const risks = await api.getAtRiskStudents(myself.assignedClassId);
                setAtRiskStudents(risks);
            }
        };
        loadTeacherData();
    }
  }, [submissionDate, submissionSession, user]);

  if (!stats) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Helper for Status Badge
  const StatusBadge = ({ status }: { status?: AttendanceStatus }) => {
      if (!status) return <span className="text-gray-400 text-xs italic">Not Marked</span>;
      
      switch(status) {
          case AttendanceStatus.PRESENT:
              return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-green-100 text-green-800"><CheckCircle2 size={12} className="mr-1"/> P</span>;
          case AttendanceStatus.ABSENT:
              return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-red-100 text-red-800"><XCircle size={12} className="mr-1"/> A</span>;
          case AttendanceStatus.LATE:
              return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-yellow-100 text-yellow-800"><Clock size={12} className="mr-1"/> L</span>;
          case AttendanceStatus.EXCUSED:
              return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-blue-100 text-blue-800">E</span>;
          default:
              return null;
      }
  };

  // --- TEACHER DASHBOARD VIEW ---
  if (user?.role === Role.TEACHER) {
      return (
          <div className="space-y-6 pb-10">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold text-gray-800">Hello, {user.name}</h1>
                <span className="text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-full hidden sm:inline-block">
                    {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </span>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Class Assignment Card */}
                <div className="bg-gradient-to-br from-primary to-indigo-700 p-6 rounded-xl shadow-lg text-white relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-20">
                        <BookOpen size={100} className="text-white"/>
                    </div>
                    <h3 className="text-indigo-200 font-medium mb-2 uppercase tracking-wider text-xs">Assigned Class</h3>
                    {teacherClass ? (
                        <div>
                            <p className="text-4xl font-bold mb-1">{teacherClass.name}</p>
                            <div className="flex items-center mt-4 bg-white/20 w-fit px-3 py-1.5 rounded-lg backdrop-blur-sm">
                                <Users size={18} className="mr-2"/>
                                <span className="font-semibold">{teacherStudentCount} Students</span>
                            </div>
                        </div>
                    ) : (
                        <p className="text-lg text-indigo-200 italic">No class assigned yet.</p>
                    )}
                </div>

                {/* Today's Attendance Actions */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-between">
                    <h3 className="text-gray-500 font-medium mb-4">Action Required</h3>
                    <div className="flex gap-4 mb-4">
                        <div className={`flex-1 p-3 rounded-lg border flex flex-col items-center justify-center text-center ${fnStatus === 'Marked' ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                            <div className="flex items-center gap-1 mb-1 text-xs uppercase font-bold text-gray-500">
                                <Sun size={12}/> FN Session
                            </div>
                            <span className={`text-lg font-bold ${fnStatus === 'Marked' ? 'text-green-700' : 'text-red-700'}`}>
                                {fnStatus}
                            </span>
                        </div>
                        <div className={`flex-1 p-3 rounded-lg border flex flex-col items-center justify-center text-center ${anStatus === 'Marked' ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                            <div className="flex items-center gap-1 mb-1 text-xs uppercase font-bold text-gray-500">
                                <Moon size={12}/> AN Session
                            </div>
                            <span className={`text-lg font-bold ${anStatus === 'Marked' ? 'text-green-700' : 'text-red-700'}`}>
                                {anStatus}
                            </span>
                        </div>
                    </div>
                    <Link to="/attendance" className="w-full text-center bg-primary text-white px-4 py-3 rounded-lg text-sm font-medium hover:bg-indigo-700 shadow-md transition-all">
                        Mark Attendance Now
                    </Link>
                </div>
            </div>

            {/* Daily Stats Detail */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                 <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
                     <div>
                         <p className="text-xs text-gray-500 uppercase font-semibold">Average (Today)</p>
                         <h4 className="text-2xl font-bold text-gray-800">{teacherClassAvg}%</h4>
                     </div>
                     <div className="p-2 bg-purple-50 rounded-lg text-purple-600"><TrendingUp size={24}/></div>
                 </div>
                 <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
                     <div>
                         <p className="text-xs text-gray-500 uppercase font-semibold">FN Attendance</p>
                         <h4 className="text-2xl font-bold text-gray-800">{teacherFnPerc}%</h4>
                     </div>
                     <div className="p-2 bg-orange-50 rounded-lg text-orange-600"><Sun size={24}/></div>
                 </div>
                 <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
                     <div>
                         <p className="text-xs text-gray-500 uppercase font-semibold">AN Attendance</p>
                         <h4 className="text-2xl font-bold text-gray-800">{teacherAnPerc}%</h4>
                     </div>
                     <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><Moon size={24}/></div>
                 </div>
            </div>

            {/* Student List with Status (New Requirement) */}
            {teacherStudents.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                        <h3 className="font-bold text-gray-800 flex items-center gap-2">
                             <Users size={18} className="text-primary"/> Today's Student Status
                        </h3>
                    </div>
                    <div className="overflow-x-auto max-h-96">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-gray-50 sticky top-0 z-10 border-b">
                                <tr>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Roll No</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Name</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase text-center">FN Status</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase text-center">AN Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {teacherStudents.map(student => {
                                    const statusFN = todayRecords.FN.find(r => r.studentId === student.id)?.status;
                                    const statusAN = todayRecords.AN.find(r => r.studentId === student.id)?.status;
                                    return (
                                        <tr key={student.id} className="hover:bg-gray-50">
                                            <td className="p-3 text-sm font-mono text-gray-500">{student.rollNo}</td>
                                            <td className="p-3 text-sm font-medium text-gray-900">{student.name}</td>
                                            <td className="p-3 text-center">
                                                <StatusBadge status={statusFN} />
                                            </td>
                                            <td className="p-3 text-center">
                                                <StatusBadge status={statusAN} />
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* At Risk Students Card */}
            {atRiskStudents.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-5 border-b border-gray-100 bg-red-50 flex items-center justify-between">
                         <h3 className="font-bold text-red-800 flex items-center gap-2">
                             <AlertTriangle size={20} className="text-red-600"/> Low Attendance Alert
                         </h3>
                         <span className="text-xs font-semibold bg-red-200 text-red-800 px-2 py-1 rounded">
                             Below 75%
                         </span>
                    </div>
                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {atRiskStudents.map(student => (
                            <div 
                                key={student.id} 
                                className="flex items-center justify-between p-3 border border-red-100 bg-white rounded-lg hover:shadow-sm cursor-pointer transition-all"
                                onClick={() => navigate(`/students/${student.id}`)}
                            >
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-xs font-bold">
                                        {student.name.charAt(0)}
                                    </div>
                                    <span className="font-medium text-gray-800">{student.name}</span>
                                </div>
                                <span className="text-sm font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full border border-red-100">
                                    {student.percentage}%
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
          </div>
      );
  }

  // --- ADMIN DASHBOARD VIEW ---
  return (
    <div className="space-y-6 pb-10">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={<Users />} title="Total Students" value={stats.totalStudents.toString()} color="bg-blue-50 text-blue-600" />
        <StatCard icon={<UserCheck />} title="Today's Attendance" value={`${stats.todayAttendance}%`} color="bg-green-50 text-green-600" />
        <StatCard icon={<Calendar />} title="Total Teachers" value={stats.totalTeachers.toString()} color="bg-purple-50 text-purple-600" />
        <StatCard icon={<TrendingUp />} title="Weekly Avg" value="84%" color="bg-orange-50 text-orange-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-1 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Weekly Attendance Trend</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.weeklyTrend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip 
                   contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                   cursor={{ fill: '#f3f4f6' }}
                />
                <Bar dataKey="value" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Class-wise Statistics Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between flex-wrap gap-4">
            <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                <Users size={20} className="text-primary"/>
                Class-wise Statistics
            </h3>
            <input 
                type="date" 
                className="p-2 border rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary text-sm"
                value={submissionDate}
                onChange={(e) => setSubmissionDate(e.target.value)}
             />
        </div>
        <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
                 <thead className="bg-gray-50 border-b">
                     <tr>
                         <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Class</th>
                         <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Total</th>
                         <th className="p-4 text-xs font-semibold text-green-600 uppercase">P (FN)</th>
                         <th className="p-4 text-xs font-semibold text-red-600 uppercase">A (FN)</th>
                         <th className="p-4 text-xs font-semibold text-gray-700 uppercase bg-gray-50">FN %</th>
                         <th className="p-4 text-xs font-semibold text-green-600 uppercase">P (AN)</th>
                         <th className="p-4 text-xs font-semibold text-red-600 uppercase">A (AN)</th>
                         <th className="p-4 text-xs font-semibold text-gray-700 uppercase bg-gray-50">AN %</th>
                         <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Teacher</th>
                         <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Avg %</th>
                     </tr>
                 </thead>
                 <tbody className="divide-y divide-gray-100">
                    {classStats.length > 0 ? (
                        classStats.map((stat) => (
                            <tr key={stat.classId} className="hover:bg-gray-50 text-sm">
                                <td className="p-4 font-bold text-gray-800">{stat.className}</td>
                                <td className="p-4 text-gray-600">{stat.totalStudents}</td>
                                
                                <td className="p-4 text-green-700 bg-green-50 font-medium border-l border-green-100">{stat.presentFN}</td>
                                <td className="p-4 text-red-700 bg-red-50 font-medium border-r border-red-100">{stat.absentFN}</td>
                                <td className="p-4 font-bold text-gray-700 bg-gray-50">{stat.percentageFN}%</td>
                                
                                <td className="p-4 text-green-700 bg-green-50 font-medium border-l border-green-100">{stat.presentAN}</td>
                                <td className="p-4 text-red-700 bg-red-50 font-medium border-r border-red-100">{stat.absentAN}</td>
                                <td className="p-4 font-bold text-gray-700 bg-gray-50">{stat.percentageAN}%</td>
                                
                                <td className="p-4 text-gray-600">{stat.classTeacher}</td>
                                <td className="p-4">
                                    <div className="flex items-center">
                                        <div className="w-12 bg-gray-200 rounded-full h-1.5 mr-2">
                                            <div className="bg-primary h-1.5 rounded-full" style={{ width: `${stat.percentage}%` }}></div>
                                        </div>
                                        <span className="text-xs font-bold text-gray-700">{stat.percentage}%</span>
                                    </div>
                                </td>
                            </tr>
                        ))
                    ) : (
                        <tr><td colSpan={10} className="p-8 text-center text-gray-500">No data available.</td></tr>
                    )}
                 </tbody>
            </table>
        </div>
      </div>

      {/* Mark Submission Status - Admin Only */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
         <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
             <div>
                 <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                     <AlertCircle size={20} className="text-orange-500"/>
                     Mark Submission Status
                 </h3>
                 <p className="text-sm text-gray-500">Monitor which teachers have pending attendance.</p>
             </div>
             
             <div className="flex bg-gray-100 rounded-lg p-1">
               <button 
                onClick={() => setSubmissionSession('FN')}
                className={`flex items-center space-x-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${submissionSession === 'FN' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
               >
                 <Sun size={14} /> <span>FN</span>
               </button>
               <button 
                onClick={() => setSubmissionSession('AN')}
                className={`flex items-center space-x-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${submissionSession === 'AN' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
               >
                 <Moon size={14} /> <span>AN</span>
               </button>
             </div>
         </div>

         <div className="overflow-x-auto">
             <table className="w-full text-left border-collapse">
                 <thead className="bg-gray-50 border-b">
                     <tr>
                         <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Class</th>
                         <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Teacher</th>
                         <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Phone</th>
                         <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Session</th>
                         <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Status</th>
                     </tr>
                 </thead>
                 <tbody className="divide-y divide-gray-100">
                     {loadingSubmission ? (
                         <tr><td colSpan={5} className="p-8 text-center text-gray-500">Loading status...</td></tr>
                     ) : submissionReport.length > 0 ? (
                         submissionReport.map((item, index) => (
                             <tr key={index} className="hover:bg-gray-50">
                                 <td className="p-4 font-medium text-gray-800">{item.className}</td>
                                 <td className="p-4 text-gray-600">{item.teacherName}</td>
                                 <td className="p-4 text-gray-500 font-mono text-sm">{item.teacherPhone}</td>
                                 <td className="p-4 text-gray-500">{item.session}</td>
                                 <td className="p-4">
                                     {item.status === 'Marked' ? (
                                         <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                             Marked
                                         </span>
                                     ) : (
                                         <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 animate-pulse">
                                             Pending
                                         </span>
                                     )}
                                 </td>
                             </tr>
                         ))
                     ) : (
                         <tr><td colSpan={5} className="p-8 text-center text-gray-500">No data available or no classes assigned.</td></tr>
                     )}
                 </tbody>
             </table>
         </div>
      </div>
    </div>
  );
};

const StatCard = ({ icon, title, value, color }: { icon: React.ReactNode, title: string, value: string, color: string }) => (
  <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-between">
    <div className={`p-3 w-fit rounded-lg ${color} mb-3`}>
      {React.cloneElement(icon as React.ReactElement, { size: 24 })}
    </div>
    <div>
      <p className="text-sm text-gray-500 font-medium">{title}</p>
      <h4 className="text-2xl font-bold text-gray-800">{value}</h4>
    </div>
  </div>
);

export default Dashboard;