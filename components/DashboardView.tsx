
import React, { useState, useMemo } from 'react';
import { 
  Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer, Radar as RadarArea,
  Tooltip as RechartsTooltip
} from 'recharts';
import { Student, ObservationRecord, EvaluationStandard } from '../types';
import { generateClassReport } from '../services/geminiService';

interface Props {
  students: Student[];
  records: ObservationRecord[];
  activeStandard: EvaluationStandard;
}

const DashboardView: React.FC<Props> = ({ students, records, activeStandard }) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [classReport, setClassReport] = useState<{ analysis: string; keyWeakness: string; actionPlan: string } | null>(null);

  // 改进的归一化函数，支持 0-100 分制展示，正确处理反向指标（如跑步秒数）
  const getNormalizedValue = (key: string, avg: number) => {
    const metric = activeStandard.metrics.find(m => m.key === key);
    if (!metric) return avg;
    
    const { excellent, pass } = metric.thresholds;
    const isSmallerBetter = excellent < pass; // 越小越好（如：秒数）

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

  const avgRadarData = useMemo(() => {
    return activeStandard.metrics.map(metric => {
      const vals = records.map(r => r.metrics[metric.key] || 0);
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
    if (records.length === 0) return;
    setIsAnalyzing(true);
    try {
      const avgMetrics: Record<string, number> = {};
      activeStandard.metrics.forEach(m => {
        const vals = records.map(r => r.metrics[m.key] || 0);
        avgMetrics[m.key] = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      });
      const result = await generateClassReport("班级全景诊断", avgMetrics, activeStandard);
      setClassReport(result);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8 pb-24 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100">
          <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">受测样本量</p>
          <h3 className="text-4xl font-black text-slate-800 tracking-tighter">{students.length} <span className="text-sm">人</span></h3>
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
              <RadarChart data={avgRadarData}>
                <PolarGrid stroke="#f1f5f9" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 10, fontWeight: 800 }} />
                <RadarArea name="班级均值" dataKey="A" stroke="#4f46e5" strokeWidth={4} fill="#4f46e5" fillOpacity={0.06} />
                <RechartsTooltip 
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-2xl border border-slate-700">
                          <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-1">{data.subject}</p>
                          <p className="text-xl font-black">{data.raw.toFixed(1)} <span className="text-xs">{data.unit}</span></p>
                          <p className="text-[9px] text-slate-500 font-bold mt-1">综合评分: {data.A.toFixed(0)}%</p>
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
    </div>
  );
};

export default DashboardView;
