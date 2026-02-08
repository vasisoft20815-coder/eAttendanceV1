import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ClassSection, Teacher } from '../types';
import { Plus, Trash2, Edit, Users, Book, X, AlertTriangle } from 'lucide-react';

const Classes: React.FC = () => {
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassSection | null>(null);
  const [formData, setFormData] = useState<Partial<ClassSection>>({ name: '', teacherId: '' });
  
  // Delete Modal States
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [classToDelete, setClassToDelete] = useState<ClassSection | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchData = async () => {
    const [clsData, tchData] = await Promise.all([api.getClasses(), api.getTeachers()]);
    setClasses(clsData);
    setTeachers(tchData);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const initiateDelete = (cls: ClassSection) => {
    setClassToDelete(cls);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!classToDelete) return;
    setIsDeleting(true);
    try {
        await api.deleteClass(classToDelete.id);
        await fetchData();
    } catch (e) {
        alert("Failed to delete class.");
    } finally {
        setIsDeleting(false);
        setIsDeleteModalOpen(false);
        setClassToDelete(null);
    }
  };

  const openModal = (cls?: ClassSection) => {
    if (cls) {
      setEditingClass(cls);
      setFormData(cls);
    } else {
      setEditingClass(null);
      setFormData({ name: '', teacherId: '' });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingClass) {
      await api.updateClass({ ...editingClass, ...formData } as ClassSection);
    } else {
      await api.addClass(formData as ClassSection);
    }
    setIsModalOpen(false);
    fetchData();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">Class Master</h2>
        <button 
          onClick={() => openModal()}
          className="flex items-center space-x-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700"
        >
          <Plus size={18} />
          <span>Add Class</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {classes.map((cls) => (
          <div key={cls.id} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-green-50 rounded-lg flex items-center justify-center text-green-600">
                  <Users size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-800 text-lg">{cls.name}</h3>
                  <p className="text-xs text-gray-500">ID: {cls.id}</p>
                </div>
              </div>
              <div className="flex space-x-1">
                <button onClick={() => openModal(cls)} className="p-1 text-gray-400 hover:text-blue-500"><Edit size={16} /></button>
                <button onClick={() => initiateDelete(cls)} className="p-1 text-gray-400 hover:text-red-500"><Trash2 size={16} /></button>
              </div>
            </div>
            
            <div className="pt-4 border-t border-gray-50">
                <div className="flex items-center justify-between text-sm">
                   <span className="text-gray-500 flex items-center"><Book size={16} className="mr-2"/> Class Teacher:</span>
                   <span className="font-medium text-gray-800">
                     {teachers.find(t => t.id === cls.teacherId)?.name || 'Not Assigned'}
                   </span>
                </div>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold mb-4">{editingClass ? 'Edit Class' : 'Add New Class'}</h3>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Class Name</label>
                <input 
                  required type="text" className="w-full p-2 border rounded-lg" placeholder="e.g. Class 10-A"
                  value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Assign Class Teacher</label>
                <select 
                  className="w-full p-2 border rounded-lg bg-white"
                  value={formData.teacherId || ''}
                  onChange={e => setFormData({...formData, teacherId: e.target.value})}
                >
                  <option value="">Select Teacher</option>
                  {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              
              <div className="flex justify-end space-x-3 mt-6">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-indigo-700">Save Class</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && classToDelete && (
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
                 <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Class?</h3>
                 <p className="text-gray-500 text-sm mb-6">
                    Are you sure you want to delete <span className="font-bold text-gray-800">{classToDelete.name}</span>? 
                    This will remove the class and unassign its teacher.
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
    </div>
  );
};

export default Classes;