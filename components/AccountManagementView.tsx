
import React, { useState } from 'react';
import { User, ClassRoom, Grade } from '../types';

interface Props {
  users: User[];
  classes: ClassRoom[];
  onCreateAccount: (newUser: User) => void;
  onBatchCreateAccounts: (newUsers: User[]) => void;
  onCreateClass: (newClass: ClassRoom) => void;
  onBatchCreateClasses: (newClasses: ClassRoom[]) => void;
  onUpdateClass: (updatedClass: ClassRoom) => void;
  onDeleteClass: (classId: string) => void;
}

const AccountManagementView: React.FC<Props> = ({ 
  users, 
  classes, 
  onCreateAccount, 
  onBatchCreateAccounts,
  onCreateClass, 
  onBatchCreateClasses,
  onUpdateClass, 
  onDeleteClass 
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'single' | 'batch'>('single');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newClass, setNewClass] = useState('');
  const [batchText, setBatchText] = useState('');
  const [importResults, setImportResults] = useState<string | null>(null);

  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [classNameInput, setClassNameInput] = useState('');
  const [classGradeInput, setClassGradeInput] = useState<Grade>('小班');

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername || !newClass || !newPassword) return;
    
    onCreateAccount({
      id: `u-${Date.now()}`,
      username: newUsername,
      password: newPassword,
      role: 'TEACHER',
      assignedClass: newClass
    });
    setNewUsername('');
    setNewPassword('');
    setNewClass('');
  };

  const handleBatchImport = () => {
    if (!batchText.trim()) return;
    
    const lines = batchText.trim().split('\n');
    const newAccounts: User[] = [];
    const newClassesToCreate: ClassRoom[] = [];
    const existingClassNames = classes.map(c => c.name);
    const addedClassNames = new Set<string>();

    lines.forEach((line, index) => {
      // 格式：姓名 班级 密码 学段(可选)
      const parts = line.split(/[\t,，\s]+/);
      if (parts.length < 2) return;

      const [name, className, password = '123456', grade = '小班'] = parts;

      // 如果班级不存在且未被添加到待创建列表，则创建
      if (!existingClassNames.includes(className) && !addedClassNames.has(className)) {
        newClassesToCreate.push({
          id: `c-batch-${Date.now()}-${index}`,
          name: className,
          grade: grade as Grade
        });
        addedClassNames.add(className);
      }

      newAccounts.push({
        id: `u-batch-${Date.now()}-${index}`,
        username: name,
        password: password,
        role: 'TEACHER',
        assignedClass: className
      });
    });

    if (newClassesToCreate.length > 0) onBatchCreateClasses(newClassesToCreate);
    onBatchCreateAccounts(newAccounts);

    setImportResults(`成功导入 ${newAccounts.length} 位教师，并自动创建了 ${newClassesToCreate.length} 个班级。`);
    setBatchText('');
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

  return (
    <div className="max-w-7xl mx-auto space-y-12 pb-24">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
        <div className="space-y-8">
          {/* 管理切换卡 */}
          <div className="bg-white p-2 rounded-[28px] border border-slate-100 flex shadow-sm">
             <button 
                onClick={() => setActiveSubTab('single')}
                className={`flex-1 py-3 rounded-[22px] text-xs font-black uppercase tracking-widest transition ${activeSubTab === 'single' ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-400'}`}
             >
                逐个开通
             </button>
             <button 
                onClick={() => setActiveSubTab('batch')}
                className={`flex-1 py-3 rounded-[22px] text-xs font-black uppercase tracking-widest transition ${activeSubTab === 'batch' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400'}`}
             >
                批量导入
             </button>
          </div>

          {activeSubTab === 'single' ? (
            <section className="bg-slate-900 p-8 rounded-[40px] shadow-2xl text-white">
              <div className="flex items-center gap-3 mb-6">
                 <div className="w-10 h-10 bg-indigo-500 text-white rounded-2xl flex items-center justify-center font-black">👨‍🏫</div>
                 <h4 className="text-xl font-black tracking-tight">手动开通教师账号</h4>
              </div>
              <form onSubmit={handleCreateAccount} className="space-y-4">
                 <input 
                    type="text" placeholder="教师姓名"
                    className="w-full p-4 bg-white/10 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-400 font-bold transition text-white"
                    value={newUsername} onChange={(e) => setNewUsername(e.target.value)} required
                 />
                 <input 
                    type="password" placeholder="设置初始密码"
                    className="w-full p-4 bg-white/10 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-400 font-bold transition text-white"
                    value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required
                 />
                 <select 
                    className="w-full p-4 bg-white/10 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-400 font-bold transition text-indigo-200 appearance-none"
                    value={newClass} onChange={(e) => setNewClass(e.target.value)} required
                 >
                    <option value="" className="text-slate-900">指派负责班级...</option>
                    {classes.map(c => <option key={c.id} value={c.name} className="text-slate-900">{c.name} ({c.grade})</option>)}
                 </select>
                 <button type="submit" className="w-full bg-indigo-500 hover:bg-indigo-400 text-white font-black py-4 rounded-2xl shadow-xl transition duration-300">
                    立即生成
                 </button>
              </form>
            </section>
          ) : (
            <section className="bg-white p-8 rounded-[40px] border border-indigo-100 shadow-xl shadow-indigo-500/5">
              <div className="flex items-center gap-3 mb-4">
                 <div className="w-10 h-10 bg-indigo-600 text-white rounded-2xl flex items-center justify-center font-black text-xs">CSV</div>
                 <h4 className="text-xl font-black text-slate-800 tracking-tight">批量导入教师</h4>
              </div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-4">格式：教师名 班级名 密码 学段</p>
              <textarea 
                 className="w-full h-48 p-4 bg-slate-50 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-xs mb-4"
                 placeholder="示例：&#10;张老师  小一班  123456  小班&#10;李老师  中二班  123456  中班"
                 value={batchText}
                 onChange={(e) => setBatchText(e.target.value)}
              />
              <button 
                 onClick={handleBatchImport}
                 className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl shadow-lg hover:bg-indigo-700 transition"
              >
                 执行批量开通
              </button>
              {importResults && (
                <p className="mt-4 p-3 bg-emerald-50 text-emerald-600 text-[10px] font-bold rounded-xl border border-emerald-100">{importResults}</p>
              )}
            </section>
          )}

          {/* 班级维护单项 */}
          <section className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
             <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center font-bold">🏫</div>
                <h4 className="text-xl font-black text-slate-800 tracking-tight">{editingClass ? '修改班级' : '手动新建班级'}</h4>
             </div>
             <form onSubmit={handleClassSubmit} className="space-y-4">
                <input 
                   type="text" placeholder="班级名称"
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
                <button type="submit" className="w-full bg-slate-800 text-white font-black py-4 rounded-2xl hover:bg-slate-900 transition">
                   {editingClass ? '确认修改' : '创建班级资产'}
                </button>
             </form>
          </section>
        </div>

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
              </div>
           </div>

           {/* 教师名录 */}
           <div className="bg-white rounded-[48px] border border-slate-100 p-10 shadow-sm">
              <h4 className="text-2xl font-black text-slate-900 mb-8 tracking-tighter">教职工账号名册</h4>
              <div className="overflow-hidden rounded-3xl border border-slate-50">
                 <table className="w-full text-left">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                       <tr>
                          <th className="px-6 py-4">姓名/账号</th>
                          <th className="px-6 py-4">负责班级</th>
                          <th className="px-6 py-4">角色</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                       {users.map(t => (
                          <tr key={t.id} className="hover:bg-slate-50 transition">
                             <td className="px-6 py-5">
                                <div className="flex items-center gap-3">
                                   <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs ${t.role === 'MANAGER' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-400'}`}>{t.username[0]}</div>
                                   <span className="font-bold text-slate-800">{t.username}</span>
                                </div>
                             </td>
                             <td className="px-6 py-5">
                                <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase ${t.assignedClass ? 'bg-indigo-50 text-indigo-600' : 'text-slate-300'}`}>
                                   {t.assignedClass || '全校权限'}
                                </span>
                             </td>
                             <td className="px-6 py-5">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t.role === 'MANAGER' ? '系统管理员' : '班级教师'}</span>
                             </td>
                          </tr>
                       ))}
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
