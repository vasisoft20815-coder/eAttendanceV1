
export enum Role {
  ADMIN = 'ADMIN',
  TEACHER = 'TEACHER'
}

export interface User {
  id: string;
  name: string;
  email: string;
  username?: string; // Added for login flexibility
  password?: string; // Added for mock auth validation
  role: Role;
  avatar?: string;
}

export interface Teacher {
  id: string;
  name: string;
  email: string;
  username?: string; // Added
  password?: string; // Added for creation
  phone: string;
  role: Role; // Added for role assignment
  subjects: string[]; // List of subjects taught
  assignedClassId?: string; // Class teacher of
}

export interface Student {
  id: string;
  rollNo: string;
  name: string;
  classId: string;
  parentPhone: string;
  email?: string;
  address?: string;
}

export interface ClassSection {
  id: string;
  name: string;
  teacherId?: string; // Class teacher
}

export enum AttendanceStatus {
  PRESENT = 'PRESENT',
  ABSENT = 'ABSENT',
  LATE = 'LATE',
  EXCUSED = 'EXCUSED'
}

export type AttendanceSession = 'FN' | 'AN';

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  session: AttendanceSession; // Added FN/AN
  status: AttendanceStatus;
  markedBy: string;
}

export interface Stats {
  totalStudents: number;
  totalTeachers: number;
  todayAttendance: number; // percentage
  weeklyTrend: { name: string; value: number }[];
}

export interface SubmissionReportItem {
  className: string;
  teacherName: string;
  teacherPhone: string;
  session: string;
  status: 'Marked' | 'Pending';
}

export interface ClassStats {
  classId: string;
  className: string;
  totalStudents: number;
  classTeacher: string;
  
  // FN Stats
  presentFN: number;
  absentFN: number;
  percentageFN: number; // Added
  
  // AN Stats
  presentAN: number;
  absentAN: number;
  percentageAN: number; // Added
  
  percentage: number; // Daily average
}
