
import React, { useState, useMemo, useEffect } from 'react';
import { 
  Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer, Radar as RadarArea, 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';
import { Student, ObservationRecord, EvaluationStandard } from '../types';
import { generateIndividualReport, IndividualReportResponse } from '../services/geminiService';

interface Props {
  students: Student[];
  records: ObservationRecord[];
  activeStandard: EvaluationStandard;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}

const ReportView: React.FC<Props> = ({ students, records, activeStandard, selectedId, onSelect }) => {
  const [selectedStudent, setSelectedStudent] = useState<string>(selectedId || students[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<IndividualReportResponse | null>(null);

  // Sync prop selection to internal state
  useEffect(() => {
    if (selectedId) {
      setSelectedStudent(selectedId);
    }
  }, [selectedId]);

  const student = students.find(s => s.id === selectedStudent);
  const studentRecords = useMemo(() => 
    records.filter(r => r.studentId === selectedStudent).sort((a, b) => a.date.localeCompare(b.date)),
    [records, selectedStudent]
  );
  
  const latestRecord = studentRecords[studentRecords.length - 1];

  const normalize = (key: string, val: number) => {
    const metric = activeStandard.metrics.find(m => m.key === key);
    if (!metric) return val;
    const range = metric.thresholds.excellent - metric.thresholds.pass;
    return range === 0 ? 50 : Math.min(100, Math.max(10, 50 + ((val - metric.thresholds.pass) / range) * 40));
  };

  const currentRadarData = latestRecord ? Object.entries(latestRecord.metrics).map(([key, value]) => {
    const metric = activeStandard.metrics.find(m => m.key === key);
    return {
      subject: metric?.label || key,
      value: normalize(key, value as number),
      originalValue: value as number,
      unit: metric?.unit || ''
    };
  }) : [];

  const trendData = useMemo(() => {
    return studentRecords.map(r => ({
      date: r.date.slice(5),
      ...r.metrics
    }));
  }, [studentRecords]);

  const handleGenerateAIReport = async () => {
    if (!student || !latestRecord) return;
    setLoading(true);
    try {
      const result = await generateIndividualReport(student, latestRecord, activeStandard);
      setReport(result);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => window.print();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 print:block">
      {/* 侧边名录 - 打印时隐藏 */}
      <div className="lg:col-span-1 bg-white rounded-3xl border border-slate-100 overflow-hidden flex flex-col h-[700px] shadow-sm print:hidden">
        <div className="p-5 border-b bg-slate-50/50 flex justify-between items-center">
           <h3 className="font-black text-slate-800 tracking-tight">档案搜索</h3>
        </div>
        <div className="divide-y overflow-y-auto flex-1">
          {students.map(s => (
            <button
              key={s.id}
              onClick={() => { 
                setSelectedStudent(s.id); 
                setReport(null); 
                onSelect?.(s.id);
              }}
              className={`w-full p-5 flex items-center gap-4 hover:bg-slate-50 transition ${selectedStudent === s.id ? 'bg-indigo-50/50 border-r-4 border-indigo-600' : ''}`}
            >
               <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black ${s.gender === '男' ? 'bg-blue-100 text-blue-600' : 'bg-pink-100 text-pink-600'}`}>
                  {s.name[0]}
               </div>
               <div className="text-left">
                  <p className="font-bold text-slate-800 text-sm">{s.name}</p>
                  <p className="text-[9px] text-slate-400 font-bold uppercase">{s.className}</p>
               </div>
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-3 space-y-6 print:w-full">
        {student && latestRecord ? (
          <div className="space-y-6">
            <div className="bg-white rounded-[40px] border border-slate-100 p-8 shadow-sm">
               <div className="flex flex-col md:flex-row justify-between items-start gap-6 mb-8">
                  <div className="flex items-center gap-6">
                    <div className="text-6xl">{student.gender === '男' ? '👦' : '👧'}</div>
                    <div>
                      <h3 className="text-3xl font-black text-slate-900 tracking-tighter">{student.name} 的运动档案</h3>
                      <div className="flex gap-2 mt-2">
                         <span className="bg-indigo-600 text-white text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest">{student.grade}</span>
                         <span className="bg-slate-100 text-slate-500 text-[9px] font-bold px-3 py-1 rounded-full uppercase tracking-widest">{student.birthDate}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2 w-full md:w-auto print:hidden">
                    <button onClick={handlePrint} className="flex-1 bg-slate-100 text-slate-600 px-6 py-4 rounded-2xl font-bold hover:bg-slate-200 transition">打印报告</button>
                    <button 
                      onClick={handleGenerateAIReport}
                      disabled={loading}
                      className="flex-1 bg-slate-900 text-white px-6 py-4 rounded-2xl font-bold hover:bg-indigo-600 transition shadow-xl flex items-center justify-center gap-2"
                    >
                      {loading && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>}
                      {loading ? "分析中..." : "AI 深度解读"}
                    </button>
                  </div>
               </div>

               <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                  <div className="bg-slate-50 rounded-3xl p-6">
                    <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">综合能力雷达图</h5>
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart data={currentRadarData}>
                          <PolarGrid stroke="#e2e8f0" />
                          <PolarAngleAxis dataKey="subject" tick={{ fill: '#475569', fontSize: 10, fontWeight: 800 }} />
                          <RadarArea name="成绩" dataKey="value" stroke="#4f46e5" strokeWidth={3} fill="#4f46e5" fillOpacity={0.1} />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  
                  <div className="bg-slate-50 rounded-3xl p-6">
                    <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">历史成长趋势</h5>
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={trendData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                          <XAxis dataKey="date" tick={{fontSize: 10, fontWeight: 700}} axisLine={false} tickLine={false} />
                          <YAxis hide />
                          <Tooltip />
                          {activeStandard.metrics.slice(0, 3).map((m, i) => (
                            <Line key={m.key} type="monotone" dataKey={m.key} name={m.label} stroke={['#4f46e5', '#10b981', '#f59e0b'][i]} strokeWidth={3} dot={{r: 4}} />
                          ))}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
               </div>
            </div>

            {report && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-6 duration-700">
                <div className="bg-white rounded-[40px] border border-indigo-100 p-8 shadow-sm">
                   <div className="flex items-center gap-4 mb-6">
                      <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white text-xl shadow-lg">🧠</div>
                      <h4 className="text-xl font-black text-slate-900 tracking-tighter">AI 专家深度解读</h4>
                   </div>
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="bg-emerald-50 p-6 rounded-3xl border border-emerald-100">
                        <div className="flex items-center gap-2 mb-2">
                           <span className="text-lg">💪</span>
                           <p className="text-[10px] font-black text-emerald-600 uppercase">优势分析</p>
                        </div>
                        <p className="text-sm font-bold text-emerald-900 leading-relaxed">{report.strengths}</p>
                      </div>
                      <div className="bg-amber-50 p-6 rounded-3xl border border-amber-100">
                        <div className="flex items-center gap-2 mb-2">
                           <span className="text-lg">🎯</span>
                           <p className="text-[10px] font-black text-amber-600 uppercase">提升策略</p>
                        </div>
                        <p className="text-sm font-bold text-amber-900 leading-relaxed">{report.improvements}</p>
                      </div>
                   </div>
                   <div className="mt-6 pt-6 border-t border-slate-100 italic text-slate-600 font-medium text-center">
                      “ {report.summary} ”
                   </div>
                </div>

                {/* 个性化运动建议方案 */}
                <div className="bg-white rounded-[40px] border border-slate-100 p-8 shadow-sm">
                   <div className="flex items-center gap-4 mb-8">
                      <div className="w-12 h-12 bg-rose-500 rounded-2xl flex items-center justify-center text-white text-xl shadow-lg">🏸</div>
                      <h4 className="text-xl font-black text-slate-900 tracking-tighter">个性化运动方案推荐</h4>
                   </div>
                   
                   <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {report.recommendedGames?.map((game, idx) => (
                        <div key={idx} className="bg-slate-50 p-6 rounded-[32px] border border-slate-100 hover:border-indigo-300 hover:shadow-xl transition-all duration-500 flex flex-col group">
                           <div className="flex justify-between items-start mb-4">
                              <span className="bg-indigo-600 text-white text-[8px] font-black px-2 py-1 rounded-full uppercase tracking-widest">推荐方案 {idx + 1}</span>
                              <span className="text-[10px] font-bold text-slate-400">{game.duration}</span>
                           </div>
                           <h5 className="font-black text-slate-800 text-lg mb-2 group-hover:text-indigo-600 transition">{game.title}</h5>
                           <p className="text-[10px] font-bold text-indigo-500 mb-4 uppercase tracking-tight flex items-center gap-1">
                              <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
                              目标：{game.target}
                           </p>
                           <p className="text-xs text-slate-600 leading-relaxed flex-1">
                              {game.play}
                           </p>
                           <div className="mt-6 pt-4 border-t border-slate-200">
                              <button className="w-full py-2.5 bg-white text-slate-900 border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition">查看教学视频</button>
                           </div>
                        </div>
                      ))}
                   </div>
                </div>

                <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-[40px] p-10 text-white shadow-2xl relative overflow-hidden">
                   <div className="absolute top-0 right-0 p-8 opacity-10">
                      <svg width="100" height="100" viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z"/></svg>
                   </div>
                   <h4 className="text-2xl font-black mb-6 tracking-tighter flex items-center gap-3">
                     <span className="text-3xl">💌</span> 家园共育建议
                   </h4>
                   <p className="text-indigo-50 text-lg leading-relaxed font-medium mb-8">
                      {report.parentTips || "正在为您制定家庭运动计划..."}
                   </p>
                   <div className="flex flex-wrap gap-4">
                      <div className="bg-white/10 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/20">
                         <p className="text-[8px] font-black uppercase tracking-widest text-indigo-200">本周目标</p>
                         <p className="text-sm font-bold">每日户外身体活动 60 分钟</p>
                      </div>
                      <div className="bg-white/10 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/20">
                         <p className="text-[8px] font-black uppercase tracking-widest text-indigo-200">配套环境</p>
                         <p className="text-sm font-bold">安全平整的户外游戏区</p>
                      </div>
                   </div>
                   <div className="mt-10 flex justify-between items-end border-t border-white/10 pt-8">
                      <div>
                        <p className="text-xs font-bold text-indigo-100">扫码查看详细互动视频</p>
                        <div className="w-20 h-20 bg-white mt-2 p-2 rounded-xl">
                           <div className="w-full h-full bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 font-bold text-center">AI<br/>QR Code</div>
                        </div>
                      </div>
                      <p className="text-[10px] font-black uppercase tracking-widest opacity-40">KidoSport Smart Parenting System</p>
                   </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-slate-300 p-20 bg-white rounded-[40px] border border-dashed border-slate-200">
            <div className="w-24 h-24 mb-6 opacity-20">
               <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>
            </div>
            <p className="text-xl font-black italic">请从左侧选择一名幼儿以加载成长档案</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportView;
