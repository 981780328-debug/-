
import React, { useState, useMemo, useEffect } from 'react';
import { 
  Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer, Radar as RadarArea,
  Tooltip as RechartsTooltip, LineChart, Line, XAxis, YAxis, CartesianGrid, Legend
} from 'recharts';
import { Student, ObservationRecord, EvaluationStandard, WeeklyLessonPlan } from '../types';
import { generateClassReport, generateWeeklyLessonPlan } from '../services/geminiService';

interface Props {
  students: Student[];
  records: ObservationRecord[];
  activeStandard: EvaluationStandard;
}

const DashboardView: React.FC<Props> = ({ students, records, activeStandard }) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [classReport, setClassReport] = useState<{ analysis: string; keyWeakness: string; actionPlan: string } | null>(null);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyLessonPlan | null>(null);
  const [selectedClass, setSelectedClass] = useState<string>('all');

  const filteredStudents = useMemo(() => 
    selectedClass === 'all' ? students : students.filter(s => s.className === selectedClass),
    [students, selectedClass]
  );

  const currentGrade = useMemo(() => {
    if (selectedClass === 'all') return '全园';
    return filteredStudents[0]?.grade || '未知年级';
  }, [selectedClass, filteredStudents]);

  const classes = useMemo(() => {
    const uniqueClasses = Array.from(new Set(students.map(s => s.className))).filter(Boolean);
    // If only one unique class exists, return just that class (Teacher view logic)
    if (uniqueClasses.length <= 1) {
      return uniqueClasses;
    }
    return ['all', ...uniqueClasses];
  }, [students]);

  // Make sure selectedClass defaults to the available class
  useEffect(() => {
    if (classes.length > 0 && !classes.includes(selectedClass)) {
      setSelectedClass(classes[0]);
    }
  }, [classes, selectedClass]);

  const filteredRecords = useMemo(() => {
    const studentIds = new Set(filteredStudents.map(s => s.id));
    return records.filter(r => studentIds.has(r.studentId));
  }, [records, filteredStudents]);

  // 改进的归一化函数，支持 0-100 分制展示，正确处理反向指标（如跑步秒数）
  const getNormalizedValue = (key: string, avg: number) => {
    if (avg === undefined || avg === null || isNaN(avg)) return 0;
    const metric = activeStandard.metrics.find(m => m.key === key);
    if (!metric) return avg;
    
    const { excellent, pass } = metric.thresholds;
    const isSmallerBetter = excellent < pass; // 越小越好（如：秒数）

    if (isSmallerBetter) {
      if (avg <= excellent) return 100;
      if (avg >= pass * 1.5) return 20;
      const range = pass - excellent;
      if (range === 0) return 50;
      return Math.min(100, Math.max(20, 100 - ((avg - excellent) / range) * 50)) || 0;
    } else {
      if (avg >= excellent) return 100;
      if (avg <= pass / 2) return 20;
      const range = excellent - pass;
      if (range === 0) return 50;
      return Math.min(100, Math.max(20, 50 + ((avg - pass) / range) * 40)) || 0;
    }
  };

  // Group records by date to calculate phase-based averages
  const phaseData = useMemo(() => {
    if (filteredRecords.length === 0) return [];
    
    // Group records by date
    const recordsByDate = filteredRecords.reduce((acc, record) => {
      const date = record.date;
      if (!acc[date]) acc[date] = [];
      acc[date].push(record);
      return acc;
    }, {} as Record<string, ObservationRecord[]>);

    // Sort dates
    const sortedDates = Object.keys(recordsByDate).sort();

    // Calculate averages for each date
    return sortedDates.map(date => {
      const dateRecords = recordsByDate[date];
      const phaseAvg: any = { date: date.slice(5) }; // Use MM-DD for display
      
      activeStandard.metrics.forEach(metric => {
        const vals = dateRecords.map(r => r.metrics[metric.key] || 0).filter(v => v > 0);
        if (vals.length > 0) {
          phaseAvg[metric.key] = vals.reduce((a, b) => a + b, 0) / vals.length;
        }
      });
      
      return phaseAvg;
    });
  }, [records, activeStandard]);

  // Use the latest records for the radar chart
  const latestAvgRadarData = useMemo(() => {
    if (filteredRecords.length === 0) return [];
    
    // Get the most recent record for each student
    const latestRecordsByStudent = new Map<string, ObservationRecord>();
    filteredRecords.forEach(record => {
      const existing = latestRecordsByStudent.get(record.studentId);
      if (!existing || record.date > existing.date) {
        latestRecordsByStudent.set(record.studentId, record);
      }
    });
    
    const latestRecords = Array.from(latestRecordsByStudent.values());

    return activeStandard.metrics.map(metric => {
      const vals = latestRecords.map(r => r.metrics[metric.key] || 0).filter(v => v > 0);
      const avg = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      return { 
        subject: metric.label, 
        A: getNormalizedValue(metric.key, avg), 
        raw: avg,
        unit: metric.unit
      };
    });
  }, [activeStandard, records]);

  const handleClassAI = async () => {
    if (filteredRecords.length === 0) return;
    setIsAnalyzing(true);
    try {
      const avgMetrics: Record<string, number> = {};
      activeStandard.metrics.forEach(m => {
        const vals = filteredRecords.map(r => r.metrics[m.key] || 0);
        avgMetrics[m.key] = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      });
      const result = await generateClassReport(
        selectedClass === 'all' ? "全园全景诊断" : `${selectedClass}班级诊断`, 
        avgMetrics, 
        activeStandard,
        currentGrade
      );
      setClassReport(result);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGeneratePlan = async () => {
    if (filteredRecords.length === 0) return;
    setIsGeneratingPlan(true);
    try {
      // Use existing report's weakness if available, otherwise generate a quick context
      const weaknessContext = classReport?.keyWeakness || "根据当前测评数据识别薄弱项";
      const plan = await generateWeeklyLessonPlan(
        selectedClass === 'all' ? '全园' : selectedClass,
        weaknessContext,
        activeStandard,
        currentGrade
      );
      setWeeklyPlan(plan);
    } catch (error) {
      console.error(error);
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const classComparisonData = useMemo(() => {
    const classStats = classes.filter(c => c !== 'all').map(className => {
      const classStudents = students.filter(s => s.className === className);
      const studentIds = new Set(classStudents.map(s => s.id));
      const classRecords = records.filter(r => studentIds.has(r.studentId));
      
      // Get latest record for each student in this class
      const latestRecordsByStudent = new Map<string, ObservationRecord>();
      classRecords.forEach(record => {
        const existing = latestRecordsByStudent.get(record.studentId);
        if (!existing || record.date > existing.date) {
          latestRecordsByStudent.set(record.studentId, record);
        }
      });
      const latestRecords = Array.from(latestRecordsByStudent.values());

      const stats: any = { name: className };
      activeStandard.metrics.forEach(m => {
        const vals = latestRecords.map(r => r.metrics[m.key] || 0).filter(v => v > 0);
        const avg = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
        stats[m.label] = getNormalizedValue(m.key, avg);
      });
      return stats;
    });
    return classStats;
  }, [students, records, activeStandard, classes]);

  return (
    <div className="space-y-8 pb-24 animate-in fade-in duration-500">
      {/* 打印专属页眉 */}
      <div className="hidden print:block mb-10 border-b-4 border-slate-900 pb-6">
         <div className="flex justify-between items-end">
            <div>
               <h1 className="text-4xl font-black text-slate-900 tracking-tighter">KidoSport 班级运动发展分析报告</h1>
               <p className="text-slate-500 font-bold mt-2 uppercase tracking-widest">Class Sports Development Analysis Report</p>
            </div>
            <div className="text-right">
               <p className="text-xs font-black text-slate-400 uppercase">报告生成日期</p>
               <p className="text-lg font-bold text-slate-900">{new Date().toLocaleDateString()}</p>
            </div>
         </div>
      </div>

      <div className="flex justify-between items-center gap-4 print:hidden">
        {classes.length > 1 && (
          <div className="flex bg-white p-1 rounded-2xl border border-slate-100 shadow-sm overflow-x-auto no-scrollbar max-w-full">
            {classes.map(c => (
              <button
                key={c}
                onClick={() => setSelectedClass(c)}
                className={`px-6 py-2 rounded-xl text-xs font-black transition whitespace-nowrap ${selectedClass === c ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-500 hover:bg-slate-50'}`}
              >
                {c === 'all' ? '全园概览' : c}
              </button>
            ))}
          </div>
        )}
        <button 
          onClick={() => window.print()}
          className="bg-white border border-slate-100 p-3 rounded-2xl shadow-sm hover:bg-slate-50 transition flex items-center gap-2 text-xs font-black text-slate-600 ml-auto"
        >
          <span>📄</span> 导出报告
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100">
          <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">
            {classes.length <= 1 || selectedClass !== 'all' ? '本班受测样本量' : '全园受测样本量'}
          </p>
          <h3 className="text-4xl font-black text-slate-800 tracking-tighter">{filteredStudents.length} <span className="text-sm">人</span></h3>
        </div>
        <div className="bg-indigo-600 p-8 rounded-[40px] shadow-2xl shadow-indigo-200 text-white overflow-hidden">
          <p className="text-indigo-200 text-[10px] font-black uppercase tracking-widest mb-1">活跃标准体系</p>
          <h3 className="text-lg font-black truncate leading-tight">{activeStandard.name}</h3>
        </div>
        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100">
          <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">观测维度</p>
          <h3 className="text-4xl font-black text-slate-800 tracking-tighter">{activeStandard.metrics.length} <span className="text-sm">项</span></h3>
        </div>
        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 flex flex-col justify-center">
          <button 
            onClick={handleClassAI}
            disabled={isAnalyzing || records.length === 0}
            className="w-full h-full bg-slate-900 text-white rounded-3xl font-black text-xs uppercase tracking-widest hover:bg-indigo-600 transition disabled:opacity-20"
          >
            {isAnalyzing ? "AI 计算逻辑中..." : "生成群体诊断报告"}
          </button>
        </div>
      </div>

      {classReport && (
        <div className="bg-white p-10 rounded-[48px] border border-indigo-100 shadow-xl shadow-indigo-500/5 animate-in slide-in-from-top-4">
          <div className="flex justify-between items-start mb-8">
            <h4 className="text-2xl font-black text-slate-900 tracking-tighter flex items-center gap-3">
              <span className="w-8 h-8 bg-indigo-600 text-white rounded-lg flex items-center justify-center text-sm">AI</span>
              基于《指南》标准的班级深度分析
            </h4>
            <button onClick={() => setClassReport(null)} className="text-slate-300 hover:text-rose-500 font-black transition">✕</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
             <div className="space-y-2">
                <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">群体现状解读</p>
                <p className="text-sm font-bold text-slate-700 leading-relaxed">{classReport.analysis}</p>
             </div>
             <div className="bg-rose-50 p-6 rounded-3xl border border-rose-100">
                <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest mb-2">发展薄弱环节</p>
                <p className="text-sm font-bold text-rose-900">{classReport.keyWeakness}</p>
             </div>
             <div className="bg-emerald-50 p-6 rounded-3xl border border-emerald-100">
                <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-2">课程调整建议</p>
                <p className="text-sm font-bold text-emerald-900">{classReport.actionPlan}</p>
             </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-10 rounded-[48px] shadow-sm border border-slate-100">
          <h4 className="text-2xl font-black text-slate-900 tracking-tighter uppercase mb-2">动作发展与素质全景</h4>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-8">
            数据归一化展示：100分为标准上限，50分为合格基准
          </p>
            <div className="h-[500px]">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={latestAvgRadarData}>
                  <PolarGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                  <PolarAngleAxis 
                    dataKey="subject" 
                    tick={{ fill: '#475569', fontSize: 11, fontWeight: 700 }} 
                  />
                  <RadarArea 
                    name="班级均值" 
                    dataKey="A" 
                    stroke="#4f46e5" 
                    strokeWidth={3} 
                    fill="#4f46e5" 
                    fillOpacity={0.3} 
                    dot={{ r: 4, fill: '#4f46e5', strokeWidth: 2, stroke: '#fff' }}
                    activeDot={{ r: 6, fill: '#4f46e5', strokeWidth: 0 }}
                  />
                  <RechartsTooltip 
                    cursor={false}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-slate-900 border border-slate-700 text-white p-4 rounded-2xl shadow-xl">
                            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-2">{data.subject}</p>
                            <p className="text-2xl font-black">{data.raw != null && !isNaN(data.raw) ? Number(data.raw).toFixed(1) : '0.0'} <span className="text-xs font-bold text-slate-400">{data.unit}</span></p>
                            <div className="mt-2 text-[10px] font-bold text-slate-400 flex items-center justify-between">
                              <span>归一化得分</span>
                              <span className="text-white">{data.A != null && !isNaN(data.A) ? Number(data.A).toFixed(0) : '0'} / 100</span>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
        </div>

        <div className="bg-white p-10 rounded-[48px] border border-slate-100 shadow-sm overflow-hidden flex flex-col">
          <h4 className="text-2xl font-black text-slate-900 tracking-tighter uppercase mb-6">指标定义与阈值</h4>
          <div className="space-y-3 overflow-y-auto flex-1 pr-2">
            {activeStandard.metrics.map(m => (
              <div key={m.key} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between group hover:border-indigo-300 transition">
                <div className="flex items-center gap-3">
                  <div className="text-2xl">{m.icon}</div>
                  <div>
                    <p className="text-xs font-black text-slate-800">{m.label}</p>
                    <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest">单位: {m.unit}</p>
                  </div>
                </div>
                <div className="text-right">
                   <p className="text-[8px] font-black text-emerald-500 uppercase tracking-widest">优: {m.thresholds.excellent}</p>
                   <p className="text-[8px] font-black text-indigo-500 uppercase tracking-widest">及: {m.thresholds.pass}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {phaseData.length > 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white p-10 rounded-[48px] shadow-sm border border-slate-100">
            <h4 className="text-2xl font-black text-slate-900 tracking-tighter uppercase mb-2">阶段性变化趋势</h4>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-8">
              展示不同测评日期的平均水平变化
            </p>
            <div className="h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={phaseData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{fontSize: 10, fontWeight: 700}} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <RechartsTooltip />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold' }} />
                  {activeStandard.metrics.map((m, i) => (
                    <Line 
                      key={m.key} 
                      type="monotone" 
                      dataKey={m.key} 
                      name={m.label} 
                      stroke={['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#f43f5e', '#84cc16'][i % 8]} 
                      strokeWidth={3} 
                      dot={{r: 4}} 
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {classes.length > 2 && (
            <div className="bg-white p-10 rounded-[48px] shadow-sm border border-slate-100">
              <h4 className="text-2xl font-black text-slate-900 tracking-tighter uppercase mb-2">班级水平横向对比</h4>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-8">
                各班级在不同指标上的归一化得分对比
              </p>
              <div className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="70%" data={activeStandard.metrics.map(m => ({
                    subject: m.label,
                    ...classComparisonData.reduce((acc, curr) => ({ ...acc, [curr.name]: curr[m.label] }), {})
                  }))}>
                    <PolarGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: '#475569', fontSize: 10, fontWeight: 700 }} />
                    {classComparisonData.map((c, i) => (
                      <RadarArea 
                        key={c.name}
                        name={c.name} 
                        dataKey={c.name} 
                        stroke={['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#f43f5e', '#84cc16'][i % 8]} 
                        strokeWidth={2} 
                        fill={['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#f43f5e', '#84cc16'][i % 8]} 
                        fillOpacity={0.15} 
                        dot={{ r: 3, fill: '#fff', strokeWidth: 2 }}
                      />
                    ))}
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', paddingTop: '20px' }} />
                    <RechartsTooltip 
                      cursor={false}
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)' }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AI 智能周教案展示 */}
      {classReport && (
        <div className="mt-12 space-y-8">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-3xl font-black text-slate-900 tracking-tighter uppercase">AI 智能针对性教案</h3>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">基于班级薄弱项自动生成的运动干预方案</p>
            </div>
            {!weeklyPlan ? (
              <button 
                onClick={handleGeneratePlan}
                disabled={isGeneratingPlan}
                className="bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black shadow-xl shadow-indigo-600/20 hover:bg-indigo-700 transition disabled:opacity-50 flex items-center gap-2"
              >
                {isGeneratingPlan ? '正在构思教案...' : '🚀 生成本周针对性教案'}
              </button>
            ) : (
              <button 
                onClick={() => setWeeklyPlan(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm"
              >
                重置教案
              </button>
            )}
          </div>

          {weeklyPlan && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
              {weeklyPlan.sessions.map((session, idx) => (
                <div key={idx} className="bg-white rounded-[40px] border border-slate-100 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-500 group">
                  <div className="bg-slate-900 p-6 text-white">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400">{session.day}</span>
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{session.duration}</span>
                    </div>
                    <h5 className="text-xl font-black tracking-tight">{session.theme}</h5>
                  </div>
                  <div className="p-8 space-y-6">
                    <div>
                      <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-2">准备活动</p>
                      <p className="text-sm text-slate-600 leading-relaxed font-medium">{session.warmUp}</p>
                    </div>
                    <div className="space-y-3">
                      <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-2">核心训练</p>
                      {session.coreActivities.map((act, i) => (
                        <div key={i} className="flex gap-3 items-start">
                          <div className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">{i+1}</div>
                          <p className="text-sm text-slate-700 leading-relaxed font-bold">{act}</p>
                        </div>
                      ))}
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">放松整理</p>
                      <p className="text-sm text-slate-500 leading-relaxed italic">{session.coolDown}</p>
                    </div>
                    <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">器材: {session.equipment}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DashboardView;
