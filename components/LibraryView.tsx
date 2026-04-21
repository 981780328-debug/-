
import React, { useState, useMemo, useEffect } from 'react';
import { getRecommendedGames } from '../services/geminiService';
import { EvaluationStandard, Student, ObservationRecord } from '../types';

interface Props {
  activeStandard: EvaluationStandard;
  students: Student[];
  records: ObservationRecord[];
}

const LibraryView: React.FC<Props> = ({ activeStandard, students, records }) => {
  const [games, setGames] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [analysisTip, setAnalysisTip] = useState<string>('');

  // 动态生成分类
  const categories = useMemo(() => [
    { id: 'all', name: '全能挑战', icon: '🌈' },
    ...activeStandard.metrics.map(m => ({
      id: m.key,
      name: m.label,
      icon: m.icon
    }))
  ], [activeStandard]);

  const handleRecommend = async (metricLabel: string) => {
    setLoading(true);
    try {
      const result = await getRecommendedGames(metricLabel);
      setGames(result);
    } finally {
      setLoading(false);
    }
  };

  const getNormalizedValue = (key: string, avg: number) => {
    const metric = activeStandard.metrics.find(m => m.key === key);
    if (!metric) return avg;
    
    const { excellent, pass } = metric.thresholds;
    const isSmallerBetter = excellent < pass;

    if (isSmallerBetter) {
      if (avg <= excellent) return 100;
      if (avg >= pass * 1.5) return 20;
      const range = pass - excellent;
      return Math.min(100, Math.max(20, 100 - ((avg - excellent) / range) * 50));
    } else {
      if (avg >= excellent) return 100;
      if (avg <= pass / 2) return 20;
      const range = excellent - pass;
      return Math.min(100, Math.max(20, 50 + ((avg - pass) / range) * 40));
    }
  };

  useEffect(() => {
    if (selectedStudentId) {
      const student = students.find(s => s.id === selectedStudentId);
      const studentRecords = records.filter(r => r.studentId === selectedStudentId);
      if (student && studentRecords.length > 0) {
        // Find latest record
        const latestRecord = studentRecords.reduce((latest, current) => 
          new Date(current.date) > new Date(latest.date) ? current : latest
        , studentRecords[0]);

        // Calculate weakest metric
        let weakestKey = 'all';
        let lowestScore = 101;
        
        activeStandard.metrics.forEach(m => {
           const val = latestRecord.metrics[m.key];
           if (val !== undefined && val !== null) {
              const score = getNormalizedValue(m.key, val);
              if (score < lowestScore) {
                 lowestScore = score;
                 weakestKey = m.key;
              }
           }
        });

        const weakestCategory = categories.find(c => c.id === weakestKey);
        
        if (weakestCategory && weakestCategory.id !== 'all') {
           setAnalysisTip(`基于 ${student.name} 最近一次测评记录，其在【${weakestCategory.name}】方面较为薄弱（归一化等位分约 ${lowestScore.toFixed(0)}），已为您智能推荐相应的针对性干预游戏。`);
           setSelectedCategory(weakestCategory.id);
           handleRecommend(weakestCategory.name);
        } else {
           setAnalysisTip(`未找到足够的数据来分析 ${student.name} 的薄弱项，已为您默认推荐全能挑战游戏。`);
           setSelectedCategory('all');
           handleRecommend('全能挑战');
        }
      } else if (student) {
        setAnalysisTip(`${student.name} 尚无测评记录，已为您默认推荐全能挑战游戏。`);
        setSelectedCategory('all');
        handleRecommend('全能挑战');
      }
    } else {
      setAnalysisTip('');
    }
  }, [selectedStudentId, students, records, activeStandard]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm">
         <div>
            <h3 className="text-xl font-black text-slate-900 tracking-tighter mb-2">选择评测对象进行智能分析</h3>
            <p className="text-xs text-slate-400 font-bold">可以手动选择分类，或选择任意名册中的幼儿由 AI 直接分析其成长档案薄弱项。</p>
         </div>
         <div className="w-full md:w-64">
           <select 
             value={selectedStudentId}
             onChange={(e) => setSelectedStudentId(e.target.value)}
             className="w-full bg-slate-50 border-none rounded-2xl py-3 px-4 font-bold text-slate-700 outline-none focus:ring-4 focus:ring-indigo-100 transition"
           >
             <option value="">- 手动自选指标分类 -</option>
             {students.map(s => (
               <option key={s.id} value={s.id}>{s.name} ({s.className})</option>
             ))}
           </select>
         </div>
      </div>

      {analysisTip && (
        <div className="bg-indigo-50 border border-indigo-100 p-6 rounded-[32px] flex items-start gap-4 animate-in slide-in-from-top-4 duration-500">
           <div className="text-2xl mt-1">🤖</div>
           <div>
              <h4 className="text-sm font-black text-indigo-900 uppercase tracking-widest mb-1">AI 档案剖析</h4>
              <p className="text-indigo-600 font-bold leading-relaxed">{analysisTip}</p>
           </div>
        </div>
      )}

      <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar">
        {categories.map(cat => (
          <button
            key={cat.id}
            onClick={() => {
              setSelectedStudentId('');
              setSelectedCategory(cat.id);
              handleRecommend(cat.name);
            }}
            className={`px-8 py-4 rounded-[24px] whitespace-nowrap font-black flex items-center gap-3 transition-all duration-300 ${selectedCategory === cat.id ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/20' : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-100'}`}
          >
            <span className="text-xl">{cat.icon}</span>
            <span className="text-sm tracking-tight">{cat.name}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          [1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-[40px] p-10 border border-slate-100 animate-pulse space-y-6">
               <div className="h-8 w-1/2 bg-slate-100 rounded-2xl"></div>
               <div className="space-y-3">
                  <div className="h-4 w-full bg-slate-50 rounded-lg"></div>
                  <div className="h-4 w-5/6 bg-slate-50 rounded-lg"></div>
               </div>
            </div>
          ))
        ) : games.length > 0 ? (
          games.map((game, idx) => (
            <div key={idx} className="bg-white rounded-[40px] p-10 border border-slate-100 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 group relative overflow-hidden flex flex-col h-full">
              <div className="absolute top-0 right-0 p-10 opacity-[0.03] group-hover:scale-150 transition-transform duration-700 pointer-events-none text-9xl">
                 {categories.find(c => c.id === selectedCategory)?.icon || '🏸'}
              </div>
              <div className="mb-6">
                 <span className="text-[10px] font-black uppercase tracking-widest text-indigo-500 bg-indigo-50 px-4 py-2 rounded-full border border-indigo-100">
                   {activeStandard.name} 推荐方案
                 </span>
              </div>
              <h4 className="text-2xl font-black text-slate-800 mb-4 tracking-tighter group-hover:text-indigo-600 transition">{game.title}</h4>
              <div className="space-y-6 flex-1 flex flex-col justify-between">
                <div>
                   <p className="text-slate-400 font-black mb-2 uppercase tracking-widest text-[10px]">游戏玩法</p>
                   <p className="text-sm font-bold text-slate-600 leading-relaxed">{game.play}</p>
                </div>
                <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 space-y-3 mt-4">
                   <div className="flex justify-between items-center text-xs font-bold">
                      <span className="text-slate-400">所需器材</span>
                      <span className="text-slate-900">{game.materials}</span>
                   </div>
                   <div className="flex justify-between items-center text-xs font-bold">
                      <span className="text-slate-400">难度建议</span>
                      <span className="px-2 py-0.5 bg-white rounded-lg shadow-sm">{game.diff}</span>
                   </div>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full py-32 bg-slate-100/30 rounded-[60px] border-4 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400">
             <div className="text-6xl mb-6 opacity-30">📂</div>
             <p className="text-xl font-black italic">选择名册中的幼儿，或点击上方指标分类，AI 将为您检索适配该体系的干预方案</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default LibraryView;
