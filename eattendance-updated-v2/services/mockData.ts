import { Role, User, Student, ClassSection, AttendanceStatus, Teacher } from '../types';

export const MOCK_USERS: User[] = [
  { id: '1', name: 'Admin User', email: 'admin@school.com', username: 'admin', password: 'admin123', role: Role.ADMIN, avatar: 'https://picsum.photos/200' },
  // FIXED: ID changed from '2' to 't1' to match the Teacher ID in MOCK_TEACHERS
  { id: 't1', name: 'John Teacher', email: 'teacher@school.com', username: 'john', password: 'password', role: Role.TEACHER, avatar: 'https://picsum.photos/201' },
];

export const MOCK_TEACHERS: Teacher[] = [
  { id: 't1', name: 'John Teacher', email: 'teacher@school.com', username: 'john', role: Role.TEACHER, phone: '1234567890', subjects: ['Math', 'Physics'], assignedClassId: 'c1' },
  { id: 't2', name: 'Sarah Smith', email: 'sarah@school.com', username: 'sarah', role: Role.TEACHER, phone: '0987654321', subjects: ['English', 'History'], assignedClassId: 'c2' },
  { id: 't3', name: 'Mike Johnson', email: 'mike@school.com', username: 'mike', role: Role.TEACHER, phone: '1122334455', subjects: ['Biology', 'Chemistry'], assignedClassId: 'c3' },
];

export const MOCK_CLASSES: ClassSection[] = [
  { id: 'c1', name: 'Class 10-A', teacherId: 't1' },
  { id: 'c2', name: 'Class 10-B', teacherId: 't2' },
  { id: 'c3', name: 'Class 12-Science', teacherId: 't3' },
  // Added requested classes
  { id: 'c11a', name: 'Class 11-A' },
  { id: 'c11b', name: 'Class 11-B' },
  { id: 'c11c', name: 'Class 11-C' },
  { id: 'c11d', name: 'Class 11-D' },
  { id: 'c11e', name: 'Class 11-E' },
  { id: 'c12a', name: 'Class 12-A' },
  { id: 'c12b', name: 'Class 12-B' },
  { id: 'c12c', name: 'Class 12-C' },
  { id: 'c12d', name: 'Class 12-D' },
];

export const MOCK_STUDENTS: Student[] = [
  { id: 's1', rollNo: '101', name: 'Aarav Patel', classId: 'c1', parentPhone: '9876543210', address: '123 Main St', email: 'aarav@example.com' },
  { id: 's2', rollNo: '102', name: 'Vivaan Singh', classId: 'c1', parentPhone: '9876543211', address: '456 Oak Ave', email: 'vivaan@example.com' },
  { id: 's3', rollNo: '103', name: 'Aditya Kumar', classId: 'c1', parentPhone: '9876543212' },
  { id: 's4', rollNo: '104', name: 'Vihaan Gupta', classId: 'c1', parentPhone: '9876543213' },
  { id: 's5', rollNo: '105', name: 'Arjun Sharma', classId: 'c1', parentPhone: '9876543214' },
  { id: 's6', rollNo: '106', name: 'Sai Iyer', classId: 'c2', parentPhone: '9876543215' },
  { id: 's7', rollNo: '107', name: 'Reyansh Reddy', classId: 'c2', parentPhone: '9876543216' },
  { id: 's8', rollNo: '108', name: 'Ayaan Joshi', classId: 'c2', parentPhone: '9876543217' },
];

// Initial attendance data for today
export const MOCK_ATTENDANCE: any[] = [
  { id: 'a1', studentId: 's1', date: new Date().toISOString().split('T')[0], session: 'FN', status: AttendanceStatus.PRESENT, markedBy: 't1' },
  { id: 'a2', studentId: 's2', date: new Date().toISOString().split('T')[0], session: 'FN', status: AttendanceStatus.ABSENT, markedBy: 't1' },
  // Add some history
  { id: 'a3', studentId: 's1', date: '2023-10-01', session: 'FN', status: AttendanceStatus.PRESENT, markedBy: 't1' },
  { id: 'a4', studentId: 's1', date: '2023-10-02', session: 'FN', status: AttendanceStatus.PRESENT, markedBy: 't1' },
  { id: 'a5', studentId: 's1', date: '2023-10-03', session: 'FN', status: AttendanceStatus.ABSENT, markedBy: 't1' },
];