
import React, { useState, useMemo } from 'react';
import { Student, HomeExerciseLog } from '../types';
import { api } from '../src/api';

interface Props {
  students: Student[];
  logs: HomeExerciseLog[];
  onRefresh: () => void;
  currentUserRole: string;
}

const HomeExerciseView: React.FC<Props> = ({ students, logs, onRefresh, currentUserRole }) => {
  const [showForm, setShowForm] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<string>(students[0]?.id || '');
  const [form, setForm] = useState<Partial<HomeExerciseLog>>({
    date: new Date().toISOString().split('T')[0],
    activityName: '',
    duration: 30,
    notes: ''
  });

  const filteredLogs = useMemo(() => {
    if (currentUserRole === 'PARENT') {
      // In a real app, we'd filter by the parent's linked children
      return logs;
    }
    return logs;
  }, [logs, currentUserRole]);

  const handleSave = async () => {
    if (!selectedStudent || !form.activityName) return;
    try {
      await api.homeExerciseLogs.create({
        ...form,
        id: `log-${Date.now()}`,
        studentId: selectedStudent
      });
      setShowForm(false);
      onRefresh();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-2xl font-black text-slate-800 tracking-tight">家园共育：家庭运动打卡</h3>
          <p className="text-slate-400 font-medium text-sm">记录孩子在家的运动点滴，促进家园同步发展</p>
        </div>
        <button 
          onClick={() => setShowForm(true)}
          className="bg-indigo-600 text-white px-8 py-4 rounded-[24px] font-black shadow-xl shadow-indigo-600/20 hover:bg-indigo-700 transition"
        >
          + 记录今日运动
        </button>
      </div>

      {showForm && (
        <div className="bg-white p-10 rounded-[40px] border-2 border-indigo-100 shadow-2xl space-y-6 animate-in zoom-in-95 duration-300">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">选择幼儿</label>
              <select 
                value={selectedStudent} 
                onChange={e => setSelectedStudent(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-sm"
              >
                {students.map(s => <option key={s.id} value={s.id}>{s.name} ({s.className})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">运动日期</label>
              <input 
                type="date" 
                value={form.date} 
                onChange={e => setForm({...form, date: e.target.value})}
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">运动时长 (分钟)</label>
              <input 
                type="number" 
                value={form.duration} 
                onChange={e => setForm({...form, duration: Number(e.target.value)})}
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">运动项目名称</label>
            <input 
              type="text" 
              placeholder="例如：跳绳、拍球、户外散步..."
              value={form.activityName} 
              onChange={e => setForm({...form, activityName: e.target.value})}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-sm"
            />
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">运动心得 / 备注</label>
            <textarea 
              placeholder="记录一下孩子的表现或有趣瞬间..."
              value={form.notes} 
              onChange={e => setForm({...form, notes: e.target.value})}
              className="w-full bg-slate-50 border border-slate-200 rounded-3xl px-4 py-3 font-bold text-sm h-32"
            />
          </div>
          <div className="flex justify-end gap-4">
            <button onClick={() => setShowForm(false)} className="px-8 py-3 rounded-2xl font-black text-slate-400 hover:bg-slate-50 transition">取消</button>
            <button onClick={handleSave} className="px-10 py-3 bg-indigo-600 text-white rounded-2xl font-black shadow-lg shadow-indigo-600/20 hover:bg-indigo-700 transition">发布打卡</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredLogs.map(log => {
          const student = students.find(s => s.id === log.studentId);
          return (
            <div key={log.id} className="bg-white rounded-[40px] p-8 border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-500 group">
              <div className="flex justify-between items-start mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-black">
                    {student?.name[0] || '?'}
                  </div>
                  <div>
                    <p className="font-black text-slate-800 text-sm">{student?.name || '未知幼儿'}</p>
                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{log.date}</p>
                  </div>
                </div>
                <span className="bg-emerald-50 text-emerald-600 text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest">
                  {log.duration} MIN
                </span>
              </div>
              <h4 className="text-xl font-black text-slate-800 mb-3 group-hover:text-indigo-600 transition">{log.activityName}</h4>
              <p className="text-sm text-slate-500 font-medium leading-relaxed italic">
                “ {log.notes || '今日坚持运动，表现很棒！'} ”
              </p>
              <div className="mt-6 pt-6 border-t border-slate-50 flex justify-between items-center">
                <div className="flex -space-x-2">
                  {[1,2,3].map(i => (
                    <div key={i} className="w-6 h-6 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center text-[8px]">❤️</div>
                  ))}
                </div>
                <button className="text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:underline">查看详情</button>
              </div>
            </div>
          );
        })}
        {filteredLogs.length === 0 && (
          <div className="col-span-full py-32 bg-slate-50 rounded-[60px] border-4 border-dashed border-slate-100 flex flex-col items-center justify-center text-slate-300">
            <div className="text-6xl mb-6 opacity-20">🏃‍♂️</div>
            <p className="text-xl font-black italic">暂无家庭运动记录，快来开启第一次打卡吧！</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default HomeExerciseView;
