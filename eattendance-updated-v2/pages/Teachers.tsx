import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { Teacher, ClassSection, Role } from '../types';
import { Search, Plus, Trash2, Edit, Phone, Mail, BookOpen, Key, User, Filter, Shield, Save, Upload, AlertTriangle, X } from 'lucide-react';

const Teachers: React.FC = () => {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState(''); 
  
  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [teacherToDelete, setTeacherToDelete] = useState<Teacher | null>(null);
  
  // Import States
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importStep, setImportStep] = useState<'input' | 'preview'>('input');
  const [importText, setImportText] = useState('');
  const [parsedData, setParsedData] = useState<any[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState<Partial<Teacher>>({
    name: '', email: '', username: '', password: '', phone: '', subjects: [], assignedClassId: '', role: Role.TEACHER
  });
  
  // Replaces text input with ID selection
  const [selectedClassId, setSelectedClassId] = useState('');

  const fetchTeachers = async () => {
    const data = await api.getTeachers();
    setTeachers(data);
  };

  useEffect(() => {
    fetchTeachers();
    api.getClasses().then(setClasses);
  }, []);

  const initiateDelete = (teacher: Teacher, e: React.MouseEvent) => {
    e.stopPropagation();
    setTeacherToDelete(teacher);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!teacherToDelete) return;
    setIsSubmitting(true);
    
    try {
      // 1. Optimistic Update: Remove from UI immediately
      setTeachers(prev => prev.filter(t => t.id !== teacherToDelete.id));

      // 2. Perform API Deletion
      await api.deleteTeacher(teacherToDelete.id);

      // 3. Background Sync
      const updatedClasses = await api.getClasses();
      setClasses(updatedClasses);
      const serverData = await api.getTeachers();
      setTeachers(serverData);
    } catch (error) {
      console.error("Delete failed", error);
      alert("Failed to delete teacher. Please try again.");
      fetchTeachers(); // Revert on error
    } finally {
      setIsSubmitting(false);
      setIsDeleteModalOpen(false);
      setTeacherToDelete(null);
    }
  };

  const openModal = (teacher?: Teacher) => {
    setIsSubmitting(false);
    if (teacher) {
      setEditingTeacher(teacher);
      setFormData({ ...teacher, password: '' });
      setSelectedClassId(teacher.assignedClassId || '');
    } else {
      setEditingTeacher(null);
      setFormData({ 
          name: '', email: '', username: '', password: '', phone: '', 
          subjects: [], assignedClassId: '', role: Role.TEACHER 
      });
      setSelectedClassId('');
    }
    setIsModalOpen(true);
  };

  const validateForm = (): boolean => {
    if (!formData.name?.trim()) {
        alert("Name is required."); return false;
    }
    
    // Strict Email Regex
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email || !emailRegex.test(formData.email)) {
        alert("Please enter a valid email address."); return false;
    }

    // Phone Validation (at least 10 digits)
    const phoneClean = formData.phone?.replace(/\D/g, '') || '';
    if (phoneClean.length < 10) {
        alert("Please enter a valid phone number (at least 10 digits)."); return false;
    }

    if (!editingTeacher && !formData.password) {
        alert("Password is required for new teachers."); return false;
    }
    return true;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setIsSubmitting(true);

    try {
        // Warn if reassigning a class that is already assigned to someone else
        if (selectedClassId) {
            const cls = classes.find(c => c.id === selectedClassId);
            // If class has a teacher, and that teacher is NOT the one we are currently editing
            if (cls && cls.teacherId && cls.teacherId !== editingTeacher?.id) {
                const currentTeacher = teachers.find(t => t.id === cls.teacherId);
                const confirmReassign = window.confirm(
                    `Class "${cls.name}" is currently assigned to ${currentTeacher?.name || 'another teacher'}.\n\n` +
                    `Do you want to reassign it to ${formData.name}?`
                );
                if (!confirmReassign) {
                    setIsSubmitting(false);
                    return;
                }
            }
        }

        const cleanSubjects = formData.subjects 
            ? formData.subjects.filter(s => s && s.trim().length > 0) 
            : [];

        const payload = { 
            ...formData, 
            name: formData.name || 'Unknown',
            email: formData.email || '',
            phone: formData.phone || '',
            subjects: cleanSubjects,
            assignedClassId: selectedClassId 
        };

        if (editingTeacher && editingTeacher.id) {
            await api.updateTeacher({ ...editingTeacher, ...payload } as Teacher);
        } else {
            await api.addTeacher(payload as Teacher);
        }
        
        setIsModalOpen(false);
        setSearchTerm(''); 
        setClassFilter(''); 
        fetchTeachers();
        // Refresh classes to update assignment indicators
        api.getClasses().then(setClasses);
    } catch (error) {
        console.error("Failed to save teacher:", error);
        alert("An error occurred. Please check console.");
    } finally {
        setIsSubmitting(false);
    }
  };

  // --- Bulk Import Logic ---
  const openImportModal = () => {
      setImportStep('input');
      setImportText('');
      setParsedData([]);
      setIsImportModalOpen(true);
  };

  const downloadSampleCSV = () => {
    const csvContent = "Name,Email,Phone,Username,Password,Role,Class,Subject\nJohn Doe,john@school.com,9876543210,john,pass123,Teacher,Class 10-A,Math";
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", "teacher_import_template.csv");
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        const text = event.target?.result;
        if (typeof text === 'string') {
            setImportText(text);
            parseData(text);
        }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const parseData = (csvTextInput?: string) => {
      const textToParse = csvTextInput || importText;

      if (!textToParse.trim()) {
          alert("File appears to be empty.");
          return;
      }

      const rows = textToParse.trim().split(/\r?\n/);
      if (rows.length < 2) {
          alert("Please provide at least a header row and one data row.");
          return;
      }

      // Detect Delimiter
      const headerRow = rows[0];
      const tabCount = (headerRow.match(/\t/g) || []).length;
      const commaCount = (headerRow.match(/,/g) || []).length;
      const delimiter = tabCount >= commaCount ? '\t' : ',';

      const rawHeaders = headerRow.split(delimiter).map(h => h.trim().replace(/^"|"$/g, ''));
      
      // Analyze Headers
      const headers = rawHeaders.map((h, i) => ({
          index: i,
          raw: h,
          normalized: h.toLowerCase().replace(/[^a-z0-9]/g, '')
      }));

      // Find column indices
      const getIndex = (keywords: string[]) => headers.find(h => keywords.includes(h.normalized))?.index;

      const nameIdx = getIndex(['name', 'fullname', 'teachername', 'staffname']);
      const emailIdx = getIndex(['email', 'emailid', 'mail']);
      const phoneIdx = getIndex(['phone', 'mobile', 'contact', 'cell', 'phonenumber']);
      const userIdx = getIndex(['username', 'login', 'userid', 'loginid']);
      const passIdx = getIndex(['password', 'pass', 'pwd']);
      const roleIdx = getIndex(['role', 'type', 'systemrole']);
      const classIdx = getIndex(['class', 'classname', 'assignedclass', 'grade']);
      const subjectIdx = getIndex(['subject', 'subjects', 'dept']);

      if (nameIdx === undefined) {
          alert(`Error: Could not find a 'Name' column in headers. Found: [${rawHeaders.join(', ')}]`);
          return;
      }

      const results = [];
      for (let i = 1; i < rows.length; i++) {
          if (!rows[i].trim()) continue;
          const cols = rows[i].split(delimiter).map(c => c.trim().replace(/^"|"$/g, ''));
          
          const rowData: any = {
              Name: cols[nameIdx] || '',
              Email: emailIdx !== undefined ? cols[emailIdx] : '',
              Phone: phoneIdx !== undefined ? cols[phoneIdx] : '',
              Username: userIdx !== undefined ? cols[userIdx] : '',
              Password: passIdx !== undefined ? cols[passIdx] : '',
              Role: roleIdx !== undefined ? cols[roleIdx] : '',
              AssignedClass: classIdx !== undefined ? cols[classIdx] : '',
              Subjects: subjectIdx !== undefined ? cols[subjectIdx] : ''
          };

          validateRow(rowData);
          results.push(rowData);
      }

      if (results.length === 0) {
          alert("No data rows found.");
          return;
      }

      setParsedData(results);
      setImportStep('preview');
  };

  const validateRow = (row: any) => {
    const errors = [];
    if (!row.Name) errors.push('Name missing');
    if (!row.Email) errors.push('Email missing');
    if (!row.Phone) errors.push('Phone missing');
    row._errors = errors;
  };

  const updateImportRow = (index: number, field: string, value: string) => {
    const newData = [...parsedData];
    newData[index] = { ...newData[index], [field]: value };
    validateRow(newData[index]);
    setParsedData(newData);
  };

  const submitBulkImport = async () => {
      const validRows = parsedData.filter(r => r._errors.length === 0);
      if (validRows.length === 0) {
          alert("No valid rows to import.");
          return;
      }

      setIsSubmitting(true);
      try {
          const result = await api.bulkAddTeachers(validRows);
          alert(`Successfully added ${result.success} teachers.`);
          setIsImportModalOpen(false);
          fetchTeachers();
          api.getClasses().then(setClasses);
      } catch (e) {
          console.error(e);
          alert("Import failed. See console.");
      } finally {
          setIsSubmitting(false);
      }
  };

  const filteredTeachers = teachers.filter(t => {
    const matchesSearch = 
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.username && t.username.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesClass = classFilter ? t.assignedClassId === classFilter : true;

    return matchesSearch && matchesClass;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h2 className="text-2xl font-bold text-gray-800">Teacher Management</h2>
        
        <div className="flex flex-wrap gap-2">
            <button 
                onClick={openImportModal}
                className="flex items-center space-x-2 bg-green-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
            >
                <Upload size={18} />
                <span className="hidden sm:inline">Import Excel</span>
            </button>
            <button 
                onClick={() => openModal()}
                className="flex items-center space-x-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
            >
                <Plus size={18} />
                <span>Add Teacher</span>
            </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
          <input 
            type="text" 
            placeholder="Search by name, email or username..." 
            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="relative md:w-64">
           <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
           <select
             className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary appearance-none bg-white"
             value={classFilter}
             onChange={(e) => setClassFilter(e.target.value)}
           >
             <option value="">All Classes</option>
             {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
           </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTeachers.map((teacher) => (
          <div key={teacher.id} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-indigo-50 rounded-full flex items-center justify-center text-primary font-bold text-lg">
                  {teacher.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-bold text-gray-800 flex items-center gap-2">
                      {teacher.name}
                      {teacher.role === Role.ADMIN && <Shield size={14} className="text-orange-500" title="Admin" />}
                  </h3>
                  <p className="text-xs text-gray-500">ID: {teacher.id}</p>
                </div>
              </div>
              <div className="flex space-x-1">
                <button onClick={() => openModal(teacher)} className="p-1 text-gray-400 hover:text-blue-500"><Edit size={16} /></button>
                <button 
                    onClick={(e) => initiateDelete(teacher, e)} 
                    className="p-1 text-gray-400 hover:text-red-500" 
                    title="Delete"
                >
                    <Trash2 size={16} />
                </button>
              </div>
            </div>
            
            <div className="space-y-2 text-sm text-gray-600 flex-1">
              <div className="flex items-center space-x-2">
                <Mail size={16} className="text-gray-400"/>
                <span className="truncate">{teacher.email}</span>
              </div>
              {teacher.username && (
                <div className="flex items-center space-x-2">
                    <User size={16} className="text-gray-400"/>
                    <span className="truncate">User: {teacher.username}</span>
                </div>
              )}
              <div className="flex items-center space-x-2">
                <Phone size={16} className="text-gray-400"/>
                <span>{teacher.phone}</span>
              </div>
              <div className="flex items-start space-x-2">
                <BookOpen size={16} className="text-gray-400 mt-1"/>
                <div className="flex flex-wrap gap-1">
                  {teacher.subjects && teacher.subjects.length > 0 ? teacher.subjects.map(s => (
                    <span key={s} className="px-2 py-0.5 bg-gray-100 rounded text-xs">{s}</span>
                  )) : <span className="text-gray-400 text-xs italic">No subjects</span>}
                </div>
              </div>
              {teacher.assignedClassId && (
                <div className="mt-2 pt-2 border-t text-xs">
                  <span className="font-semibold text-gray-500">Class Teacher: </span>
                  <span className="text-primary font-medium">
                    {classes.find(c => c.id === teacher.assignedClassId)?.name || 'Unknown'}
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}
        
        {filteredTeachers.length === 0 && (
            <div className="col-span-full py-12 text-center text-gray-500 bg-white rounded-xl border border-dashed border-gray-300">
                <p>No teachers found matching your criteria.</p>
                <button onClick={() => { setSearchTerm(''); setClassFilter(''); }} className="mt-2 text-primary text-sm hover:underline">
                    Clear Filters
                </button>
            </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && teacherToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6 relative animate-in zoom-in-95 duration-200">
             <button 
                onClick={() => setIsDeleteModalOpen(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
             >
                <X size={20} />
             </button>
             <div className="flex flex-col items-center text-center">
                 <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center text-red-600 mb-4">
                     <AlertTriangle size={24} />
                 </div>
                 <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Teacher?</h3>
                 <p className="text-gray-500 text-sm mb-6">
                    Are you sure you want to delete <span className="font-bold text-gray-800">{teacherToDelete.name}</span>? This action cannot be undone.
                 </p>
                 <div className="flex gap-3 w-full">
                     <button 
                        onClick={() => setIsDeleteModalOpen(false)}
                        className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
                     >
                         Cancel
                     </button>
                     <button 
                        onClick={confirmDelete}
                        disabled={isSubmitting}
                        className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium disabled:opacity-70 flex justify-center items-center"
                     >
                         {isSubmitting ? (
                             <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                         ) : (
                             'Delete'
                         )}
                     </button>
                 </div>
             </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold mb-4">{editingTeacher ? 'Edit Teacher' : 'Add New Teacher'}</h3>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input 
                  type="text" className="w-full p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  value={formData.name || ''} 
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  required
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
                    <div className="relative">
                        <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                        type="text" className="w-full pl-9 p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                        placeholder="Login ID"
                        value={formData.username || ''} 
                        onChange={e => setFormData({...formData, username: e.target.value})}
                        />
                    </div>
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Password {editingTeacher && '(Optional)'}</label>
                    <div className="relative">
                        <Key size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                        type="password" className="w-full pl-9 p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                        placeholder={editingTeacher ? "Keep unchanged" : "Password *"}
                        value={formData.password || ''} 
                        onChange={e => setFormData({...formData, password: e.target.value})}
                        />
                    </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
                    <input 
                    type="email" className="w-full p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    value={formData.email || ''} 
                    onChange={e => setFormData({...formData, email: e.target.value})}
                    required
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
                    <input 
                    type="text" className="w-full p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Mobile Number"
                    value={formData.phone || ''} 
                    onChange={e => setFormData({...formData, phone: e.target.value})}
                    required
                    />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">System Role</label>
                    <select 
                        className="w-full p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                        value={formData.role || Role.TEACHER}
                        onChange={e => setFormData({...formData, role: e.target.value as Role})}
                    >
                        <option value={Role.TEACHER}>Teacher</option>
                        <option value={Role.ADMIN}>Administrator</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Assign Class Teacher</label>
                    <select 
                        className="w-full p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                        value={selectedClassId}
                        onChange={e => setSelectedClassId(e.target.value)}
                    >
                        <option value="">No Class Assigned</option>
                        {classes.map(c => {
                            const assignedTeacher = teachers.find(t => t.assignedClassId === c.id);
                            // Is this class assigned to SOMEONE ELSE?
                            const isAssignedToOther = assignedTeacher && assignedTeacher.id !== editingTeacher?.id;
                            
                            return (
                                <option key={c.id} value={c.id} className={isAssignedToOther ? 'text-gray-500' : 'text-black'}>
                                    {c.name} {isAssignedToOther ? `(Assigned to ${assignedTeacher.name})` : ''}
                                </option>
                            );
                        })}
                    </select>
                  </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subjects (comma separated)</label>
                <input 
                  type="text" className="w-full p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary" placeholder="e.g. Math, Physics"
                  value={formData.subjects?.join(', ') || ''} 
                  onChange={e => setFormData({...formData, subjects: e.target.value.split(',').map(s => s.trim())})}
                />
              </div>
              
              <div className="flex justify-end space-x-3 mt-6 pt-4 border-t">
                <button 
                    type="button" 
                    onClick={() => setIsModalOpen(false)} 
                    className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                    disabled={isSubmitting}
                >
                    Cancel
                </button>
                <button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="flex items-center space-x-2 px-6 py-2 bg-primary text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
                >
                    {isSubmitting ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                        <>
                            <Save size={18} />
                            <span>Save Teacher</span>
                        </>
                    )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Teachers;