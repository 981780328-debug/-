
import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { User, ClassRoom, Grade, Role, Student } from '../types';
import { api } from '../src/api';

interface Props {
  users: User[];
  classes: ClassRoom[];
  students: Student[];
  onCreateAccount: (newUser: User) => void;
  onBatchCreateAccounts: (newUsers: User[]) => void;
  onCreateClass: (newClass: ClassRoom) => void;
  onBatchCreateClasses: (newClasses: ClassRoom[]) => void;
  onUpdateClass: (updatedClass: ClassRoom) => void;
  onDeleteClass: (classId: string) => void;
  onDeleteUser: (userId: string) => void;
  onDeleteStudent: (studentId: string) => void;
  onBatchCreateStudents: (newStudents: Student[]) => void;
  currentUser: User;
}

const AccountManagementView: React.FC<Props> = ({ 
  users, 
  classes, 
  students,
  onCreateAccount,
  onBatchCreateAccounts,
  onUpdateClass, 
  onCreateClass,
  onDeleteClass,
  onDeleteUser,
  onDeleteStudent,
  onBatchCreateStudents,
  currentUser
}) => {
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [classNameInput, setClassNameInput] = useState('');
  const [classGradeInput, setClassGradeInput] = useState<Grade>('小班');

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userRoleInput, setUserRoleInput] = useState<Role>('PARENT');
  const [userClassInput, setUserClassInput] = useState('');
  const [userStudentsInput, setUserStudentsInput] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState('');

  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState<Role>('TEACHER');
  const [newUserClass, setNewUserClass] = useState('');
  const [createUserError, setCreateUserError] = useState('');
  const [isCreatingUserLoading, setIsCreatingUserLoading] = useState(false);

  const [isBulkImporting, setIsBulkImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<{ success: number; total: number } | null>(null);

  const downloadTemplate = () => {
    const headers = ['分类(老师/家长/幼儿)', '姓名', '登录邮箱/账号', '初始密码', '班级', '性别(男/女)', '出生日期(YYYY-MM-DD)'];
    const data = [
      headers,
      ['老师', '张老师', 'zhang@example.com', '123456', '小一班', '', ''],
      ['家长', '李爸爸', 'li@example.com', '123456', '', '', ''],
      ['幼儿', '王小明', '', '', '小一班', '男', '2020-05-20']
    ];

    const ws = XLSX.utils.aoa_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "导入模板");
    XLSX.writeFile(wb, "KidoSport_账号导入模板.xlsx");
  };

  const handleBulkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsBulkImporting(true);
    setImportStatus(null);

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const bstr = event.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
        
        const dataLines = data.slice(1); // Skip header

        const newUsers: any[] = [];
        const newStudents: Student[] = [];
        const newClasses: ClassRoom[] = [];

        const timestamp = Date.now();

        dataLines.forEach((line, index) => {
          if (!line || (Array.isArray(line) && line.length === 0)) return;
          
          // Ensure we handle lines with fewer columns than expected
          const category = line[0]?.toString().trim();
          const name = line[1]?.toString().trim();
          const email = line[2]?.toString().trim();
          const password = line[3]?.toString().trim();
          const className = line[4]?.toString().trim();
          const gender = line[5]?.toString().trim();
          const birthDate = line[6]?.toString().trim();

          console.log(`Processing row ${index + 1}:`, { category, name, email, className });

          if (!category || !name) {
            console.warn(`Row ${index + 1} skipped: missing category or name`);
            return;
          }

          if (category === '老师' || category === '家长') {
            const userId = `u-bulk-${timestamp}-${index}`;
            const userEmail = email || `${timestamp}${index}@kidosport.com`;
            newUsers.push({
              id: userId,
              username: name,
              email: userEmail,
              password: password || '123456',
              role: category === '老师' ? 'TEACHER' : 'PARENT',
              assignedClass: category === '老师' ? className : undefined,
              assignedStudentIds: []
            });
          } else if (category === '幼儿') {
            newStudents.push({
              id: `s-bulk-${timestamp}-${index}`,
              name: name,
              gender: (gender === '女' ? '女' : '男') as any,
              birthDate: birthDate || '2020-01-01',
              className: className || '待分配',
              grade: (className?.includes('小') ? '小班' : className?.includes('中') ? '中班' : '大班') as any
            });
          }

          if (className && !classes.find(c => c.name === className) && !newClasses.find(c => c.name === className)) {
            newClasses.push({
              id: `c-bulk-${timestamp}-${index}`,
              name: className,
              grade: (className.includes('小') ? '小班' : className.includes('中') ? '中班' : '大班') as any
            });
          }
        });

        console.log('Bulk Import Summary:', {
          users: newUsers.length,
          students: newStudents.length,
          classes: newClasses.length
        });

        if (newClasses.length > 0) await api.classes.batchCreate(newClasses);
        if (newUsers.length > 0) await api.users.batchCreate(newUsers);
        if (newStudents.length > 0) await api.students.batchCreate(newStudents);
        
        setImportStatus({ success: newUsers.length + newStudents.length, total: dataLines.length });
        onBatchCreateAccounts([]);
      } catch (err) {
        console.error(err);
        alert('导入失败，请检查文件格式');
      } finally {
        setIsBulkImporting(false);
        e.target.value = '';
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleClassSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classNameInput) return;

    if (editingClass) {
      onUpdateClass({ ...editingClass, name: classNameInput, grade: classGradeInput });
      setEditingClass(null);
    } else {
      onCreateClass({
        id: `c-${Date.now()}`,
        name: classNameInput,
        grade: classGradeInput
      });
    }
    setClassNameInput('');
  };

  const handleUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    const updatedUser = {
      ...editingUser,
      role: userRoleInput,
      assignedClass: userRoleInput === 'TEACHER' ? userClassInput : undefined,
      assignedStudentIds: userRoleInput === 'PARENT' ? userStudentsInput : []
    };

    onCreateAccount(updatedUser);
    setEditingUser(null);
  };

  const handleCreateNewUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName || !newUserEmail || !newUserPassword) {
      setCreateUserError('请填写所有必填字段');
      return;
    }
    if (newUserRole === 'TEACHER' && !newUserClass) {
      setCreateUserError('请为教师分配班级');
      return;
    }

    setIsCreatingUserLoading(true);
    setCreateUserError('');

    try {
      // Create user document in SQLite via API
      const newUserDoc: User = {
        id: `u-${Date.now()}`,
        username: newUserName,
        email: newUserEmail,
        password: newUserPassword, // Send password to backend to be hashed
        role: newUserRole,
        assignedClass: newUserRole === 'TEACHER' ? newUserClass : undefined,
        assignedStudentIds: []
      } as any; // Cast to any because password is not in User type, but backend needs it
      
      await api.users.createOrUpdate(newUserDoc);
      onCreateAccount(newUserDoc); // This will trigger fetchAppData in App.tsx
      
      // Reset form
      setIsCreatingUser(false);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserRole('TEACHER');
      setNewUserClass('');
    } catch (error: any) {
      console.error("Error creating user:", error);
      setCreateUserError('创建失败: ' + (error.message || '未知错误'));
    } finally {
      setIsCreatingUserLoading(false);
    }
  };

  const filteredStudents = useMemo(() => {
    return students.filter(s => s.name.includes(studentSearch) || s.className.includes(studentSearch));
  }, [students, studentSearch]);

  const toggleStudentSelection = (studentId: string) => {
    setUserStudentsInput(prev => 
      prev.includes(studentId) ? prev.filter(id => id !== studentId) : [...prev, studentId]
    );
  };

  return (
    <div className="max-w-7xl mx-auto space-y-12 pb-24">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
        
        {/* 左侧：表单区 */}
        <div className="space-y-8">
          {/* 批量导入功能 */}
          <section className="bg-indigo-50 p-8 rounded-[40px] border border-indigo-100 shadow-sm">
             <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center font-bold">📊</div>
                <h4 className="text-xl font-black text-slate-800 tracking-tight">批量导入数据</h4>
             </div>
             <p className="text-xs text-slate-500 font-medium mb-6 leading-relaxed">
               支持一键导入老师、家长账号及幼儿名册。系统将自动识别并创建对应的班级。
             </p>
             
             <div className="space-y-4">
                <button 
                  onClick={downloadTemplate}
                  className="w-full bg-white text-indigo-600 border-2 border-indigo-100 py-4 rounded-2xl font-black hover:bg-indigo-50 transition flex items-center justify-center gap-2"
                >
                  📥 下载导入模板
                </button>
                
                <div className="relative">
                  <input 
                    type="file" 
                    accept=".xlsx, .xls" 
                    onChange={handleBulkImport}
                    className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
                    disabled={isBulkImporting}
                  />
                  <button 
                    className={`w-full py-4 rounded-2xl font-black transition flex items-center justify-center gap-2 ${isBulkImporting ? 'bg-slate-200 text-slate-400' : 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-700'}`}
                  >
                    {isBulkImporting ? '正在处理中...' : '🚀 一键导入并生成'}
                  </button>
                </div>

                {importStatus && (
                  <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl animate-in zoom-in-95">
                    <p className="text-xs font-black text-emerald-700">✅ 导入成功！</p>
                    <p className="text-[10px] text-emerald-600 mt-1">共处理 {importStatus.total} 行数据，成功生成 {importStatus.success} 个记录。</p>
                  </div>
                )}
             </div>
          </section>

          {/* 班级维护单项 - 仅管理员可见 */}
          {currentUser.role === 'MANAGER' && (
            <section className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
               <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center font-bold">🏫</div>
                  <h4 className="text-xl font-black text-slate-800 tracking-tight">{editingClass ? '修改班级' : '新建班级'}</h4>
               </div>
               <form onSubmit={handleClassSubmit} className="space-y-4">
                  <input 
                     type="text" placeholder="班级名称 (例如: 小一班)"
                     className="w-full p-4 bg-slate-50 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-500 font-bold transition"
                     value={classNameInput} onChange={(e) => setClassNameInput(e.target.value)} required
                  />
                  <select 
                     className="w-full p-4 bg-slate-50 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-500 font-bold transition appearance-none"
                     value={classGradeInput} onChange={(e) => setClassGradeInput(e.target.value as Grade)}
                  >
                     <option value="小班">小班</option>
                     <option value="中班">中班</option>
                     <option value="大班">大班</option>
                  </select>
                  <div className="flex gap-2">
                    <button type="submit" className="flex-1 bg-slate-800 text-white font-black py-4 rounded-2xl hover:bg-slate-900 transition">
                       {editingClass ? '确认修改' : '创建班级'}
                    </button>
                    {editingClass && (
                      <button type="button" onClick={() => setEditingClass(null)} className="px-6 bg-slate-100 text-slate-500 font-black py-4 rounded-2xl hover:bg-slate-200 transition">
                         取消
                      </button>
                    )}
                  </div>
               </form>
            </section>
          )}

          {/* 新建用户账号 - 仅管理员可见 */}
          {currentUser.role === 'MANAGER' && !editingUser && (
            <section className="bg-emerald-50 p-8 rounded-[40px] border border-emerald-100 shadow-sm">
               <div className="flex items-center justify-between mb-6">
                 <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center font-bold">👤</div>
                    <h4 className="text-xl font-black text-slate-800 tracking-tight">新建系统账号</h4>
                 </div>
                 <button 
                   onClick={() => setIsCreatingUser(!isCreatingUser)}
                   className="text-emerald-600 hover:bg-emerald-100 p-2 rounded-xl transition font-bold text-sm"
                 >
                   {isCreatingUser ? '取消' : '展开'}
                 </button>
               </div>
               
               {isCreatingUser && (
                 <form onSubmit={handleCreateNewUser} className="space-y-4 animate-in fade-in slide-in-from-top-4">
                    {createUserError && (
                      <div className="p-3 bg-rose-100 text-rose-600 text-xs font-bold rounded-xl">
                        {createUserError}
                      </div>
                    )}
                    <input 
                       type="text" placeholder="姓名 (如: 张老师)"
                       className="w-full p-4 bg-white rounded-2xl border-none outline-none focus:ring-2 focus:ring-emerald-500 font-bold transition"
                       value={newUserName} onChange={(e) => setNewUserName(e.target.value)} required
                    />
                    <input 
                       type="text" placeholder="登录账号 (可用任意字符或邮箱)"
                       className="w-full p-4 bg-white rounded-2xl border-none outline-none focus:ring-2 focus:ring-emerald-500 font-bold transition"
                       value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} required
                    />
                    <input 
                       type="password" placeholder="初始密码 (至少6位)"
                       className="w-full p-4 bg-white rounded-2xl border-none outline-none focus:ring-2 focus:ring-emerald-500 font-bold transition"
                       value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)} required minLength={6}
                    />
                    <select 
                       className="w-full p-4 bg-white rounded-2xl border-none outline-none focus:ring-2 focus:ring-emerald-500 font-bold transition appearance-none"
                       value={newUserRole} onChange={(e) => setNewUserRole(e.target.value as Role)} required
                    >
                       <option value="TEACHER">教师 (TEACHER)</option>
                       <option value="MANAGER">管理员 (MANAGER)</option>
                       <option value="PARENT">家长 (PARENT)</option>
                    </select>

                    {newUserRole === 'TEACHER' && (
                      <select 
                         className="w-full p-4 bg-white rounded-2xl border-none outline-none focus:ring-2 focus:ring-emerald-500 font-bold transition appearance-none"
                         value={newUserClass} onChange={(e) => setNewUserClass(e.target.value)} required
                      >
                         <option value="">指派负责班级...</option>
                         {classes.map(c => <option key={c.id} value={c.name}>{c.name} ({c.grade})</option>)}
                      </select>
                    )}

                    <button 
                      type="submit" 
                      disabled={isCreatingUserLoading}
                      className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-black py-4 rounded-2xl shadow-lg shadow-emerald-500/30 transition duration-300 disabled:opacity-50 flex justify-center items-center"
                    >
                       {isCreatingUserLoading ? '创建中...' : '创建账号'}
                    </button>
                 </form>
               )}
            </section>
          )}

          {/* 用户权限编辑 */}
          {editingUser && (
            <section className="bg-slate-900 p-8 rounded-[40px] shadow-2xl text-white animate-in slide-in-from-bottom-4">
              <div className="flex items-center gap-3 mb-6">
                 <div className="w-10 h-10 bg-indigo-500 text-white rounded-2xl flex items-center justify-center font-black">🔐</div>
                 <h4 className="text-xl font-black tracking-tight">编辑用户权限</h4>
              </div>
              <div className="mb-4">
                <p className="text-xs text-slate-400 uppercase tracking-widest font-bold">当前用户</p>
                <p className="font-black text-lg">{editingUser.username}</p>
                <p className="text-xs text-slate-500">{editingUser.email}</p>
              </div>
              <form onSubmit={handleUserSubmit} className="space-y-4">
                 <select 
                    className="w-full p-4 bg-white/10 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-400 font-bold transition text-indigo-200 appearance-none"
                    value={userRoleInput} onChange={(e) => setUserRoleInput(e.target.value as Role)} required
                 >
                    <option value="PARENT" className="text-slate-900">家长 (PARENT)</option>
                    <option value="TEACHER" className="text-slate-900">教师 (TEACHER)</option>
                    <option value="MANAGER" className="text-slate-900">管理员 (MANAGER)</option>
                 </select>

                 {userRoleInput === 'TEACHER' && (
                   <select 
                      className="w-full p-4 bg-white/10 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-400 font-bold transition text-indigo-200 appearance-none"
                      value={userClassInput} onChange={(e) => setUserClassInput(e.target.value)} required
                   >
                      <option value="" className="text-slate-900">指派负责班级...</option>
                      {classes.map(c => <option key={c.id} value={c.name} className="text-slate-900">{c.name} ({c.grade})</option>)}
                   </select>
                 )}

                 {userRoleInput === 'PARENT' && (
                   <div className="space-y-2">
                     <input 
                        type="text" placeholder="搜索幼儿姓名或班级..."
                        className="w-full p-4 bg-white/10 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-400 font-bold transition text-white text-xs"
                        value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)}
                     />
                     <div className="h-48 overflow-y-auto bg-white/5 rounded-2xl p-2 space-y-1">
                       {filteredStudents.map(student => (
                         <label key={student.id} className="flex items-center gap-3 p-2 hover:bg-white/10 rounded-xl cursor-pointer transition">
                           <input 
                             type="checkbox" 
                             className="w-4 h-4 rounded text-indigo-500 bg-white/10 border-none focus:ring-indigo-500"
                             checked={userStudentsInput.includes(student.id)}
                             onChange={() => toggleStudentSelection(student.id)}
                           />
                           <div>
                             <p className="text-sm font-bold text-white">{student.name}</p>
                             <p className="text-[10px] text-indigo-200">{student.className}</p>
                           </div>
                         </label>
                       ))}
                       {filteredStudents.length === 0 && (
                         <p className="text-center text-xs text-slate-400 py-4">未找到匹配的幼儿</p>
                       )}
                     </div>
                     {userStudentsInput.length > 0 && (
                       <p className="text-xs text-indigo-300 font-bold pt-2">已选择 {userStudentsInput.length} 名幼儿</p>
                     )}
                   </div>
                 )}

                 <div className="flex gap-2 pt-2">
                   <button type="submit" className="flex-1 bg-indigo-500 hover:bg-indigo-400 text-white font-black py-4 rounded-2xl shadow-xl transition duration-300">
                      保存权限
                   </button>
                   <button type="button" onClick={() => setEditingUser(null)} className="px-6 bg-white/10 hover:bg-white/20 text-white font-black py-4 rounded-2xl transition duration-300">
                      取消
                   </button>
                 </div>
              </form>
            </section>
          )}
        </div>

        {/* 右侧：列表区 */}
        <div className="xl:col-span-2 space-y-8">
           {/* 班级列表 */}
           <div className="bg-white rounded-[48px] border border-slate-100 p-10 shadow-sm">
              <h4 className="text-2xl font-black text-slate-900 mb-8 tracking-tighter">班级矩阵概览</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 {classes.map(c => (
                    <div key={c.id} className="p-6 bg-slate-50 rounded-3xl border border-slate-100 group hover:border-indigo-500 transition-all duration-300">
                       <div className="flex justify-between items-start mb-4">
                          <div className="flex items-center gap-3">
                             <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-xl shadow-sm">{c.grade[0]}</div>
                             <div>
                                <h5 className="font-black text-slate-800 text-lg">{c.name}</h5>
                                <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">{c.grade}</p>
                             </div>
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition">
                             <button onClick={() => { setEditingClass(c); setClassNameInput(c.name); setClassGradeInput(c.grade); }} className="p-2 hover:bg-indigo-100 text-indigo-600 rounded-xl transition">✎</button>
                             <button onClick={() => onDeleteClass(c.id)} className="p-2 hover:bg-rose-100 text-rose-600 rounded-xl transition">✕</button>
                          </div>
                       </div>
                    </div>
                 ))}
                 {classes.length === 0 && (
                   <div className="col-span-full text-center py-10 text-slate-400 font-bold text-sm">
                     暂无班级数据，请在左侧新建
                   </div>
                 )}
              </div>
           </div>

           {/* 用户名录 */}
           <div className="bg-white rounded-[48px] border border-slate-100 p-10 shadow-sm">
              <h4 className="text-2xl font-black text-slate-900 mb-8 tracking-tighter">系统用户权限名册</h4>
              <div className="overflow-hidden rounded-3xl border border-slate-50">
                 <table className="w-full text-left">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                       <tr>
                          <th className="px-6 py-4">用户</th>
                          <th className="px-6 py-4">角色</th>
                          <th className="px-6 py-4">关联信息</th>
                          <th className="px-6 py-4 text-right">操作</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                       {users.map(u => (
                          <tr key={u.id} className="hover:bg-slate-50 transition">
                             <td className="px-6 py-5">
                                <div className="flex items-center gap-3">
                                   <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs ${u.role === 'MANAGER' ? 'bg-indigo-600 text-white' : u.role === 'TEACHER' ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'}`}>
                                     {u.username[0]?.toUpperCase()}
                                   </div>
                                   <div>
                                     <div className="font-bold text-slate-800">{u.username}</div>
                                     <div className="text-[10px] text-slate-400">{u.email}</div>
                                   </div>
                                </div>
                             </td>
                             <td className="px-6 py-5">
                                <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase ${
                                  u.role === 'MANAGER' ? 'bg-indigo-50 text-indigo-600' : 
                                  u.role === 'TEACHER' ? 'bg-emerald-50 text-emerald-600' : 
                                  'bg-slate-100 text-slate-500'
                                }`}>
                                   {u.role === 'MANAGER' ? '管理员' : u.role === 'TEACHER' ? '教师' : '家长'}
                                </span>
                             </td>
                             <td className="px-6 py-5">
                                {u.role === 'TEACHER' && (
                                  <span className="text-xs font-bold text-slate-600">{u.assignedClass || '未分配班级'}</span>
                                )}
                                {u.role === 'PARENT' && (
                                  <span className="text-xs font-bold text-slate-600">
                                    {u.assignedStudentIds?.length ? `已关联 ${u.assignedStudentIds.length} 名幼儿` : '未关联幼儿'}
                                  </span>
                                )}
                                {u.role === 'MANAGER' && (
                                  <span className="text-xs font-bold text-slate-400">全园权限</span>
                                )}
                             </td>
                             <td className="px-6 py-5 text-right">
                               <div className="flex justify-end gap-2">
                                 <button 
                                   onClick={() => {
                                     setEditingUser(u);
                                     setUserRoleInput(u.role);
                                     setUserClassInput(u.assignedClass || '');
                                     setUserStudentsInput(u.assignedStudentIds || []);
                                     setStudentSearch('');
                                   }}
                                   className="text-[10px] font-black uppercase tracking-widest text-indigo-500 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition"
                                 >
                                   编辑
                                 </button>
                                 <button 
                                   onClick={() => {
                                     if (confirm(`确定要删除用户 ${u.username} 吗？`)) {
                                       onDeleteUser(u.id);
                                     }
                                   }}
                                   className="text-[10px] font-black uppercase tracking-widest text-rose-500 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg transition"
                                 >
                                   删除
                                 </button>
                               </div>
                             </td>
                          </tr>
                       ))}
                       {users.length === 0 && (
                         <tr>
                           <td colSpan={4} className="px-6 py-10 text-center text-slate-400 font-bold text-sm">
                             暂无用户数据
                           </td>
                         </tr>
                       )}
                    </tbody>
                 </table>
              </div>
           </div>
        </div>
      </div>
    </div>
  );
};

export default AccountManagementView;
