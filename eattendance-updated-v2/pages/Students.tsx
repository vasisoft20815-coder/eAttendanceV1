import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { Student, ClassSection, Role } from '../types';
import { Search, Plus, Filter, ChevronRight, X, Save, Phone, Mail, MapPin, User, BookOpen, Upload, Check, AlertTriangle, Download, ChevronLeft, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Students: React.FC = () => {
  const { user } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [filterClass, setFilterClass] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();

  // Modal State (Single Student)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Student>>({
    name: '', rollNo: '', classId: '', parentPhone: '', email: '', address: ''
  });
  
  // Import Modal State
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importStep, setImportStep] = useState<'input' | 'preview'>('input');
  const [importText, setImportText] = useState('');
  const [parsedData, setParsedData] = useState<any[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete Modal States
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Initial load
  useEffect(() => {
    const loadClasses = async () => {
        let cls = await api.getClasses();
        setClasses(cls);
        // Default to loading all students
        const allStudents = await api.getAllStudents();
        setStudents(allStudents);
    };
    loadClasses();
  }, [user]);

  // Fetch students when filter changes
  useEffect(() => {
    if (filterClass) {
      api.getStudentsByClass(filterClass).then(setStudents);
    } else {
      api.getAllStudents().then(setStudents);
    }
  }, [filterClass]);

  const openAddModal = () => {
    const defaultClassId = filterClass || (classes.length > 0 ? classes[0].id : '');
    setFormData({
      name: '', 
      rollNo: '', 
      classId: defaultClassId, 
      parentPhone: '', 
      email: '', 
      address: ''
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.rollNo || !formData.classId || !formData.parentPhone) {
        alert("Please fill all required fields marked with *");
        return;
    }
    
    setIsSubmitting(true);
    try {
        await api.addStudent(formData as Student);
        setIsModalOpen(false);
        // Refresh list
        if (filterClass === formData.classId || !filterClass) {
             const updated = filterClass ? await api.getStudentsByClass(filterClass) : await api.getAllStudents();
             setStudents(updated);
        } else {
            // Switch view to the class where student was added
            setFilterClass(formData.classId || '');
        }
    } catch (error) {
        console.error(error);
        alert("Failed to save student.");
    } finally {
        setIsSubmitting(false);
    }
  };
  
  const initiateDelete = (student: Student, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent row click navigation
    setStudentToDelete(student);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!studentToDelete) return;
    setIsDeleting(true);
    try {
        // 1. Optimistic Update
        setStudents(prev => prev.filter(s => s.id !== studentToDelete.id));

        // 2. API Call
        await api.deleteStudent(studentToDelete.id);
        
        // 3. Background Sync (optional, but good for consistency)
        if (filterClass) {
            const updated = await api.getStudentsByClass(filterClass);
            setStudents(updated);
        } else {
            const updated = await api.getAllStudents();
            setStudents(updated);
        }
    } catch (error) {
        console.error(error);
        alert("Failed to delete student.");
         // Revert logic would go here if strict
         api.getAllStudents().then(setStudents);
    } finally {
        setIsDeleting(false);
        setIsDeleteModalOpen(false);
        setStudentToDelete(null);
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
    const csvContent = "Name,Roll No,Class,Parent Phone,Email,Address\nAarav Patel,101,Class 10-A,9876543210,aarav@example.com,123 Main St\nVivaan Singh,102,Class 10-A,9876543211,,";
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", "student_import_template.csv");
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
            // Auto parse after upload
            parseData(text);
        }
    };
    reader.readAsText(file);
    // Reset input
    e.target.value = '';
  };

  const parseData = (csvText: string) => {
      if (!csvText.trim()) {
          alert("File appears to be empty.");
          return;
      }

      const rows = csvText.trim().split(/\r?\n/);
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

      const nameIdx = getIndex(['name', 'fullname', 'studentname']);
      const rollIdx = getIndex(['rollno', 'roll', 'id']);
      const classIdx = getIndex(['class', 'classname', 'grade']);
      const phoneIdx = getIndex(['parentphone', 'phone', 'mobile', 'contact']);
      const emailIdx = getIndex(['email', 'emailid', 'mail']);
      const addressIdx = getIndex(['address', 'location']);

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
              RollNo: rollIdx !== undefined ? cols[rollIdx] : '',
              Class: classIdx !== undefined ? cols[classIdx] : '',
              ParentPhone: phoneIdx !== undefined ? cols[phoneIdx] : '',
              Email: emailIdx !== undefined ? cols[emailIdx] : '',
              Address: addressIdx !== undefined ? cols[addressIdx] : ''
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
    if (!row.RollNo) errors.push('Roll No missing');
    if (!row.Class) errors.push('Class missing');
    if (!row.ParentPhone) errors.push('Phone missing');
    
    // Strict Email Validation if provided
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (row.Email && !emailRegex.test(row.Email)) {
        errors.push('Invalid Email format');
    }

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
          const result = await api.bulkAddStudents(validRows);
          alert(`Successfully added ${result.success} students.`);
          setIsImportModalOpen(false);
          // Refresh list if current filter matches
          if (filterClass) {
              const updated = await api.getStudentsByClass(filterClass);
              setStudents(updated);
          } else {
              const updated = await api.getAllStudents();
              setStudents(updated);
          }
      } catch (e) {
          console.error(e);
          alert("Import failed. See console.");
      } finally {
          setIsSubmitting(false);
      }
  };

  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.rollNo.includes(searchTerm)
  );
  
  const getClassName = (classId: string) => classes.find(c => c.id === classId)?.name || 'Unknown';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h2 className="text-2xl font-bold text-gray-800">Students</h2>
        <div className="flex gap-2">
            <button 
                onClick={openImportModal}
                className="flex items-center space-x-2 bg-green-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
            >
                <Upload size={18} />
                <span className="hidden sm:inline">Upload CSV</span>
            </button>
            <button 
                onClick={openAddModal}
                className="flex items-center space-x-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700"
            >
            <Plus size={18} />
            <span>Add Student</span>
            </button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
          <input 
            type="text" 
            placeholder="Search by name or roll no..." 
            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="w-full md:w-64 relative">
          <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
          <select 
            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary bg-white appearance-none"
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
          >
            <option value="">All Classes</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Roll No</th>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Name</th>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Class</th>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">Parent Phone</th>
                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredStudents.length > 0 ? (
                filteredStudents.map((student) => (
                  <tr 
                    key={student.id} 
                    className="hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={() => navigate(`/students/${student.id}`)}
                  >
                    <td className="p-4 font-mono text-sm text-gray-600">{student.rollNo}</td>
                    <td className="p-4 font-medium text-gray-900">{student.name}</td>
                    <td className="p-4 text-sm text-gray-600">{getClassName(student.classId)}</td>
                    <td className="p-4 text-gray-500 hidden md:table-cell">{student.parentPhone}</td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                            onClick={(e) => initiateDelete(student, e)}
                            className="text-gray-400 hover:text-red-500 transition-colors p-1"
                            title="Delete Student"
                        >
                            <Trash2 size={18} />
                        </button>
                        <button className="text-gray-400 hover:text-primary transition-colors p-1">
                            <ChevronRight size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500">
                    No students found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && studentToDelete && (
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
                 <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Student?</h3>
                 <p className="text-gray-500 text-sm mb-6">
                    Are you sure you want to delete <span className="font-bold text-gray-800">{studentToDelete.name}</span>? This action cannot be undone.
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
                        disabled={isDeleting}
                        className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium disabled:opacity-70 flex justify-center items-center"
                     >
                         {isDeleting ? (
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

      {/* Add Student Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto relative">
             <button 
                onClick={() => setIsModalOpen(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
             >
                <X size={20} />
             </button>
            <h3 className="text-lg font-bold mb-4">Add New Student</h3>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                    <div className="relative">
                        <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                            required type="text" className="w-full pl-9 p-2 border rounded-lg"
                            value={formData.name || ''} 
                            onChange={e => setFormData({...formData, name: e.target.value})}
                        />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Roll No *</label>
                    <input 
                        required type="text" className="w-full p-2 border rounded-lg"
                        placeholder="e.g. 101"
                        value={formData.rollNo || ''} 
                        onChange={e => setFormData({...formData, rollNo: e.target.value})}
                    />
                  </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Class *</label>
                    <div className="relative">
                         <BookOpen size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                         <select 
                            required 
                            className="w-full pl-9 p-2 border rounded-lg appearance-none bg-white"
                            value={formData.classId || ''} 
                            onChange={e => setFormData({...formData, classId: e.target.value})}
                        >
                            <option value="">Select Class</option>
                            {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Parent Phone *</label>
                    <div className="relative">
                        <Phone size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                            required type="text" className="w-full pl-9 p-2 border rounded-lg"
                            placeholder="Mobile No"
                            value={formData.parentPhone || ''} 
                            onChange={e => setFormData({...formData, parentPhone: e.target.value})}
                        />
                    </div>
                  </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <div className="relative">
                    <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input 
                        type="email" className="w-full pl-9 p-2 border rounded-lg"
                        placeholder="student@example.com"
                        value={formData.email || ''} 
                        onChange={e => setFormData({...formData, email: e.target.value})}
                    />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
                <div className="relative">
                    <MapPin size={16} className="absolute left-3 top-3 text-gray-400" />
                    <textarea 
                        className="w-full pl-9 p-2 border rounded-lg" rows={3}
                        placeholder="Street address..."
                        value={formData.address || ''} 
                        onChange={e => setFormData({...formData, address: e.target.value})}
                    />
                </div>
              </div>
              
              <div className="flex justify-end space-x-3 mt-6 pt-4 border-t">
                <button 
                    type="button" 
                    onClick={() => setIsModalOpen(false)} 
                    className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                >
                    Cancel
                </button>
                <button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="flex items-center space-x-2 px-6 py-2 bg-primary text-white rounded-lg hover:bg-indigo-700 disabled:opacity-70"
                >
                    {isSubmitting ? (
                         <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                        <>
                            <Save size={18} />
                            <span>Save Student</span>
                        </>
                    )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload CSV Modal */}
      {isImportModalOpen && (
         <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className={`bg-white rounded-xl shadow-xl w-full p-6 flex flex-col max-h-[90vh] transition-all ${importStep === 'preview' ? 'max-w-6xl' : 'max-w-2xl'}`}>
                {/* Header */}
                <div className="flex justify-between items-center mb-4 flex-none">
                    <div className="flex items-center gap-2">
                        {importStep === 'preview' && (
                            <button onClick={() => setImportStep('input')} className="p-1 hover:bg-gray-100 rounded-full">
                                <ChevronLeft size={24} className="text-gray-600"/>
                            </button>
                        )}
                        <div>
                            <h3 className="text-lg font-bold">{importStep === 'input' ? 'Upload CSV' : 'Preview & Validate'}</h3>
                            <p className="text-sm text-gray-500">
                                {importStep === 'input' ? 'Upload a CSV file containing student records.' : `Review parsed data. You can edit invalid cells directly.`}
                            </p>
                        </div>
                    </div>
                    <button onClick={() => setIsImportModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                        <X size={24} />
                    </button>
                </div>
                
                {/* Step 1: Upload Input */}
                {importStep === 'input' && (
                    <div className="flex flex-col flex-1 min-h-0">
                        <div 
                            className="flex-1 min-h-[250px] border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center p-8 mb-4 hover:border-primary hover:bg-indigo-50 transition-all cursor-pointer"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center text-primary mb-4">
                                <Upload size={32} />
                            </div>
                            <h4 className="text-lg font-semibold text-gray-700">Click to upload CSV</h4>
                            <p className="text-gray-500 text-sm mt-1">or drag and drop file here</p>
                            <input 
                                type="file" 
                                accept=".csv,.txt" 
                                className="hidden" 
                                ref={fileInputRef}
                                onChange={handleFileUpload}
                            />
                        </div>

                        <div className="flex flex-col md:flex-row justify-between items-center gap-4 flex-none bg-gray-50 p-4 rounded-lg">
                            <div className="text-xs text-gray-600">
                                <p className="font-semibold mb-1">Required Columns:</p>
                                <div className="flex flex-wrap gap-2">
                                    <span className="px-2 py-1 bg-white border rounded">Name</span>
                                    <span className="px-2 py-1 bg-white border rounded">Roll No</span>
                                    <span className="px-2 py-1 bg-white border rounded">Class</span>
                                    <span className="px-2 py-1 bg-white border rounded">Parent Phone</span>
                                </div>
                            </div>
                            <button 
                                onClick={downloadSampleCSV}
                                className="flex items-center space-x-2 text-primary hover:text-indigo-700 font-medium text-sm"
                            >
                                <Download size={16} /> <span>Download Sample CSV</span>
                            </button>
                        </div>
                    </div>
                )}

                {/* Step 2: Preview */}
                {importStep === 'preview' && (
                    <div className="flex flex-col flex-1 min-h-0">
                        <div className="flex-1 overflow-auto border rounded-lg mb-4">
                            <table className="w-full text-left border-collapse text-sm">
                                <thead className="bg-gray-50 sticky top-0 z-10 border-b shadow-sm">
                                    <tr>
                                        <th className="p-3 font-semibold text-gray-600 w-10">#</th>
                                        <th className="p-3 font-semibold text-gray-600 min-w-[100px]">Roll No</th>
                                        <th className="p-3 font-semibold text-gray-600 min-w-[150px]">Name</th>
                                        <th className="p-3 font-semibold text-gray-600 min-w-[100px]">Class</th>
                                        <th className="p-3 font-semibold text-gray-600 min-w-[120px]">Phone</th>
                                        <th className="p-3 font-semibold text-gray-600 min-w-[200px]">Email</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {parsedData.map((row, idx) => (
                                        <tr key={idx} className={row._errors.length > 0 ? 'bg-red-50' : 'hover:bg-gray-50'}>
                                            <td className="p-3 align-middle">
                                                {row._errors.length === 0 ? (
                                                    <Check size={18} className="text-green-500" />
                                                ) : (
                                                    <div className="group relative">
                                                        <AlertTriangle size={18} className="text-red-500 cursor-help" />
                                                        <div className="absolute left-6 top-0 w-48 bg-black text-white text-xs p-2 rounded z-20 hidden group-hover:block">
                                                            {row._errors.join(', ')}
                                                        </div>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-2">
                                                <input 
                                                  type="text" 
                                                  value={row.RollNo} 
                                                  onChange={(e) => updateImportRow(idx, 'RollNo', e.target.value)}
                                                  className={`w-full p-1 border rounded focus:outline-none focus:ring-1 focus:ring-primary ${!row.RollNo && row._errors.includes('Roll No missing') ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
                                                />
                                            </td>
                                            <td className="p-2">
                                                <input 
                                                  type="text" 
                                                  value={row.Name} 
                                                  onChange={(e) => updateImportRow(idx, 'Name', e.target.value)}
                                                  className={`w-full p-1 border rounded focus:outline-none focus:ring-1 focus:ring-primary ${!row.Name && row._errors.includes('Name missing') ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
                                                />
                                            </td>
                                            <td className="p-2">
                                                <input 
                                                  type="text" 
                                                  value={row.Class} 
                                                  onChange={(e) => updateImportRow(idx, 'Class', e.target.value)}
                                                  className={`w-full p-1 border rounded focus:outline-none focus:ring-1 focus:ring-primary ${!row.Class && row._errors.includes('Class missing') ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
                                                />
                                            </td>
                                            <td className="p-2">
                                                <input 
                                                  type="text" 
                                                  value={row.ParentPhone} 
                                                  onChange={(e) => updateImportRow(idx, 'ParentPhone', e.target.value)}
                                                  className={`w-full p-1 border rounded focus:outline-none focus:ring-1 focus:ring-primary ${!row.ParentPhone && row._errors.includes('Phone missing') ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
                                                />
                                            </td>
                                            <td className="p-2">
                                                <input 
                                                  type="text" 
                                                  value={row.Email} 
                                                  onChange={(e) => updateImportRow(idx, 'Email', e.target.value)}
                                                  className={`w-full p-1 border rounded focus:outline-none focus:ring-1 focus:ring-primary ${row.Email && row._errors.includes('Invalid Email format') ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        
                        <div className="flex justify-between items-center border-t pt-4 flex-none">
                            <div className="text-sm">
                                <span className="font-bold text-green-600">{parsedData.filter(r => r._errors.length === 0).length} valid</span>, 
                                <span className="font-bold text-red-600 ml-1">{parsedData.filter(r => r._errors.length > 0).length} invalid</span> rows.
                            </div>
                            <div className="flex gap-3">
                                <button onClick={() => setImportStep('input')} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">
                                    Back to Upload
                                </button>
                                <button 
                                    onClick={submitBulkImport}
                                    disabled={isSubmitting || parsedData.filter(r => r._errors.length === 0).length === 0}
                                    className="flex items-center space-x-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                                >
                                    {isSubmitting ? (
                                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                    ) : (
                                        <>
                                            <Save size={18} />
                                            <span>Import Valid Rows</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
         </div>
      )}
    </div>
  );
};

export default Students;