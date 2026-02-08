import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ClassSection, Student, AttendanceStatus, AttendanceSession, Role } from '../types';
import { Search, Save, Check, X, Clock, CheckSquare, Square, Sun, Moon, CheckCircle2, Lock, FileText, QrCode, Bell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import QRCode from "react-qr-code";

const Attendance: React.FC = () => {
  const { user } = useAuth();
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [session, setSession] = useState<AttendanceSession>('FN');
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<Record<string, AttendanceStatus>>({});
  const [loading, setLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  
  // Modal States
  const [showQRModal, setShowQRModal] = useState(false);
  const [showNotifyModal, setShowNotifyModal] = useState(false);
  const [notifying, setNotifying] = useState(false);

  // Load Classes based on Role
  useEffect(() => {
    const loadClasses = async () => {
        if (!user) return;

        let availableClasses = await api.getClasses();

        if (user.role === Role.TEACHER) {
            // If Teacher, only show assigned class
            const teachers = await api.getTeachers();
            const myProfile = teachers.find(t => t.id === user.id);
            
            if (myProfile && myProfile.assignedClassId) {
                availableClasses = availableClasses.filter(c => c.id === myProfile.assignedClassId);
                // Auto-select the assigned class
                if (availableClasses.length > 0) {
                    setSelectedClass(availableClasses[0].id);
                }
            } else {
                // Teacher with no class assigned
                availableClasses = [];
            }
        }

        setClasses(availableClasses);
    };
    loadClasses();
  }, [user]);

  useEffect(() => {
    if (selectedClass) {
      setLoading(true);
      // Reset selection when class changes
      setSelectedIds(new Set());
      
      Promise.all([
        api.getStudentsByClass(selectedClass),
        api.getAttendance(date, selectedClass, session)
      ]).then(([studentsData, attendanceData]) => {
        setStudents(studentsData);
        
        const attMap: Record<string, AttendanceStatus> = {};
        
        // Load existing records
        attendanceData.forEach(r => {
          attMap[r.studentId] = r.status;
        });
        
        // Default to PRESENT for students without records for the UI
        studentsData.forEach(s => {
          if (!attMap[s.id]) {
            attMap[s.id] = AttendanceStatus.PRESENT; 
          }
        });

        setAttendance(attMap);
        setLoading(false);
      });
    } else {
        setStudents([]);
    }
  }, [selectedClass, date, session]);

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setAttendance(prev => ({ ...prev, [studentId]: status }));
  };

  // Bulk Selection Handlers
  const toggleSelectAll = () => {
    if (selectedIds.size === students.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(students.map(s => s.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const handleBulkStatusChange = (status: AttendanceStatus) => {
    const newAttendance = { ...attendance };
    selectedIds.forEach(id => {
      newAttendance[id] = status;
    });
    setAttendance(newAttendance);
    setSelectedIds(new Set()); // Clear selection after action
  };

  const markAllPresent = () => {
    const newAttendance = { ...attendance };
    students.forEach(s => {
        newAttendance[s.id] = AttendanceStatus.PRESENT;
    });
    setAttendance(newAttendance);
  };

  const handleSave = async () => {
    if (!user) return;
    setIsSaving(true);
    
    const records = Object.entries(attendance).map(([studentId, status]) => ({
      studentId,
      date,
      session,
      status: status as AttendanceStatus,
      markedBy: user.id
    }));

    const success = await api.saveAttendance(records);
    setIsSaving(false);
    
    if (success) {
        if (!navigator.onLine) {
            alert('Attendance saved OFFLINE. It will sync automatically when connection is restored.');
        } else {
            alert('Attendance saved successfully!');
        }
    } else {
        alert('Failed to save attendance.');
    }
  };
  
  const handleBulkNotify = async (type: 'sms' | 'email') => {
      // Find absent students
      const absentStudentIds = Object.keys(attendance).filter(id => attendance[id] === AttendanceStatus.ABSENT);
      if (absentStudentIds.length === 0) {
          alert("No absent students to notify.");
          return;
      }
      
      setNotifying(true);
      try {
          const count = await api.sendBulkNotifications(absentStudentIds, type);
          alert(`Sent ${type.toUpperCase()} notifications to ${count} parents.`);
          setShowNotifyModal(false);
      } catch (e) {
          alert("Failed to send notifications.");
      } finally {
          setNotifying(false);
      }
  };

  const getStatusButtonClass = (studentId: string, targetStatus: AttendanceStatus) => {
    const isSelected = attendance[studentId] === targetStatus;
    const baseClass = "px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-1 border min-w-[36px] justify-center sm:min-w-[90px]";
    
    // Distinct background colors for visual identification as requested
    if (isSelected) {
      switch (targetStatus) {
        case AttendanceStatus.PRESENT: return `${baseClass} bg-green-600 text-white border-green-700 shadow-md ring-1 ring-green-300`;
        case AttendanceStatus.ABSENT: return `${baseClass} bg-red-600 text-white border-red-700 shadow-md ring-1 ring-red-300`;
        case AttendanceStatus.LATE: return `${baseClass} bg-yellow-500 text-white border-yellow-600 shadow-md ring-1 ring-yellow-300`;
        case AttendanceStatus.EXCUSED: return `${baseClass} bg-blue-600 text-white border-blue-700 shadow-md ring-1 ring-blue-300`;
        default: return baseClass;
      }
    } else {
      // Unselected state - use outlines or lighter backgrounds for quick identification
      switch (targetStatus) {
        case AttendanceStatus.PRESENT: return `${baseClass} bg-white text-green-700 border-green-200 hover:bg-green-50`;
        case AttendanceStatus.ABSENT: return `${baseClass} bg-white text-red-700 border-red-200 hover:bg-red-50`;
        case AttendanceStatus.LATE: return `${baseClass} bg-white text-yellow-700 border-yellow-200 hover:bg-yellow-50`;
        case AttendanceStatus.EXCUSED: return `${baseClass} bg-white text-blue-700 border-blue-200 hover:bg-blue-50`;
        default: return `${baseClass} bg-white text-gray-600 border-gray-200`;
      }
    }
  };

  if (user?.role === Role.TEACHER && classes.length === 0) {
      return (
          <div className="flex flex-col items-center justify-center h-96 text-gray-500">
              <Lock size={48} className="mb-4 text-gray-300" />
              <p className="text-lg font-medium">No Class Assigned</p>
              <p className="text-sm">Please contact the administrator to assign a class to your account.</p>
          </div>
      );
  }

  // QR Value
  const qrValue = JSON.stringify({
      classId: selectedClass,
      date: date,
      session: session,
      type: 'attendance_checkin'
  });

  return (
    <div className="space-y-6 pb-24">
      {/* Filters Header */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col xl:flex-row gap-4 items-end xl:items-center justify-between sticky top-0 z-10">
        <div className="flex flex-col md:flex-row gap-4 w-full xl:w-auto">
          <div className="w-full md:w-48">
            <label className="text-xs font-semibold text-gray-500 uppercase">Class</label>
            <select 
              className={`w-full mt-1 p-2 border rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary ${user?.role === Role.TEACHER ? 'cursor-not-allowed opacity-80' : ''}`}
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              disabled={user?.role === Role.TEACHER} // Disable selection for Teachers as it's auto-set
            >
              <option value="">Select Class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="w-full md:w-48">
             <label className="text-xs font-semibold text-gray-500 uppercase">Date</label>
             <input 
              type="date" 
              className="w-full mt-1 p-2 border rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary"
              value={date}
              onChange={(e) => setDate(e.target.value)}
             />
          </div>
          <div className="w-full md:w-auto">
             <label className="text-xs font-semibold text-gray-500 uppercase block mb-1">Session</label>
             <div className="flex bg-gray-100 rounded-lg p-1">
               <button 
                onClick={() => setSession('FN')}
                className={`flex-1 flex items-center justify-center space-x-2 px-4 py-1.5 rounded-md text-sm font-medium transition-all ${session === 'FN' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
               >
                 <Sun size={16} />
                 <span>FN</span>
               </button>
               <button 
                onClick={() => setSession('AN')}
                className={`flex-1 flex items-center justify-center space-x-2 px-4 py-1.5 rounded-md text-sm font-medium transition-all ${session === 'AN' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
               >
                 <Moon size={16} />
                 <span>AN</span>
               </button>
             </div>
          </div>
        </div>
        
        <div className="hidden md:flex items-center space-x-3">
             <button 
                onClick={() => setShowQRModal(true)}
                disabled={!selectedClass}
                className="p-2 text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-all disabled:opacity-50"
                title="Show Class QR"
             >
                <QrCode size={20} />
             </button>
             <button 
                onClick={() => setShowNotifyModal(true)}
                disabled={!selectedClass}
                className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-all disabled:opacity-50"
                title="Notify Absent Students"
             >
                <Bell size={20} />
             </button>
             <div className="h-8 w-px bg-gray-200 mx-2"></div>
             <button 
                onClick={markAllPresent}
                disabled={!selectedClass}
                className="flex items-center space-x-2 text-green-600 bg-green-50 hover:bg-green-100 px-4 py-2 rounded-lg font-medium transition-all disabled:opacity-50"
             >
                <CheckCircle2 size={18} />
                <span>Mark All Present</span>
             </button>
            <button 
              onClick={handleSave}
              disabled={!selectedClass || isSaving}
              className="flex items-center space-x-2 bg-primary hover:bg-indigo-700 text-white px-6 py-2 rounded-lg font-medium transition-all disabled:opacity-50"
            >
              {isSaving ? (
                <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div>
              ) : (
                <Save size={20} />
              )}
              <span>Save</span>
            </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">Loading students...</div>
      ) : !selectedClass ? (
        <div className="text-center py-12 text-gray-400 flex flex-col items-center">
          <Search size={48} className="mb-4 opacity-20" />
          <p>Select a class to mark attendance</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {/* Table Header with Bulk Select */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-gray-50 border-b">
                <tr>
                   <th className="p-4 w-12">
                     <button onClick={toggleSelectAll} className="text-gray-500 hover:text-primary focus:outline-none">
                       {selectedIds.size > 0 && selectedIds.size === students.length ? <CheckSquare size={20} className="text-primary"/> : <Square size={20}/>}
                     </button>
                   </th>
                   <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Roll No</th>
                   <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Name</th>
                   <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-center md:text-left">
                     <span className="hidden md:inline">Mark Status</span>
                     <span className="md:hidden">Status</span>
                   </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {students.map((student) => (
                  <tr key={student.id} className={`hover:bg-gray-50 transition-colors ${selectedIds.has(student.id) ? 'bg-indigo-50' : ''}`}>
                    <td className="p-4">
                      <button onClick={() => toggleSelect(student.id)} className="text-gray-400 hover:text-primary focus:outline-none">
                        {selectedIds.has(student.id) ? <CheckSquare size={20} className="text-primary" /> : <Square size={20} />}
                      </button>
                    </td>
                    <td className="p-4 font-mono text-sm text-gray-600">{student.rollNo}</td>
                    <td className="p-4 font-medium text-gray-900">{student.name}</td>
                    <td className="p-4">
                      <div className="flex items-center justify-center md:justify-start space-x-2">
                         <button 
                           onClick={() => handleStatusChange(student.id, AttendanceStatus.PRESENT)}
                           className={getStatusButtonClass(student.id, AttendanceStatus.PRESENT)}
                           title="Present"
                         >
                           <Check size={16} /> <span className="hidden sm:inline">Present</span>
                         </button>
                         <button 
                           onClick={() => handleStatusChange(student.id, AttendanceStatus.ABSENT)}
                           className={getStatusButtonClass(student.id, AttendanceStatus.ABSENT)}
                           title="Absent"
                         >
                           <X size={16} /> <span className="hidden sm:inline">Absent</span>
                         </button>
                         <button 
                           onClick={() => handleStatusChange(student.id, AttendanceStatus.LATE)}
                           className={getStatusButtonClass(student.id, AttendanceStatus.LATE)}
                           title="Late"
                         >
                           <Clock size={16} /> <span className="hidden sm:inline">Late</span>
                         </button>
                         <button 
                           onClick={() => handleStatusChange(student.id, AttendanceStatus.EXCUSED)}
                           className={getStatusButtonClass(student.id, AttendanceStatus.EXCUSED)}
                           title="Excused"
                         >
                           <FileText size={16} /> <span className="hidden sm:inline">Excused</span>
                         </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Floating Bulk Actions Bar */}
      {selectedIds.size > 0 && (
         <div className="fixed bottom-20 md:bottom-6 left-1/2 transform -translate-x-1/2 bg-white text-gray-800 px-6 py-3 rounded-full shadow-2xl border border-gray-200 flex items-center space-x-4 z-30 animate-in slide-in-from-bottom-5 overflow-x-auto max-w-[90vw]">
            <span className="text-sm font-bold whitespace-nowrap hidden sm:block">{selectedIds.size} Selected</span>
            <div className="h-4 w-px bg-gray-300 hidden sm:block"></div>
            <button onClick={() => handleBulkStatusChange(AttendanceStatus.PRESENT)} className="flex items-center space-x-1 text-green-600 hover:text-green-700 font-medium text-sm">
                <Check size={16} /> <span>Present</span>
            </button>
            <button onClick={() => handleBulkStatusChange(AttendanceStatus.ABSENT)} className="flex items-center space-x-1 text-red-600 hover:text-red-700 font-medium text-sm">
                <X size={16} /> <span>Absent</span>
            </button>
            <button onClick={() => handleBulkStatusChange(AttendanceStatus.LATE)} className="flex items-center space-x-1 text-yellow-600 hover:text-yellow-700 font-medium text-sm">
                <Clock size={16} /> <span>Late</span>
            </button>
            <button onClick={() => handleBulkStatusChange(AttendanceStatus.EXCUSED)} className="flex items-center space-x-1 text-blue-600 hover:text-blue-700 font-medium text-sm">
                <FileText size={16} /> <span>Excused</span>
            </button>
         </div>
      )}

      {/* Mobile Floating Save Button */}
      <button 
        onClick={handleSave}
        disabled={!selectedClass || isSaving}
        className="md:hidden fixed bottom-6 right-6 w-14 h-14 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-300 disabled:opacity-50 z-20"
      >
        {isSaving ? (
          <div className="animate-spin h-6 w-6 border-2 border-white border-t-transparent rounded-full"></div>
        ) : (
          <Save size={24} />
        )}
      </button>

      {/* QR Code Modal */}
      {showQRModal && (
          <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-8 flex flex-col items-center relative">
                  <button 
                    onClick={() => setShowQRModal(false)}
                    className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
                  >
                    <X size={24} />
                  </button>
                  <h3 className="text-xl font-bold mb-2">Class QR Code</h3>
                  <p className="text-gray-500 mb-6 text-sm text-center">Students can scan this code to mark their attendance.</p>
                  
                  <div className="p-4 bg-white border-2 border-gray-100 rounded-xl shadow-inner mb-6">
                     <QRCode value={qrValue} size={200} />
                  </div>
                  
                  <div className="text-center text-xs text-gray-400 font-mono">
                      {classes.find(c => c.id === selectedClass)?.name} • {date} • {session}
                  </div>
              </div>
          </div>
      )}

      {/* Notifications Modal */}
      {showNotifyModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6 relative">
                   <button 
                    onClick={() => setShowNotifyModal(false)}
                    className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
                  >
                    <X size={20} />
                  </button>
                  <h3 className="text-lg font-bold mb-4">Notify Absent Students</h3>
                  <p className="text-sm text-gray-500 mb-6">
                      Send an alert to the parents of all students marked as <span className="font-bold text-red-500">Absent</span> for this session.
                  </p>
                  <div className="grid grid-cols-2 gap-4">
                      <button 
                        onClick={() => handleBulkNotify('sms')}
                        disabled={notifying}
                        className="flex flex-col items-center justify-center p-4 border rounded-lg hover:bg-gray-50 transition-colors"
                      >
                          <Bell size={24} className="text-primary mb-2"/>
                          <span className="font-medium text-sm">Send SMS</span>
                      </button>
                      <button 
                        onClick={() => handleBulkNotify('email')}
                        disabled={notifying}
                        className="flex flex-col items-center justify-center p-4 border rounded-lg hover:bg-gray-50 transition-colors"
                      >
                          <FileText size={24} className="text-secondary mb-2"/>
                          <span className="font-medium text-sm">Send Email</span>
                      </button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default Attendance;