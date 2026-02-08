import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Student, AttendanceRecord, AttendanceStatus, Teacher, ClassSection } from '../types';
import { ArrowLeft, Phone, Mail, MapPin, Edit2, User, X, AlertTriangle, CheckCircle, BookOpen, Filter, Calendar, MessageSquare, Send } from 'lucide-react';

const StudentDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  
  // Data State
  const [student, setStudent] = useState<Student | null>(null);
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Edit Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Student>>({});

  // Filter State
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterSession, setFilterSession] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');

  // Alert State
  const [sendingAlert, setSendingAlert] = useState(false);

  const fetchData = () => {
     if (id) {
      setLoading(true);
      Promise.all([
        api.getStudentById(id),
        api.getStudentAttendanceHistory(id),
        api.getTeachers(),
        api.getClasses()
      ]).then(([s, h, t, c]) => {
        if (s) {
            setStudent(s);
            setFormData(s);
        }
        setHistory(h);
        setTeachers(t);
        setClasses(c);
        setLoading(false);
      });
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const handleUpdate = async (e: React.FormEvent) => {
      e.preventDefault();
      if (student && formData) {
          await api.updateStudent({ ...student, ...formData } as Student);
          setIsEditModalOpen(false);
          fetchData(); // Refresh data
      }
  };

  const getTeacherName = (id: string) => {
      const teacher = teachers.find(t => t.id === id);
      return teacher ? teacher.name : `ID: ${id}`;
  };

  const getClassTeacherName = () => {
      if (!student || !classes.length || !teachers.length) return 'Loading...';
      const studentClass = classes.find(c => c.id === student.classId);
      if (!studentClass) return 'Class not found';
      if (!studentClass.teacherId) return 'Not Assigned';
      const teacher = teachers.find(t => t.id === studentClass.teacherId);
      return teacher ? teacher.name : 'Unknown Teacher';
  };

  const handleSendAlert = async (type: 'sms' | 'email') => {
      if (!student) return;
      
      const destination = type === 'sms' ? student.parentPhone : (student.email || 'parent email');
      const method = type === 'sms' ? 'Messaging App' : 'Email Client';
      
      // Explicitly tell the user what will happen
      const confirmSend = window.confirm(`This will open your device's ${method} to send the alert to ${destination}.\n\nYou will need to press "Send" in that app.\n\nContinue?`);
      if (!confirmSend) return;

      setSendingAlert(true);
      try {
          if (type === 'sms') {
            await api.sendLowAttendanceAlert(student.id);
          } else {
            await api.sendEmailAlert(student.id);
          }
      } catch (e) {
          console.error(e);
          alert('Failed to launch alert app.');
      } finally {
          setSendingAlert(false);
      }
  };

  // Filter Logic
  const filteredHistory = history.filter(record => {
      const matchStart = filterStartDate ? record.date >= filterStartDate : true;
      const matchEnd = filterEndDate ? record.date <= filterEndDate : true;
      const matchSession = filterSession ? record.session === filterSession : true;
      const matchStatus = filterStatus ? record.status === filterStatus : true;
      return matchStart && matchEnd && matchSession && matchStatus;
  });

  if (loading) {
    return <div className="flex justify-center items-center h-full">Loading...</div>;
  }

  if (!student) {
    return <div>Student not found</div>;
  }

  // Calculate Percentage (Present OR Late counts as attended)
  const presentCount = history.filter(h => h.status === AttendanceStatus.PRESENT || h.status === AttendanceStatus.LATE).length;
  const totalDays = history.length;
  // Default to 100% if no history yet to avoid showing alert for new students
  const percentage = totalDays > 0 ? Math.round((presentCount / totalDays) * 100) : 100;
  const isEligible = percentage >= 75;

  return (
    <div className="space-y-6 pb-10">
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center text-gray-600 hover:text-primary transition-colors"
      >
        <ArrowLeft size={20} className="mr-2" />
        Back to List
      </button>

      {/* Profile Header */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-primary to-secondary h-32"></div>
        <div className="px-6 pb-6 relative">
          <div className="flex flex-col md:flex-row items-start md:items-end -mt-16 mb-6">
             <div className="w-32 h-32 bg-white rounded-full p-2 shadow-lg z-10">
               <div className="w-full h-full bg-gray-100 rounded-full flex items-center justify-center text-gray-400 overflow-hidden">
                  <User size={50} />
               </div>
             </div>
             <div className="mt-4 md:mt-0 md:ml-6 flex-1 pt-2">
               <div className="flex items-center gap-3">
                   <h1 className="text-3xl font-bold text-gray-900">{student.name}</h1>
                   {isEligible ? (
                        <span className="bg-green-100 text-green-800 text-xs font-bold px-2 py-1 rounded-full border border-green-200 inline-flex items-center">
                            <CheckCircle size={12} className="mr-1"/> Eligible
                        </span>
                    ) : (
                        <span className="bg-red-100 text-red-800 text-xs font-bold px-2 py-1 rounded-full border border-red-200 inline-flex items-center">
                            <AlertTriangle size={12} className="mr-1"/> Not Eligible
                        </span>
                    )}
               </div>
               <div className="flex flex-wrap gap-4 mt-2 text-sm">
                   <span className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full font-medium font-mono">
                       Roll No: {student.rollNo}
                   </span>
                   <span className="flex items-center text-gray-600 bg-blue-50 px-3 py-1 rounded-full">
                       <BookOpen size={14} className="mr-2 text-blue-500" />
                       Class Teacher: <span className="font-semibold ml-1">{getClassTeacherName()}</span>
                   </span>
               </div>
             </div>
             <button 
               onClick={() => setIsEditModalOpen(true)}
               className="mt-4 md:mt-0 flex items-center px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 shadow-sm transition-colors"
             >
               <Edit2 size={16} className="mr-2" />
               Edit Profile
             </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-gray-50">
             <div className="flex items-center text-gray-600">
                <div className="p-2 bg-green-50 rounded-lg mr-3 text-green-600">
                    <Phone size={18} />
                </div>
                <div>
                    <p className="text-xs text-gray-400 font-medium uppercase">Parent Phone</p>
                    <p className="font-medium">{student.parentPhone}</p>
                </div>
             </div>
             <div className="flex items-center text-gray-600">
                <div className="p-2 bg-blue-50 rounded-lg mr-3 text-blue-600">
                    <Mail size={18} />
                </div>
                <div>
                    <p className="text-xs text-gray-400 font-medium uppercase">Email</p>
                    <p className="font-medium">{student.email || 'N/A'}</p>
                </div>
             </div>
             <div className="flex items-center text-gray-600">
                <div className="p-2 bg-orange-50 rounded-lg mr-3 text-orange-600">
                    <MapPin size={18} />
                </div>
                <div>
                    <p className="text-xs text-gray-400 font-medium uppercase">Address</p>
                    <p className="font-medium truncate max-w-[200px]" title={student.address}>{student.address || 'N/A'}</p>
                </div>
             </div>
          </div>
        </div>
      </div>

      {/* Low Attendance Alert Banner */}
      {!isEligible && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 animate-in fade-in slide-in-from-top-4">
              <div className="flex items-start gap-4">
                  <div className="p-2 bg-red-100 rounded-lg text-red-600">
                      <AlertTriangle size={24} />
                  </div>
                  <div>
                      <h3 className="font-bold text-red-800 text-lg">Low Attendance Alert</h3>
                      <p className="text-red-600 text-sm mt-1">
                          {student.name}'s attendance is <strong>{percentage}%</strong>, which is below the mandatory 75% threshold. Action is recommended.
                      </p>
                  </div>
              </div>
              <div className="flex gap-2 w-full md:w-auto">
                  <button 
                      type="button"
                      onClick={() => handleSendAlert('sms')}
                      disabled={sendingAlert}
                      className="flex-1 md:flex-none flex items-center justify-center bg-red-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-red-700 transition-colors shadow-sm disabled:opacity-70 disabled:cursor-not-allowed whitespace-nowrap text-sm"
                  >
                        <MessageSquare size={16} className="mr-2" />
                        SMS Parent
                  </button>
                  <button 
                      type="button"
                      onClick={() => handleSendAlert('email')}
                      disabled={sendingAlert}
                      className="flex-1 md:flex-none flex items-center justify-center bg-white border border-red-200 text-red-700 px-4 py-2 rounded-lg font-medium hover:bg-red-50 transition-colors shadow-sm disabled:opacity-70 disabled:cursor-not-allowed whitespace-nowrap text-sm"
                  >
                        <Send size={16} className="mr-2" />
                        Email
                  </button>
              </div>
          </div>
      )}

      {/* Attendance Stats & Eligibility */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-between">
           <h3 className="text-sm font-medium text-gray-500 mb-2">Attendance Rate</h3>
           <div className="flex items-baseline">
             <span className={`text-4xl font-bold ${percentage < 75 ? 'text-red-500' : 'text-primary'}`}>{percentage}%</span>
             <span className="text-sm text-gray-400 ml-2">Overall</span>
           </div>
           <div className="w-full bg-gray-100 rounded-full h-1.5 mt-3">
               <div className={`h-1.5 rounded-full ${percentage < 75 ? 'bg-red-500' : 'bg-primary'}`} style={{width: `${percentage}%`}}></div>
           </div>
        </div>
        
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-between">
           <div className="flex justify-between items-start">
             <div>
                <h3 className="text-sm font-medium text-gray-500">Days Present</h3>
                <span className="text-3xl font-bold text-green-600">{presentCount}</span>
             </div>
             <div className="p-2 bg-green-50 rounded-lg text-green-600">
                 <CheckCircle size={20} />
             </div>
           </div>
           <p className="text-xs text-gray-400 mt-2">Total active sessions attended (inc. Late)</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-between">
           <div className="flex justify-between items-start">
             <div>
                <h3 className="text-sm font-medium text-gray-500">Days Absent</h3>
                <span className="text-3xl font-bold text-red-600">{totalDays - presentCount}</span>
             </div>
             <div className="p-2 bg-red-50 rounded-lg text-red-600">
                 <X size={20} />
             </div>
           </div>
           <p className="text-xs text-gray-400 mt-2">Missed sessions</p>
        </div>

        <div className={`p-6 rounded-xl shadow-sm border flex flex-col justify-between relative overflow-hidden ${isEligible ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
            <div>
                <h3 className={`text-sm font-medium mb-1 ${isEligible ? 'text-green-800' : 'text-red-800'}`}>Eligibility Status</h3>
                <div className="flex items-center mt-2">
                    {isEligible ? (
                        <span className="bg-green-100 text-green-800 text-sm font-bold px-3 py-1 rounded-full border border-green-200 inline-flex items-center">
                            <CheckCircle size={14} className="mr-1.5"/> Eligible
                        </span>
                    ) : (
                        <span className="bg-red-100 text-red-800 text-sm font-bold px-3 py-1 rounded-full border border-red-200 inline-flex items-center">
                            <AlertTriangle size={14} className="mr-1.5"/> Not Eligible
                        </span>
                    )}
                </div>
            </div>
            <p className={`text-xs mt-3 ${isEligible ? 'text-green-700' : 'text-red-700'}`}>
                {isEligible ? 'Student meets the 75% attendance criteria.' : 'Attendance is below the 75% mandatory threshold.'}
            </p>
        </div>
      </div>

      {/* Attendance History with Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100">
        <div className="p-5 border-b border-gray-100 flex flex-col lg:flex-row justify-between lg:items-center gap-4">
          <h3 className="font-bold text-gray-800 flex items-center">
              <Calendar size={20} className="mr-2 text-primary"/> Attendance History
          </h3>
          
          {/* Filters Bar */}
          <div className="flex flex-wrap gap-2 items-center">
              <div className="flex items-center gap-2 bg-gray-50 p-1 rounded-lg border border-gray-200">
                  <span className="text-xs font-semibold text-gray-500 pl-2 uppercase hidden sm:inline">Date:</span>
                  <input 
                    type="date" 
                    className="bg-white border border-gray-200 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                    value={filterStartDate}
                    onChange={(e) => setFilterStartDate(e.target.value)}
                    placeholder="Start"
                  />
                  <span className="text-gray-400">-</span>
                  <input 
                    type="date" 
                    className="bg-white border border-gray-200 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                    value={filterEndDate}
                    onChange={(e) => setFilterEndDate(e.target.value)}
                  />
              </div>

              <select 
                  className="bg-white border border-gray-200 rounded px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  value={filterSession}
                  onChange={(e) => setFilterSession(e.target.value)}
              >
                  <option value="">All Sessions</option>
                  <option value="FN">FN</option>
                  <option value="AN">AN</option>
              </select>

              <select 
                  className="bg-white border border-gray-200 rounded px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
              >
                  <option value="">All Statuses</option>
                  <option value={AttendanceStatus.PRESENT}>Present</option>
                  <option value={AttendanceStatus.ABSENT}>Absent</option>
                  <option value={AttendanceStatus.LATE}>Late</option>
                  <option value={AttendanceStatus.EXCUSED}>Excused</option>
              </select>
              
              {(filterStartDate || filterEndDate || filterSession || filterStatus) && (
                  <button 
                    onClick={() => {
                        setFilterStartDate(''); setFilterEndDate(''); setFilterSession(''); setFilterStatus('');
                    }}
                    className="text-xs text-red-500 hover:text-red-700 font-medium px-2"
                  >
                      Clear
                  </button>
              )}
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Date</th>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Session</th>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Status</th>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Marked By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredHistory.length > 0 ? (
                  filteredHistory.map((record) => (
                    <tr key={record.id} className="hover:bg-gray-50">
                      <td className="p-4 text-sm font-medium text-gray-900">{record.date}</td>
                      <td className="p-4 text-sm text-gray-600">{record.session}</td>
                      <td className="p-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          record.status === AttendanceStatus.PRESENT ? 'bg-green-100 text-green-800 border-green-200' :
                          record.status === AttendanceStatus.ABSENT ? 'bg-red-100 text-red-800 border-red-200' : 
                          record.status === AttendanceStatus.LATE ? 'bg-yellow-100 text-yellow-800 border-yellow-200' :
                          'bg-blue-100 text-blue-800 border-blue-200'
                        }`}>
                          {record.status}
                        </span>
                      </td>
                      <td className="p-4 text-sm text-gray-500">
                          <span className="flex items-center">
                              <User size={14} className="mr-1.5 text-gray-400"/>
                              {getTeacherName(record.markedBy)}
                          </span>
                      </td>
                    </tr>
                  ))
              ) : (
                <tr>
                    <td colSpan={4} className="p-8 text-center text-gray-500">
                        <Filter size={32} className="mx-auto mb-2 text-gray-300"/>
                        <p>No attendance records match your filters.</p>
                    </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto relative">
             <button 
                onClick={() => setIsEditModalOpen(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
             >
                <X size={20} />
             </button>
            <h3 className="text-lg font-bold mb-4">Edit Student Details</h3>
            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input 
                  required type="text" className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-primary focus:outline-none"
                  value={formData.name || ''} 
                  onChange={e => setFormData({...formData, name: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Roll No</label>
                <input 
                  required type="text" className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-primary focus:outline-none"
                  value={formData.rollNo || ''} 
                  onChange={e => setFormData({...formData, rollNo: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Parent Phone</label>
                <input 
                  required type="text" className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-primary focus:outline-none"
                  value={formData.parentPhone || ''} 
                  onChange={e => setFormData({...formData, parentPhone: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input 
                  type="email" className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-primary focus:outline-none"
                  value={formData.email || ''} 
                  onChange={e => setFormData({...formData, email: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
                <textarea 
                  className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-primary focus:outline-none" rows={3}
                  value={formData.address || ''} 
                  onChange={e => setFormData({...formData, address: e.target.value})}
                />
              </div>
              
              <div className="flex justify-end space-x-3 mt-6 pt-4 border-t">
                <button type="button" onClick={() => setIsEditModalOpen(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
                <button type="submit" className="flex items-center px-4 py-2 bg-primary text-white rounded-lg hover:bg-indigo-700">
                    <CheckCircle size={16} className="mr-2"/> Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDetails;