import { User, Student, ClassSection, AttendanceRecord, Stats, Role, AttendanceStatus, Teacher, AttendanceSession, SubmissionReportItem, ClassStats } from '../types';
import { MOCK_USERS as SEED_USERS, MOCK_CLASSES as SEED_CLASSES, MOCK_STUDENTS as SEED_STUDENTS, MOCK_ATTENDANCE as SEED_ATTENDANCE, MOCK_TEACHERS as SEED_TEACHERS } from './mockData';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const OFFLINE_STORAGE_KEY = 'eAttendance_offline_queue';

// --- PERSISTENCE LAYER ---
// Initialize data from LocalStorage if available, otherwise use Seed Data
let _users: User[] = JSON.parse(localStorage.getItem('eAttendance_users') || 'null') || [...SEED_USERS];
let _teachers: Teacher[] = JSON.parse(localStorage.getItem('eAttendance_teachers') || 'null') || [...SEED_TEACHERS];
let _classes: ClassSection[] = JSON.parse(localStorage.getItem('eAttendance_classes') || 'null') || [...SEED_CLASSES];
let _students: Student[] = JSON.parse(localStorage.getItem('eAttendance_students') || 'null') || [...SEED_STUDENTS];
let _attendance: AttendanceRecord[] = JSON.parse(localStorage.getItem('eAttendance_attendance') || 'null') || [...SEED_ATTENDANCE];

// Helper to save state
const saveData = () => {
    localStorage.setItem('eAttendance_users', JSON.stringify(_users));
    localStorage.setItem('eAttendance_teachers', JSON.stringify(_teachers));
    localStorage.setItem('eAttendance_classes', JSON.stringify(_classes));
    localStorage.setItem('eAttendance_students', JSON.stringify(_students));
    localStorage.setItem('eAttendance_attendance', JSON.stringify(_attendance));
};

export const api = {
  login: async (identifier: string, password: string): Promise<User> => {
    await delay(500); // Simulate network
    // Allow login by email or username
    const user = _users.find(u => u.email === identifier || u.username === identifier);
    
    // Check password matches stored password
    if (user && user.password === password) {
      return user;
    }
    throw new Error('Invalid credentials');
  },

  // --- User Profile Management ---
  updateUserProfile: async (userId: string, data: Partial<User & { phone?: string }>): Promise<User> => {
    await delay(400);
    const userIndex = _users.findIndex(u => u.id === userId);
    if (userIndex === -1) throw new Error("User not found");

    // Update User Login Record
    _users[userIndex] = { ..._users[userIndex], ...data };

    // If user is a teacher, update teacher record too
    if (_users[userIndex].role === Role.TEACHER) {
        const teacherIndex = _teachers.findIndex(t => t.id === userId);
        if (teacherIndex !== -1) {
            _teachers[teacherIndex] = { 
                ..._teachers[teacherIndex], 
                name: data.name || _teachers[teacherIndex].name,
                email: data.email || _teachers[teacherIndex].email,
                phone: data.phone || _teachers[teacherIndex].phone
            };
        }
    }
    saveData();
    return _users[userIndex];
  },

  changePassword: async (userId: string, newPassword: string): Promise<boolean> => {
    await delay(500);
    const user = _users.find(u => u.id === userId);
    if (user) {
        user.password = newPassword;
        saveData();
        return true;
    }
    return false;
  },

  // --- Classes ---
  getClasses: async (): Promise<ClassSection[]> => {
    await delay(300);
    return [..._classes];
  },

  addClass: async (cls: Omit<ClassSection, 'id'>): Promise<ClassSection> => {
    await delay(400);
    const newClass = { ...cls, id: 'c_' + Date.now() };
    _classes.push(newClass);

    // Sync Teacher if assigned
    if (newClass.teacherId) {
        const teacher = _teachers.find(t => t.id === newClass.teacherId);
        if (teacher) {
            if (teacher.assignedClassId) {
                const oldClass = _classes.find(c => c.id === teacher.assignedClassId);
                if (oldClass) oldClass.teacherId = undefined;
            }
            teacher.assignedClassId = newClass.id;
        }
    }
    saveData();
    return newClass;
  },

  updateClass: async (cls: ClassSection): Promise<ClassSection> => {
    await delay(400);
    const index = _classes.findIndex(c => c.id === cls.id);
    if (index !== -1) {
        const oldClass = _classes[index];
        
        // If teacher assignment changed
        if (oldClass.teacherId !== cls.teacherId) {
            // Unassign old teacher
            if (oldClass.teacherId) {
                const oldTeacher = _teachers.find(t => t.id === oldClass.teacherId);
                if (oldTeacher) oldTeacher.assignedClassId = undefined;
            }
            // Assign new teacher
            if (cls.teacherId) {
                const newTeacher = _teachers.find(t => t.id === cls.teacherId);
                if (newTeacher) {
                    if (newTeacher.assignedClassId && newTeacher.assignedClassId !== cls.id) {
                        const prevClass = _classes.find(c => c.id === newTeacher.assignedClassId);
                        if (prevClass) prevClass.teacherId = undefined;
                    }
                    newTeacher.assignedClassId = cls.id;
                }
            }
        }
        _classes[index] = cls;
        saveData();
    }
    return cls;
  },

  deleteClass: async (id: string): Promise<boolean> => {
    await delay(400);
    const index = _classes.findIndex(c => c.id === id);
    if (index !== -1) {
      const cls = _classes[index];
      // Clear teacher assignment
      if (cls.teacherId) {
          const teacher = _teachers.find(t => t.id === cls.teacherId);
          if (teacher) teacher.assignedClassId = undefined;
      }
      _classes.splice(index, 1);
      saveData();
      return true;
    }
    return false;
  },

  // --- Teachers ---
  getTeachers: async (): Promise<Teacher[]> => {
    await delay(300);
    return [..._teachers];
  },

  getTeacherById: async (id: string): Promise<Teacher | undefined> => {
    await delay(200);
    return _teachers.find(t => t.id === id);
  },

  addTeacher: async (teacher: Omit<Teacher, 'id'>): Promise<Teacher> => {
    await delay(400);
    const newTeacher = { ...teacher, id: 't_' + Date.now() };
    _teachers.push(newTeacher);

    // Sync Class if assigned
    if (newTeacher.assignedClassId) {
        const cls = _classes.find(c => c.id === newTeacher.assignedClassId);
        if (cls) {
            if (cls.teacherId) {
                const prevTeacher = _teachers.find(t => t.id === cls.teacherId);
                if (prevTeacher) prevTeacher.assignedClassId = undefined;
            }
            cls.teacherId = newTeacher.id;
        }
    }

    // AUTOMATICALLY CREATE A USER FOR LOGIN
    if (teacher.email) {
      _users.push({
        id: newTeacher.id,
        name: teacher.name,
        email: teacher.email,
        username: teacher.username || teacher.email.split('@')[0],
        password: teacher.password || 'password',
        role: teacher.role || Role.TEACHER,
        avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(teacher.name)}&background=random`
      });
    }

    saveData();
    return newTeacher;
  },

  bulkAddTeachers: async (teachersData: any[]): Promise<{success: number, errors: string[]}> => {
    await delay(1000);
    let successCount = 0;
    const errors: string[] = [];

    for (let i = 0; i < teachersData.length; i++) {
        const row = teachersData[i];
        if (!row.Name || !row.Email || !row.Phone) {
            errors.push(`Row ${i + 1}: Missing required fields`);
            continue;
        }

        const id = 't_' + Date.now() + '_' + i;
        
        let assignedClassId = '';
        if (row.AssignedClass) {
            const cls = _classes.find(c => c.name.toLowerCase() === row.AssignedClass.toString().trim().toLowerCase());
            if (cls) {
                assignedClassId = cls.id;
            } else {
                errors.push(`Row ${i + 1}: Class "${row.AssignedClass}" not found.`);
            }
        }

        const newTeacher: Teacher = {
            id,
            name: row.Name,
            email: row.Email,
            phone: row.Phone.toString(),
            username: row.Username || row.Email.split('@')[0],
            password: row.Password || 'password123',
            role: (row.Role && row.Role.toUpperCase() === 'ADMIN') ? Role.ADMIN : Role.TEACHER,
            subjects: row.Subjects ? row.Subjects.toString().split(',').map((s: string) => s.trim()) : [],
            assignedClassId: assignedClassId
        };

        _teachers.push(newTeacher);

        if (assignedClassId) {
            const cls = _classes.find(c => c.id === assignedClassId);
            if (cls) {
                 if (cls.teacherId) {
                     const prevTeacher = _teachers.find(t => t.id === cls.teacherId);
                     if (prevTeacher) prevTeacher.assignedClassId = undefined;
                 }
                 cls.teacherId = id;
            }
        }

        _users.push({
            id: id,
            name: newTeacher.name,
            email: newTeacher.email,
            username: newTeacher.username,
            password: newTeacher.password,
            role: newTeacher.role,
            avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(newTeacher.name)}&background=random`
        });

        successCount++;
    }
    saveData();
    return { success: successCount, errors };
  },

  updateTeacher: async (teacher: Teacher): Promise<Teacher> => {
    await delay(400);
    const index = _teachers.findIndex(t => t.id === teacher.id);
    if (index !== -1) {
        const oldTeacher = _teachers[index];

        if (oldTeacher.assignedClassId !== teacher.assignedClassId) {
            if (oldTeacher.assignedClassId) {
                const oldClass = _classes.find(c => c.id === oldTeacher.assignedClassId);
                if (oldClass) oldClass.teacherId = undefined;
            }
            if (teacher.assignedClassId) {
                const newClass = _classes.find(c => c.id === teacher.assignedClassId);
                if (newClass) {
                    if (newClass.teacherId) {
                        const prevTeacher = _teachers.find(t => t.id === newClass.teacherId);
                        if (prevTeacher) prevTeacher.assignedClassId = undefined;
                    }
                    newClass.teacherId = teacher.id;
                }
            }
        }

        _teachers[index] = teacher;
    }
    
    const userIndex = _users.findIndex(u => u.id === teacher.id);
    if (userIndex !== -1) {
      const updatedUser = {
        ..._users[userIndex],
        name: teacher.name,
        email: teacher.email,
        username: teacher.username || _users[userIndex].username,
        role: teacher.role
      };
      if (teacher.password) updatedUser.password = teacher.password;
      _users[userIndex] = updatedUser;
    }

    saveData();
    return teacher;
  },

  deleteTeacher: async (id: string): Promise<boolean> => {
    await delay(400);
    const index = _teachers.findIndex(t => t.id === id);
    if (index !== -1) {
      const teacher = _teachers[index];
      // Clear class assignment
      if (teacher.assignedClassId) {
          const cls = _classes.find(c => c.id === teacher.assignedClassId);
          if (cls) cls.teacherId = undefined;
      }
      
      _teachers.splice(index, 1);
      
      // Remove user access
      const userIndex = _users.findIndex(u => u.id === id);
      if (userIndex !== -1) _users.splice(userIndex, 1);
      
      saveData();
      return true;
    }
    return false;
  },

  // --- Students ---
  getStudentsByClass: async (classId: string): Promise<Student[]> => {
    await delay(300);
    return _students.filter(s => s.classId === classId);
  },

  getAllStudents: async (): Promise<Student[]> => {
    await delay(300);
    return [..._students];
  },

  getStudentById: async (id: string): Promise<Student | undefined> => {
    await delay(300);
    return _students.find(s => s.id === id);
  },

  addStudent: async (student: Omit<Student, 'id'>): Promise<Student> => {
    await delay(400);
    const newStudent = { ...student, id: 's_' + Date.now() };
    _students.push(newStudent);
    saveData();
    return newStudent;
  },

  bulkAddStudents: async (studentsData: any[]): Promise<{success: number, errors: string[]}> => {
    await delay(1000);
    let successCount = 0;
    const errors: string[] = [];

    for (let i = 0; i < studentsData.length; i++) {
        const row = studentsData[i];
        if (!row.Name || !row.RollNo || !row.ParentPhone) {
            errors.push(`Row ${i + 1}: Missing required fields`);
            continue;
        }

        let classId = '';
        if (row.Class) {
            const cls = _classes.find(c => c.name.toLowerCase() === row.Class.toString().trim().toLowerCase());
            if (cls) {
                classId = cls.id;
            } else {
                errors.push(`Row ${i + 1}: Class "${row.Class}" not found.`);
                continue; 
            }
        } else {
            errors.push(`Row ${i + 1}: Class name missing.`);
            continue;
        }

        const id = 's_' + Date.now() + '_' + i;
        const newStudent: Student = {
            id,
            name: row.Name,
            rollNo: row.RollNo.toString(),
            classId: classId,
            parentPhone: row.ParentPhone.toString(),
            email: row.Email || '',
            address: row.Address || ''
        };

        _students.push(newStudent);
        successCount++;
    }
    saveData();
    return { success: successCount, errors };
  },

  updateStudent: async (student: Student): Promise<Student> => {
    await delay(400);
    const index = _students.findIndex(s => s.id === student.id);
    if (index !== -1) _students[index] = student;
    saveData();
    return student;
  },

  deleteStudent: async (id: string): Promise<boolean> => {
    await delay(400);
    const index = _students.findIndex(s => s.id === id);
    if (index !== -1) {
      _students.splice(index, 1);
      // Clean up attendance records for this student
      for (let i = _attendance.length - 1; i >= 0; i--) {
        if (_attendance[i].studentId === id) {
           _attendance.splice(i, 1);
        }
      }
      saveData();
      return true;
    }
    return false;
  },

  // --- Attendance ---
  getAttendance: async (date: string, classId: string, session: AttendanceSession): Promise<AttendanceRecord[]> => {
    await delay(400);
    const studentsInClass = _students.filter(s => s.classId === classId).map(s => s.id);
    return _attendance.filter(a => 
      a.date === date && 
      a.session === session && 
      studentsInClass.includes(a.studentId)
    ) as AttendanceRecord[];
  },

  getStudentAttendanceHistory: async (studentId: string): Promise<AttendanceRecord[]> => {
    await delay(300);
    return _attendance.filter(a => a.studentId === studentId) as AttendanceRecord[];
  },

  // OFFLINE SYNC LOGIC
  syncPendingData: async (): Promise<number> => {
      const pendingData = localStorage.getItem(OFFLINE_STORAGE_KEY);
      if (!pendingData) return 0;

      try {
          const records: Omit<AttendanceRecord, 'id'>[] = JSON.parse(pendingData);
          if (records.length === 0) return 0;
          
          await delay(1000); // Simulate network sync
          
          // Process records
          records.forEach(r => {
            const existingIndex = _attendance.findIndex(a => 
                a.studentId === r.studentId && 
                a.date === r.date && 
                a.session === r.session
            );
            if (existingIndex >= 0) {
                _attendance[existingIndex] = { ..._attendance[existingIndex], status: r.status };
            } else {
                _attendance.push({ ...r, id: Math.random().toString(36).substr(2, 9) });
            }
          });

          // Clear offline storage
          localStorage.removeItem(OFFLINE_STORAGE_KEY);
          saveData();
          return records.length;
      } catch (e) {
          console.error("Sync failed", e);
          return 0;
      }
  },

  saveAttendance: async (records: Omit<AttendanceRecord, 'id'>[]): Promise<boolean> => {
    if (!navigator.onLine) {
        try {
            const existing = JSON.parse(localStorage.getItem(OFFLINE_STORAGE_KEY) || '[]');
            const updated = [...existing, ...records];
            localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify(updated));
            return true;
        } catch (e) {
            console.error("Offline save failed", e);
            return false;
        }
    }

    await delay(600);
    records.forEach(r => {
        const existingIndex = _attendance.findIndex(a => 
            a.studentId === r.studentId && 
            a.date === r.date && 
            a.session === r.session
        );
        if (existingIndex >= 0) {
            _attendance[existingIndex] = { ..._attendance[existingIndex], status: r.status };
        } else {
            _attendance.push({ ...r, id: Math.random().toString(36).substr(2, 9) });
        }
    });
    saveData();
    return true;
  },

  getSubmissionReport: async (date: string, session: AttendanceSession): Promise<SubmissionReportItem[]> => {
    await delay(600);
    const report: SubmissionReportItem[] = [];

    for (const cls of _classes) {
        const teacher = _teachers.find(t => t.id === cls.teacherId);
        
        const studentsInClass = _students.filter(s => s.classId === cls.id);
        if (studentsInClass.length === 0) continue; 

        const hasRecords = _attendance.some(a => 
            a.date === date && 
            a.session === session && 
            studentsInClass.some(s => s.id === a.studentId)
        );

        report.push({
            className: cls.name,
            teacherName: teacher ? teacher.name : 'Unassigned',
            teacherPhone: teacher ? teacher.phone : '-',
            session: session,
            status: hasRecords ? 'Marked' : 'Pending'
        });
    }
    return report;
  },

  // --- Stats & Reports ---
  getDashboardStats: async (): Promise<Stats> => {
    await delay(500);
    return {
      totalStudents: _students.length,
      totalTeachers: _teachers.length,
      todayAttendance: 85,
      weeklyTrend: [
        { name: 'Mon', value: 82 },
        { name: 'Tue', value: 88 },
        { name: 'Wed', value: 85 },
        { name: 'Thu', value: 90 },
        { name: 'Fri', value: 87 },
      ]
    };
  },

  getClassStats: async (date: string): Promise<ClassStats[]> => {
    await delay(600);
    const stats: ClassStats[] = [];

    for (const cls of _classes) {
      const students = _students.filter(s => s.classId === cls.id);
      const totalStudents = students.length;
      
      const teacher = _teachers.find(t => t.id === cls.teacherId);

      // FN Stats
      const recordsFN = _attendance.filter(a => 
        a.date === date && 
        a.session === 'FN' &&
        students.some(s => s.id === a.studentId)
      );
      const presentFN = recordsFN.filter(a => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE).length;
      const absentFN = recordsFN.filter(a => a.status === AttendanceStatus.ABSENT).length;
      const percentageFN = totalStudents > 0 ? Math.round((presentFN / totalStudents) * 100) : 0;

      // AN Stats
      const recordsAN = _attendance.filter(a => 
        a.date === date && 
        a.session === 'AN' &&
        students.some(s => s.id === a.studentId)
      );
      const presentAN = recordsAN.filter(a => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE).length;
      const absentAN = recordsAN.filter(a => a.status === AttendanceStatus.ABSENT).length;
      const percentageAN = totalStudents > 0 ? Math.round((presentAN / totalStudents) * 100) : 0;
      
      let percentage = 0;
      if (totalStudents > 0) {
          if (recordsAN.length > 0) {
             percentage = Math.round((percentageFN + percentageAN) / 2);
          } else {
             percentage = percentageFN;
          }
      }

      stats.push({
        classId: cls.id,
        className: cls.name,
        totalStudents,
        classTeacher: teacher ? teacher.name : 'Unassigned',
        presentFN,
        absentFN,
        percentageFN,
        presentAN,
        absentAN,
        percentageAN,
        percentage
      });
    }
    return stats;
  },

  getAtRiskStudents: async (classId: string, threshold: number = 75): Promise<{id: string, name: string, percentage: number}[]> => {
    await delay(500);
    const students = _students.filter(s => s.classId === classId);
    const atRisk: {id: string, name: string, percentage: number}[] = [];
    
    for (const s of students) {
        const records = _attendance.filter(a => a.studentId === s.id);
        const total = records.length;
        if (total === 0) continue;
        
        const present = records.filter(r => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.LATE).length;
        const percentage = Math.round((present / total) * 100);
        
        if (percentage < threshold) {
            atRisk.push({ id: s.id, name: s.name, percentage });
        }
    }
    return atRisk.sort((a, b) => a.percentage - b.percentage);
  },

  sendLowAttendanceAlert: async (studentId: string): Promise<boolean> => {
    await delay(500);
    const student = _students.find(s => s.id === studentId);
    if (!student) throw new Error("Student not found");
    
    const phone = student.parentPhone.replace(/[^0-9+]/g, '');
    const message = `Dear Parent, ${student.name}'s attendance is currently below 75%. Please meet the class teacher.`;
    
    if (typeof window !== 'undefined') {
        const ua = navigator.userAgent.toLowerCase(); 
        const isIOS = /iphone|ipad|ipod/.test(ua);
        const separator = isIOS ? '&' : '?';
        const smsUrl = `sms:${phone}${separator}body=${encodeURIComponent(message)}`;
        
        const link = document.createElement('a');
        link.href = smsUrl;
        link.target = '_self';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
    return true;
  },
  
  sendEmailAlert: async (studentId: string): Promise<boolean> => {
      await delay(500);
      const student = _students.find(s => s.id === studentId);
      if (!student) throw new Error("Student not found");
      
      const subject = `Important: Low Attendance for ${student.name}`;
      const body = `Dear Parent,\n\nThis is to inform you that your ward ${student.name}'s attendance is currently low. Please contact the school administration.\n\nRegards,\nSchool Admin`;
      
      if (typeof window !== 'undefined') {
          const email = student.email || '';
          const mailUrl = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
          
          const link = document.createElement('a');
          link.href = mailUrl;
          link.target = '_self';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
      }
      return true;
  },

  sendBulkNotifications: async (studentIds: string[], type: 'sms' | 'email'): Promise<number> => {
      await delay(1200);
      return studentIds.length;
  },

  getReportData: async (type: 'daily' | 'monthly', dateOrMonth: string, classId?: string): Promise<any[]> => {
      await delay(500);
      
      if (type === 'daily') {
          const result = [];
          let relevantStudents = [..._students];
          if (classId) relevantStudents = relevantStudents.filter(s => s.classId === classId);
          relevantStudents.sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, {numeric: true}));

          for (const s of relevantStudents) {
              const cls = _classes.find(c => c.id === s.classId);
              const recFN = _attendance.find(a => a.studentId === s.id && a.date === dateOrMonth && a.session === 'FN');
              const recAN = _attendance.find(a => a.studentId === s.id && a.date === dateOrMonth && a.session === 'AN');
              
              result.push({
                  id: s.id,
                  rollNo: s.rollNo,
                  name: s.name,
                  className: cls?.name || 'Unknown',
                  statusFN: recFN?.status || 'Not Marked',
                  statusAN: recAN?.status || 'Not Marked'
              });
          }
          return result;
      } else {
          if (!classId) return []; 
          let relevantStudents = _students.filter(s => s.classId === classId);
          relevantStudents.sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, {numeric: true}));
          
          const result = [];
          const [year, month] = dateOrMonth.split('-').map(Number);
          const daysInMonth = new Date(year, month, 0).getDate();

          for (const s of relevantStudents) {
              const cls = _classes.find(c => c.id === s.classId);
              const studentRow: any = {
                  id: s.id,
                  rollNo: s.rollNo,
                  name: s.name,
                  className: cls?.name || 'Unknown',
                  days: {},
                  totalPresent: 0,
                  totalAbsent: 0
              };
              
              const monthRecords = _attendance.filter(a => a.studentId === s.id && a.date.startsWith(dateOrMonth));

              for (let d = 1; d <= daysInMonth; d++) {
                  const dayStr = `${dateOrMonth}-${String(d).padStart(2, '0')}`;
                  const recFN = monthRecords.find(r => r.date === dayStr && r.session === 'FN');
                  const recAN = monthRecords.find(r => r.date === dayStr && r.session === 'AN');

                  const sFN = recFN ? (recFN.status === AttendanceStatus.LATE ? 'L' : (recFN.status === AttendanceStatus.EXCUSED ? 'E' : recFN.status.charAt(0))) : '-';
                  const sAN = recAN ? (recAN.status === AttendanceStatus.LATE ? 'L' : (recAN.status === AttendanceStatus.EXCUSED ? 'E' : recAN.status.charAt(0))) : '-';

                  studentRow.days[d] = { FN: sFN, AN: sAN };
                  
                  if (recFN) {
                      if (recFN.status === AttendanceStatus.ABSENT) studentRow.totalAbsent++;
                      else studentRow.totalPresent++;
                  }
                  if (recAN) {
                      if (recAN.status === AttendanceStatus.ABSENT) studentRow.totalAbsent++;
                      else studentRow.totalPresent++;
                  }
              }
              result.push(studentRow);
          }
          return result;
      }
  },

  exportReport: async (type: 'daily' | 'monthly', dateOrMonth: string, classId?: string): Promise<Blob> => {
    await delay(1000);
    const data = await api.getReportData(type, dateOrMonth, classId);
    
    let csvContent = '';
    if (type === 'daily') {
        const headers = ['Class', 'Roll No', 'Name', 'Status FN', 'Status AN'];
        csvContent = headers.join(',') + '\n';
        data.forEach(row => {
            csvContent += `"${row.className}","${row.rollNo}","${row.name}","${row.statusFN}","${row.statusAN}"\n`;
        });
    } else {
        const [y, m] = dateOrMonth.split('-').map(Number);
        const daysInMonth = new Date(y, m, 0).getDate();
        const daysHeader = Array.from({length: daysInMonth}, (_, i) => `${i+1} (FN/AN)`).join(',');
        csvContent = `Class,Roll No,Name,${daysHeader},Total Present,Total Absent,Percentage\n`;
        data.forEach(row => {
            const daysData = [];
            for (let d = 1; d <= daysInMonth; d++) {
                const day = row.days[d] || { FN: '-', AN: '-' };
                daysData.push(`"${day.FN}/${day.AN}"`);
            }
            const totalSessions = (row.totalPresent + row.totalAbsent);
            const percentage = totalSessions > 0 ? Math.round((row.totalPresent / totalSessions) * 100) + '%' : '0%';
            csvContent += `"${row.className}","${row.rollNo}","${row.name}",${daysData.join(',')},${row.totalPresent},${row.totalAbsent},${percentage}\n`;
        });
    }
    return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  }
};