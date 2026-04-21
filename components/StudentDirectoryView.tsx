
import React, { useState, useMemo } from 'react';
import { Student } from '../types';

interface Props {
  students: Student[];
  onSelectStudent: (id: string) => void;
}

const StudentDirectoryView: React.FC<Props> = ({ students, onSelectStudent }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'birthDate'>('name');

  const filteredStudents = useMemo(() => {
    return students
      .filter(s => s.name.includes(searchTerm) || s.className.includes(searchTerm))
      .sort((a, b) => sortBy === 'name' ? a.name.localeCompare(b.name) : b.birthDate.localeCompare(a.birthDate));
  }, [students, searchTerm, sortBy]);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full">
          <input 
            type="text" 
            placeholder="搜索姓名或班级..." 
            className="w-full pl-12 pr-4 py-3 bg-slate-50 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filteredStudents.map(student => (
          <div 
            key={student.id}
            onClick={() => onSelectStudent(student.id)}
            className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-500 cursor-pointer group"
          >
            <div className="flex items-center gap-4 mb-4">
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shadow-inner ${student.gender === '男' ? 'bg-blue-50' : 'bg-pink-50'}`}>
                {student.gender === '男' ? '👦' : '👧'}
              </div>
              <div>
                <h4 className="font-black text-slate-800 text-lg group-hover:text-indigo-600 transition">{student.name}</h4>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{student.className} · {student.grade}</p>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-400">出生年月</span>
                <span className="text-slate-600">{student.birthDate}</span>
              </div>
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-400">年龄</span>
                <span className="text-slate-600">{student.age ? `${student.age}岁` : '-'}</span>
              </div>
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-400">身高</span>
                <span className="text-slate-600">{student.height ? `${student.height}cm` : '-'}</span>
              </div>
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-400">体重</span>
                <span className="text-slate-600">{student.weight ? `${student.weight}kg` : '-'}</span>
              </div>
              <div className="pt-4 mt-2 border-t border-slate-50">
                <button className="w-full py-2 bg-slate-50 group-hover:bg-indigo-600 group-hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition">查看成长档案</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default StudentDirectoryView;
