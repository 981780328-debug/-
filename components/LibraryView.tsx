
import React, { useState, useMemo } from 'react';
import { getRecommendedGames } from '../services/geminiService';
import { EvaluationStandard } from '../types';

interface Props {
  activeStandard: EvaluationStandard;
}

const LibraryView: React.FC<Props> = ({ activeStandard }) => {
  const [games, setGames] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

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

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar">
        {categories.map(cat => (
          <button
            key={cat.id}
            onClick={() => {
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
            <div key={idx} className="bg-white rounded-[40px] p-10 border border-slate-100 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 group relative overflow-hidden">
              <div className="absolute top-0 right-0 p-10 opacity-[0.03] group-hover:scale-150 transition-transform duration-700 pointer-events-none text-9xl">
                 {categories.find(c => c.id === selectedCategory)?.icon || '🏸'}
              </div>
              <div className="mb-6">
                 <span className="text-[10px] font-black uppercase tracking-widest text-indigo-500 bg-indigo-50 px-4 py-2 rounded-full border border-indigo-100">
                   {activeStandard.name} 推荐方案
                 </span>
              </div>
              <h4 className="text-2xl font-black text-slate-800 mb-4 tracking-tighter group-hover:text-indigo-600 transition">{game.title}</h4>
              <div className="space-y-6">
                <div>
                   <p className="text-slate-400 font-black mb-2 uppercase tracking-widest text-[10px]">游戏玩法</p>
                   <p className="text-sm font-bold text-slate-600 leading-relaxed">{game.play}</p>
                </div>
                <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 space-y-3">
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
             <p className="text-xl font-black italic">点击上方指标分类，AI 将为您检索适配该体系的干预方案</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default LibraryView;
