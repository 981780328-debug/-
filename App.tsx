
import React, { useState, useEffect, useCallback } from 'react';
import { ICONS, DEFAULT_STANDARD } from './constants';
import DashboardView from './components/DashboardView';
import ImportView from './components/ImportView';
import ReportView from './components/ReportView';
import LibraryView from './components/LibraryView';
import StandardConfigView from './components/StandardConfigView';
import AccountManagementView from './components/AccountManagementView';
import StudentDirectoryView from './components/StudentDirectoryView';
import LoginView from './components/LoginView';
import HomeExerciseView from './components/HomeExerciseView';
import { Student, ObservationRecord, EvaluationStandard, User, ClassRoom, FitnessRecord, HomeExerciseLog } from './types';
import { api } from './src/api';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'students' | 'import' | 'report' | 'library' | 'config' | 'accounts' | 'home-exercise'>('dashboard');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [activeStandard, setActiveStandard] = useState<EvaluationStandard>(DEFAULT_STANDARD);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<ObservationRecord[]>([]);
  const [fitnessRecords, setFitnessRecords] = useState<FitnessRecord[]>([]);
  const [homeExerciseLogs, setHomeExerciseLogs] = useState<HomeExerciseLog[]>([]);

  const fetchAppData = useCallback(async () => {
    if (!currentUser) return;
    try {
      const [usersData, classesData, studentsData, recordsData, fitnessRecordsData, homeExerciseLogsData, configData] = await Promise.all([
        api.users.get().catch(() => []),
        api.classes.get().catch(() => []),
        api.students.get().catch(() => []),
        api.records.get().catch(() => []),
        api.fitnessRecords.get().catch(() => []),
        api.homeExerciseLogs.get().catch(() => []),
        api.config.get().catch(() => ({}))
      ]);
      setUsers(usersData);
      setClasses(classesData);
      setStudents(studentsData);
      setRecords(recordsData);
      setFitnessRecords(fitnessRecordsData);
      setHomeExerciseLogs(homeExerciseLogsData);
      if (configData.activeStandard) {
        setActiveStandard(configData.activeStandard);
      }
    } catch (e) {
      console.error("Error fetching app data:", e);
    }
  }, [currentUser]);

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('kidosport_token');
      if (token) {
        try {
          const res = await api.auth.me();
          setCurrentUser(res.user);
        } catch (e) {
          localStorage.removeItem('kidosport_token');
          setCurrentUser(null);
        }
      } else {
        setCurrentUser(null);
      }
      setIsAuthReady(true);
    };
    checkAuth();
  }, []);

  useEffect(() => {
    if (isAuthReady && currentUser) {
      fetchAppData();
    }
  }, [isAuthReady, currentUser, fetchAppData]);

  const handleUpdateStandard = async (newStandard: EvaluationStandard) => {
    try {
      await api.config.update(newStandard);
      fetchAppData();
    } catch (error) {
      console.error(error);
    }
  };

  const handleLoginSuccess = (data: any) => {
    localStorage.setItem('kidosport_token', data.token);
    setCurrentUser(data.user);
  };

  const handleLogout = async () => {
    localStorage.removeItem('kidosport_token');
    setCurrentUser(null);
  };

  const filteredStudents = currentUser?.role === 'TEACHER'
    ? students.filter(s => s.className === currentUser.assignedClass)
    : currentUser?.role === 'PARENT'
    ? students.filter(s => currentUser.assignedStudentIds?.includes(s.id))
    : students;
  
  const filteredRecords = records.filter(r => {
    const student = students.find(s => s.id === r.studentId);
    if (!student) return false;
    if (currentUser?.role === 'TEACHER') return student.className === currentUser.assignedClass;
    if (currentUser?.role === 'PARENT') return currentUser.assignedStudentIds?.includes(student.id);
    return true;
  });

  const handleCreateAccount = async (newUser: User) => {
    try {
      await api.users.createOrUpdate(newUser);
      fetchAppData();
    } catch (error) {
      console.error(error);
    }
  };

  const handleBatchCreateAccounts = async (newUsers: User[]) => {
    try {
      await api.users.batchCreate(newUsers);
      fetchAppData();
    } catch (error) {
      console.error(error);
    }
  };

  const handleCreateClass = async (newClass: ClassRoom) => {
    try {
      await api.classes.createOrUpdate(newClass);
      fetchAppData();
    } catch (error) {
      console.error(error);
    }
  };

  const handleBatchCreateClasses = async (newClasses: ClassRoom[]) => {
    try {
      await api.classes.batchCreate(newClasses);
      fetchAppData();
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteUser = async (id: string) => {
    try {
      await api.users.delete(id);
      await fetchAppData();
    } catch (e) { console.error(e); }
  };

  const handleDeleteStudent = async (id: string) => {
    try {
      await api.students.delete(id);
      await fetchAppData();
    } catch (e) { console.error(e); }
  };

  const handleBatchCreateStudents = async (newStudents: Student[]) => {
    try {
      await api.students.batchCreate(newStudents);
      fetchAppData();
    } catch (error) {
      console.error(error);
    }
  };

  const handleUpdateClass = async (updatedClass: ClassRoom) => {
    try {
      await api.classes.createOrUpdate(updatedClass);
      fetchAppData();
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteClass = async (id: string) => {
    try {
      await api.classes.delete(id);
      fetchAppData();
    } catch (error) {
      console.error(error);
    }
  };

  const handleImportData = async (newStudents: Student[], newRecords: ObservationRecord[]) => {
    try {
      if (newStudents.length > 0) await api.students.batchCreate(newStudents);
      if (newRecords.length > 0) await api.records.batchCreate(newRecords);
      await fetchAppData(); // Ensure data fetches immediately
      setActiveTab('dashboard'); // Then switch to dashboard
    } catch (error) {
      console.error("Import data error:", error);
      alert("服务器存储失败：" + (error as any).message); // Inform the user
      throw error;
    }
  };

  if (!isAuthReady) {
    return <div className="flex h-screen items-center justify-center bg-slate-50">加载中...</div>;
  }

  if (!currentUser) return <LoginView onLoginSuccess={handleLoginSuccess} />;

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
            { id: 'dashboard', label: '运动大屏', icon: <ICONS.Dashboard />, roles: ['MANAGER', 'TEACHER'] },
            { id: 'accounts', label: '账号管理', icon: <ICONS.Users />, roles: ['MANAGER'] },
            { id: 'students', label: '幼儿名册', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>, roles: ['MANAGER', 'TEACHER'] },
            { id: 'import', label: '幼儿录入', icon: <ICONS.FileUp />, roles: ['MANAGER', 'TEACHER'] },
            { id: 'report', label: '成长档案', icon: <ICONS.Activity />, roles: ['MANAGER', 'TEACHER', 'PARENT'] },
            { id: 'home-exercise', label: '家庭打卡', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>, roles: ['MANAGER', 'TEACHER', 'PARENT'] },
            { id: 'library', label: '干预方案', icon: <ICONS.BookOpen />, roles: ['MANAGER', 'TEACHER'] },
            { id: 'config', label: '体系配置', icon: <ICONS.Settings />, roles: ['MANAGER'] },
          ].filter(item => item.roles.includes(currentUser.role)).map(item => (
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
               <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-lg ${currentUser?.role === 'MANAGER' ? 'bg-indigo-600' : currentUser?.role === 'TEACHER' ? 'bg-emerald-500' : 'bg-amber-500'}`}>
                 {currentUser?.role === 'MANAGER' ? '🛡️' : currentUser?.role === 'TEACHER' ? '👨‍🏫' : '👨‍👩‍👦'}
               </div>
               <div className="flex-1 min-w-0">
                 <p className="text-xs font-black truncate text-white uppercase">{currentUser?.username}</p>
                 <p className="text-[9px] text-indigo-400 font-black uppercase tracking-widest mt-0.5">
                   {currentUser?.role === 'MANAGER' ? '系统管理员' : currentUser?.role === 'TEACHER' ? currentUser?.assignedClass : '家长'}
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
              {activeTab === 'home-exercise' && "家庭运动打卡"}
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
              students={filteredStudents}
              onCreateAccount={handleCreateAccount}
              onBatchCreateAccounts={handleBatchCreateAccounts}
              onCreateClass={handleCreateClass}
              onBatchCreateClasses={handleBatchCreateClasses}
              onUpdateClass={handleUpdateClass}
              onDeleteClass={handleDeleteClass}
              onDeleteUser={handleDeleteUser}
              onDeleteStudent={handleDeleteStudent}
              onBatchCreateStudents={handleBatchCreateStudents}
              currentUser={currentUser}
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
              existingStudents={students}
              onImport={handleImportData} 
              activeStandard={activeStandard} 
              currentUser={currentUser}
            />
          )}
          {activeTab === 'report' && (
            <ReportView 
              students={filteredStudents} 
              records={filteredRecords} 
              fitnessRecords={fitnessRecords}
              activeStandard={activeStandard} 
              selectedId={selectedStudentId} 
              onSelect={setSelectedStudentId} 
              onRefresh={fetchAppData}
            />
          )}
          {activeTab === 'home-exercise' && (
            <HomeExerciseView 
              students={filteredStudents} 
              logs={homeExerciseLogs} 
              onRefresh={fetchAppData}
              currentUserRole={currentUser.role}
            />
          )}
          {activeTab === 'library' && (
            <LibraryView 
              activeStandard={activeStandard} 
              students={filteredStudents}
              records={filteredRecords}
            />
          )}
          {activeTab === 'config' && <StandardConfigView currentStandard={activeStandard} onUpdate={handleUpdateStandard} />}
        </div>
      </main>
    </div>
  );
};

export default App;
