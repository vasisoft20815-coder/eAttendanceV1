import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Role, ClassSection } from '../types';
import { User, Mail, Phone, Lock, Save, BookOpen, Users, ChevronRight, Briefcase } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Profile: React.FC = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ name: '', email: '', phone: '' });
  const [passwordData, setPasswordData] = useState({ current: '', new: '', confirm: '' });
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  
  const [assignedClasses, setAssignedClasses] = useState<{classDetails: ClassSection, role: string, studentCount: number}[]>([]);

  useEffect(() => {
    if (user) {
        let phone = '';
        if (user.role === Role.TEACHER) {
             api.getTeachers().then(async teachers => {
                 const t = teachers.find(t => t.id === user.id);
                 if (t) {
                     setFormData({ name: user.name, email: user.email, phone: t.phone });
                     
                     // Fetch Assigned Class Details (Currently supports Class Teacher role)
                     if (t.assignedClassId) {
                         const allClasses = await api.getClasses();
                         const cls = allClasses.find(c => c.id === t.assignedClassId);
                         
                         if (cls) {
                             const students = await api.getStudentsByClass(t.assignedClassId);
                             setAssignedClasses([{
                                 classDetails: cls,
                                 role: 'Class Teacher',
                                 studentCount: students.length
                             }]);
                         }
                     }
                 }
             });
        } else {
            setFormData({ name: user.name, email: user.email, phone: '' });
        }
    }
  }, [user]);

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
        const updatedUser = await api.updateUserProfile(user.id, formData);
        login(updatedUser); // Update local context
        setMessage({ type: 'success', text: 'Profile updated successfully!' });
    } catch (err) {
        setMessage({ type: 'error', text: 'Failed to update profile.' });
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (passwordData.new !== passwordData.confirm) {
        setMessage({ type: 'error', text: 'New passwords do not match.' });
        return;
    }
    if (passwordData.new.length < 6) {
        setMessage({ type: 'error', text: 'Password must be at least 6 characters.' });
        return;
    }

    try {
        await api.changePassword(user.id, passwordData.new);
        setMessage({ type: 'success', text: 'Password changed successfully!' });
        setPasswordData({ current: '', new: '', confirm: '' });
    } catch (err) {
        setMessage({ type: 'error', text: 'Failed to change password.' });
    }
  };

  const pageTitle = user?.role === Role.TEACHER ? 'Teacher Profile' : 'My Profile';

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      <h2 className="text-2xl font-bold text-gray-800">{pageTitle}</h2>

      {message && (
        <div className={`p-4 rounded-lg ${message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
            {message.text}
        </div>
      )}

      {/* Assigned Classes Section for Teachers - Enhanced for 'Manage' Requirement */}
      {user?.role === Role.TEACHER && (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 overflow-hidden relative">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                <div>
                     <h3 className="text-lg font-semibold flex items-center gap-2 text-primary">
                        <BookOpen size={20} /> Assigned Classes
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">Classes where you are assigned as Class Teacher</p>
                </div>
            </div>

            {assignedClasses.length > 0 ? (
                <div className="space-y-3">
                    {assignedClasses.map((item, index) => (
                        <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-indigo-100 text-primary rounded-lg flex items-center justify-center font-bold text-xl">
                                    {item.classDetails.name.charAt(0)}
                                </div>
                                <div>
                                    <h4 className="font-bold text-gray-800">{item.classDetails.name}</h4>
                                    <div className="flex items-center gap-2 text-sm text-gray-500 mt-0.5">
                                        <Briefcase size={14} />
                                        <span>{item.role}</span>
                                    </div>
                                </div>
                            </div>
                            
                            <div className="flex items-center gap-6">
                                <div className="text-right hidden sm:block">
                                    <p className="text-xs text-gray-400 uppercase font-semibold">Students</p>
                                    <p className="font-bold text-gray-800">{item.studentCount}</p>
                                </div>
                                <div className="flex gap-2">
                                     <button 
                                        onClick={() => navigate('/students')}
                                        className="px-3 py-2 bg-white border text-gray-600 hover:text-primary hover:border-primary rounded-lg transition-colors text-sm font-medium shadow-sm"
                                    >
                                        View List
                                    </button>
                                    <button 
                                        onClick={() => navigate('/attendance')}
                                        className="px-3 py-2 bg-primary text-white hover:bg-indigo-700 rounded-lg transition-colors text-sm font-medium shadow-sm"
                                    >
                                        Mark Attendance
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="text-center py-8 bg-gray-50 rounded-lg border border-dashed border-gray-200">
                    <BookOpen size={32} className="mx-auto text-gray-300 mb-2"/>
                    <p className="text-gray-500 font-medium">No classes currently assigned.</p>
                    <p className="text-xs text-gray-400 mt-1">Please contact your administrator.</p>
                </div>
            )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Personal Details */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <User size={20} className="text-primary"/> Personal Details
            </h3>
            <form onSubmit={handleProfileUpdate} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                    <input 
                        type="text" className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-primary focus:outline-none"
                        value={formData.name}
                        onChange={e => setFormData({...formData, name: e.target.value})}
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                    <div className="relative">
                        <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"/>
                        <input 
                            type="email" className="w-full pl-9 p-2 border rounded-lg focus:ring-2 focus:ring-primary focus:outline-none"
                            value={formData.email}
                            onChange={e => setFormData({...formData, email: e.target.value})}
                        />
                    </div>
                </div>
                {user?.role === Role.TEACHER && (
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                        <div className="relative">
                            <Phone size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"/>
                            <input 
                                type="text" className="w-full pl-9 p-2 border rounded-lg focus:ring-2 focus:ring-primary focus:outline-none"
                                value={formData.phone}
                                onChange={e => setFormData({...formData, phone: e.target.value})}
                            />
                        </div>
                    </div>
                )}
                <div className="pt-2">
                    <button type="submit" className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-indigo-700">
                        <Save size={18} /> Update Profile
                    </button>
                </div>
            </form>
        </div>

        {/* Change Password */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Lock size={20} className="text-primary"/> Change Password
            </h3>
            <form onSubmit={handlePasswordChange} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                    <input 
                        type="password" className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-primary focus:outline-none"
                        value={passwordData.new}
                        onChange={e => setPasswordData({...passwordData, new: e.target.value})}
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
                    <input 
                        type="password" className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-primary focus:outline-none"
                        value={passwordData.confirm}
                        onChange={e => setPasswordData({...passwordData, confirm: e.target.value})}
                    />
                </div>
                <div className="pt-2">
                    <button type="submit" className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50">
                        Change Password
                    </button>
                </div>
            </form>
        </div>
      </div>
    </div>
  );
};

export default Profile;