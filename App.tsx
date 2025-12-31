
import React, { useState, useEffect } from 'react';
import { ICONS, DEFAULT_STANDARD } from './constants';
import DashboardView from './components/DashboardView';
import ImportView from './components/ImportView';
import ReportView from './components/ReportView';
import LibraryView from './components/LibraryView';
import StandardConfigView from './components/StandardConfigView';
import AccountManagementView from './components/AccountManagementView';
import StudentDirectoryView from './components/StudentDirectoryView';
import LoginView from './components/LoginView';
import { Student, ObservationRecord, EvaluationStandard, User, ClassRoom } from './types';

const STORAGE_KEY = 'kidosport_data_v1';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'students' | 'import' | 'report' | 'library' | 'config' | 'accounts'>('dashboard');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [activeStandard, setActiveStandard] = useState<EvaluationStandard>(DEFAULT_STANDARD);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<ObservationRecord[]>([]);

  // 1. 初始化加载持久化数据
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      setUsers(parsed.users || []);
      setClasses(parsed.classes || []);
      setStudents(parsed.students || []);
      setRecords(parsed.records || []);
      if (parsed.activeStandard) setActiveStandard(parsed.activeStandard);
    } else {
      // 默认初始化
      setUsers([
        { id: 'u1', username: '系统总管', password: '123456', role: 'MANAGER' },
        { id: 'u2', username: '张老师', password: '123456', role: 'TEACHER', assignedClass: '小一班' }
      ]);
      setClasses([
        { id: 'c1', name: '小一班', grade: '小班' },
        { id: 'c2', name: '中二班', grade: '中班' }
      ]);
    }
  }, []);

  // 2. 数据变动自动保存
  useEffect(() => {
    if (users.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ users, classes, students, records, activeStandard }));
    }
  }, [users, classes, students, records, activeStandard]);

  const handleLogin = (user: User) => {
    setCurrentUser(user);
    setActiveTab('dashboard');
  };

  const handleLogout = () => {
    setCurrentUser(null);
  };

  const filteredStudents = currentUser?.role === 'MANAGER' 
    ? students 
    : students.filter(s => s.className === currentUser?.assignedClass);

  const filteredRecords = currentUser?.role === 'MANAGER'
    ? records
    : records.filter(r => {
        const student = students.find(s => s.id === r.studentId);
        return student?.className === currentUser?.assignedClass;
      });

  const handleCreateAccount = (newUser: User) => setUsers(prev => [...prev, newUser]);
  const handleBatchCreateAccounts = (newUsers: User[]) => setUsers(prev => [...prev, ...newUsers]);
  const handleCreateClass = (newClass: ClassRoom) => setClasses(prev => [...prev, newClass]);
  const handleBatchCreateClasses = (newClasses: ClassRoom[]) => setClasses(prev => [...prev, ...newClasses]);
  const handleUpdateClass = (updatedClass: ClassRoom) => setClasses(prev => prev.map(c => c.id === updatedClass.id ? updatedClass : c));
  const handleDeleteClass = (id: string) => setClasses(prev => prev.filter(c => c.id !== id));

  if (!currentUser) return <LoginView users={users} onLogin={handleLogin} />;

  return (
    <div className="flex h-screen overflow-hidden animate-in fade-in duration-500 print:bg-white print:h-auto print:overflow-visible text-slate-900">
      <aside className="w-64 bg-slate-900 text-white flex flex-col print:hidden shadow-2xl z-20">
        <div className="p-8 flex items-center gap-4">
          <div className="w-10 h-10 bg-indigo-500 rounded-2xl flex items-center justify-center text-xl font-black shadow-lg shadow-indigo-500/30">K</div>
          <div>
             <h1 className="text-xl font-black tracking-tight leading-none">KidoSport</h1>
             <p className="text-[8px] text-slate-500 font-black uppercase tracking-[0.2em] mt-1">Analytics Engine</p>
          </div>
        </div>
        
        <nav className="flex-1 mt-4 px-4 space-y-1">
          {[
            { id: 'dashboard', label: '运动大屏', icon: <ICONS.Dashboard /> },
            { id: 'accounts', label: '账号管理', icon: <ICONS.Users />, managerOnly: true },
            { id: 'students', label: '幼儿名册', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> },
            { id: 'import', label: '幼儿录入', icon: <ICONS.FileUp /> },
            { id: 'report', label: '成长档案', icon: <ICONS.Activity /> },
            { id: 'library', label: '干预方案', icon: <ICONS.BookOpen /> },
            { id: 'config', label: '体系配置', icon: <ICONS.Settings />, managerOnly: true },
          ].filter(item => !item.managerOnly || currentUser?.role === 'MANAGER').map(item => (
            <button 
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all duration-300 ${activeTab === item.id ? 'bg-indigo-600 shadow-xl shadow-indigo-600/20 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}
            >
              {item.icon} <span className="font-bold text-sm">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-6">
          <div className="bg-slate-800/40 p-5 rounded-[24px] border border-slate-700/50">
             <div className="flex items-center gap-3 mb-4">
               <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-lg ${currentUser?.role === 'MANAGER' ? 'bg-indigo-600' : 'bg-emerald-500'}`}>
                 {currentUser?.role === 'MANAGER' ? '🛡️' : '👨‍🏫'}
               </div>
               <div className="flex-1 min-w-0">
                 <p className="text-xs font-black truncate text-white uppercase">{currentUser?.username}</p>
                 <p className="text-[9px] text-indigo-400 font-black uppercase tracking-widest mt-0.5">
                   {currentUser?.role === 'MANAGER' ? '系统管理员' : currentUser?.assignedClass}
                 </p>
               </div>
             </div>
             <button onClick={handleLogout} className="w-full py-2.5 bg-slate-900 hover:bg-rose-600 text-[10px] font-black uppercase text-slate-500 hover:text-white rounded-xl transition-colors duration-300">退出系统</button>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto bg-slate-50 relative print:bg-white print:overflow-visible">
        <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-xl border-b px-10 py-5 flex justify-between items-center print:hidden">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase">
              {activeTab === 'dashboard' && "运动大屏"}
              {activeTab === 'accounts' && "账号与班级管理"}
              {activeTab === 'students' && "全园幼儿名册"}
              {activeTab === 'import' && "幼儿批量导入"}
              {activeTab === 'report' && "成长档案分析"}
              {activeTab === 'library' && "干预方案库"}
              {activeTab === 'config' && "测评指标配置"}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-[10px] font-black bg-slate-900 text-white px-4 py-1.5 rounded-full uppercase tracking-widest shadow-lg shadow-slate-900/10">
              {activeStandard.name}
            </div>
          </div>
        </header>

        <div className="p-10 print:p-0">
          {activeTab === 'dashboard' && <DashboardView students={filteredStudents} records={filteredRecords} activeStandard={activeStandard} />}
          {activeTab === 'accounts' && currentUser.role === 'MANAGER' && (
            <AccountManagementView 
              users={users} 
              classes={classes}
              onCreateAccount={handleCreateAccount}
              onBatchCreateAccounts={handleBatchCreateAccounts}
              onCreateClass={handleCreateClass}
              onBatchCreateClasses={handleBatchCreateClasses}
              onUpdateClass={handleUpdateClass}
              onDeleteClass={handleDeleteClass}
            />
          )}
          {activeTab === 'students' && (
            <StudentDirectoryView 
              students={filteredStudents} 
              onSelectStudent={(id) => { setSelectedStudentId(id); setActiveTab('report'); }} 
            />
          )}
          {activeTab === 'import' && (
            <ImportView 
              onImport={(s, r) => { 
                setStudents(prev => [...prev, ...s]); 
                setRecords(prev => [...prev, ...r]); 
                setActiveTab('dashboard'); 
              }} 
              activeStandard={activeStandard} 
            />
          )}
          {activeTab === 'report' && (
            <ReportView 
              students={filteredStudents} 
              records={filteredRecords} 
              activeStandard={activeStandard} 
              selectedId={selectedStudentId} 
              onSelect={setSelectedStudentId} 
            />
          )}
          {activeTab === 'library' && <LibraryView activeStandard={activeStandard} />}
          {activeTab === 'config' && <StandardConfigView currentStandard={activeStandard} onUpdate={setActiveStandard} />}
        </div>
      </main>
    </div>
  );
};

export default App;
