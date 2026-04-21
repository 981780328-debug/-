
import React, { useState, useMemo, useEffect } from 'react';
import { 
  Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer, Radar as RadarArea, 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';
import { Student, ObservationRecord, EvaluationStandard, FitnessRecord } from '../types';
import { generateIndividualReport, IndividualReportResponse } from '../services/geminiService';
import { api } from '../src/api';

interface Props {
  students: Student[];
  records: ObservationRecord[];
  fitnessRecords: FitnessRecord[];
  activeStandard: EvaluationStandard;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onRefresh?: () => void;
}

const ReportView: React.FC<Props> = ({ students, records, fitnessRecords, activeStandard, selectedId, onSelect, onRefresh }) => {
  const [selectedStudent, setSelectedStudent] = useState<string>(selectedId || students[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<IndividualReportResponse | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'analysis' | 'fitness'>('analysis');
  const [showFitnessForm, setShowFitnessForm] = useState(false);
  
  // Fitness Form State
  const [fitnessForm, setFitnessForm] = useState<Partial<FitnessRecord>>({
    date: new Date().toISOString().split('T')[0],
    balanceBeam: 0,
    sandbagThrow: 0,
    climbingFrame: 0,
    shuttleRun: 0,
    obstacleJump: 0,
    standingLongJump: 0,
    hangingTime: 0,
    plankTime: 0,
    gripStrength: 0,
    dataAnalysis: '',
    teacherEvaluation: '',
    childSelfEval: '',
    parentFeedback: ''
  });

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

  const studentFitnessRecords = useMemo(() => 
    fitnessRecords.filter(r => r.studentId === selectedStudent).sort((a, b) => a.date.localeCompare(b.date)),
    [fitnessRecords, selectedStudent]
  );

  const fitnessTrendData = useMemo(() => {
    return studentFitnessRecords.map(r => ({
      date: r.date.slice(5),
      '平衡木': r.balanceBeam,
      '沙包投掷': r.sandbagThrow,
      '爬架': r.climbingFrame,
      '折返跑': r.shuttleRun,
      '障碍跳': r.obstacleJump,
      '立定跳远': r.standingLongJump,
      '悬垂': r.hangingTime,
      '平板撑': r.plankTime,
      '握力': r.gripStrength
    }));
  }, [studentFitnessRecords]);

  const handleSaveFitness = async () => {
    if (!student) return;
    try {
      await api.fitnessRecords.createOrUpdate({
        ...fitnessForm,
        id: `fit-${Date.now()}`,
        studentId: student.id,
        evaluatorId: 'admin' // Should be current user ID
      });
      setShowFitnessForm(false);
      onRefresh?.();
    } catch (e) {
      console.error(e);
    }
  };

  const normalize = (key: string, val: number) => {
    if (val === undefined || val === null || isNaN(val)) return 0;
    const metric = activeStandard.metrics.find(m => m.key === key);
    if (!metric) return val;
    
    const { excellent, pass } = metric.thresholds;
    const isSmallerBetter = excellent < pass;

    if (isSmallerBetter) {
      if (val <= excellent) return 100;
      if (val >= pass * 1.5) return 20;
      const range = pass - excellent;
      if (range === 0) return 50;
      return Math.min(100, Math.max(20, 100 - ((val - excellent) / range) * 50)) || 0;
    } else {
      if (val >= excellent) return 100;
      if (val <= pass / 2) return 20;
      const range = excellent - pass;
      if (range === 0) return 50;
      return Math.min(100, Math.max(20, 50 + ((val - pass) / range) * 40)) || 0;
    }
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
        {/* 打印专属页眉 */}
        <div className="hidden print:block mb-10 border-b-4 border-slate-900 pb-6">
           <div className="flex justify-between items-end">
              <div>
                 <h1 className="text-4xl font-black text-slate-900 tracking-tighter">KidoSport 幼儿运动发展评价报告</h1>
                 <p className="text-slate-500 font-bold mt-2 uppercase tracking-widest">Growth & Development Assessment Report</p>
              </div>
              <div className="text-right">
                 <p className="text-xs font-black text-slate-400 uppercase">报告生成日期</p>
                 <p className="text-lg font-bold text-slate-900">{new Date().toLocaleDateString()}</p>
              </div>
           </div>
        </div>

        {student && latestRecord ? (
          <div className="space-y-6">
            <div className="bg-white rounded-[40px] border border-slate-100 p-8 shadow-sm print:border-none print:shadow-none print:p-0">
               <div className="flex flex-col md:flex-row justify-between items-start gap-6 mb-8">
                  <div className="flex items-center gap-6">
                    <div className="text-6xl print:text-4xl">{student.gender === '男' ? '👦' : '👧'}</div>
                    <div>
                      <h3 className="text-3xl font-black text-slate-900 tracking-tighter print:text-2xl">{student.name} 的运动档案</h3>
                      <div className="flex flex-wrap gap-2 mt-2">
                         <span className="bg-indigo-600 text-white text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest print:bg-slate-100 print:text-slate-900">{student.grade}</span>
                         <span className="bg-slate-100 text-slate-500 text-[9px] font-bold px-3 py-1 rounded-full uppercase tracking-widest">{student.birthDate}</span>
                         {student.age && <span className="bg-slate-100 text-slate-500 text-[9px] font-bold px-3 py-1 rounded-full uppercase tracking-widest">{student.age}岁</span>}
                         {student.height && <span className="bg-slate-100 text-slate-500 text-[9px] font-bold px-3 py-1 rounded-full uppercase tracking-widest">{student.height}cm</span>}
                         {student.weight && <span className="bg-slate-100 text-slate-500 text-[9px] font-bold px-3 py-1 rounded-full uppercase tracking-widest">{student.weight}kg</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2 w-full md:w-auto print:hidden">
                    <div className="flex bg-slate-100 p-1 rounded-2xl mr-4">
                      <button 
                        onClick={() => setActiveSubTab('analysis')}
                        className={`px-4 py-2 rounded-xl text-xs font-black transition ${activeSubTab === 'analysis' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}
                      >
                        能力分析
                      </button>
                      <button 
                        onClick={() => setActiveSubTab('fitness')}
                        className={`px-4 py-2 rounded-xl text-xs font-black transition ${activeSubTab === 'fitness' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}
                      >
                        体能追踪
                      </button>
                    </div>
                    <button 
                      onClick={handlePrint} 
                      className="flex-1 bg-indigo-50 text-indigo-600 px-6 py-4 rounded-2xl font-bold hover:bg-indigo-100 transition flex items-center justify-center gap-2"
                    >
                      <span>📄</span> 导出报告
                    </button>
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

                <div className="mt-8">
                  {activeSubTab === 'analysis' ? (
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                      <div className="bg-white rounded-[32px] p-8 border border-slate-100 shadow-sm relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 rounded-full blur-3xl -mr-10 -mt-10 opacity-50"></div>
                        <h5 className="text-xl font-black text-slate-900 tracking-tighter mb-1">多维能力雷达评测</h5>
                        <p className="text-[10px] text-slate-400 font-bold mb-6 uppercase tracking-widest">各项体测指标归一化评分 (100分制)</p>
                        <div className="h-[350px] relative z-10">
                          <ResponsiveContainer width="100%" height="100%">
                            <RadarChart cx="50%" cy="50%" outerRadius="70%" data={currentRadarData}>
                              <PolarGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                              <PolarAngleAxis 
                                dataKey="subject" 
                                tick={{ fill: '#475569', fontSize: 11, fontWeight: 700 }} 
                              />
                              <RadarArea 
                                name="得分" 
                                dataKey="value" 
                                stroke="#4f46e5" 
                                strokeWidth={3} 
                                fill="#4f46e5" 
                                fillOpacity={0.15}
                                dot={{ r: 4, fill: '#4f46e5', strokeWidth: 2, stroke: '#fff' }}
                                activeDot={{ r: 6, fill: '#4f46e5', strokeWidth: 0 }}
                              />
                              <Tooltip 
                                cursor={false}
                                content={({ active, payload }) => {
                                  if (active && payload && payload.length) {
                                    const data = payload[0].payload;
                                    return (
                                      <div className="bg-slate-900 border border-slate-700 text-white p-4 rounded-2xl shadow-xl">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-2">{data.subject}</p>
                                        <p className="text-2xl font-black">{(data.originalValue !== undefined && data.originalValue !== null) ? Number(data.originalValue).toFixed(1) : '-'} <span className="text-xs font-bold text-slate-400">{data.unit}</span></p>
                                        <div className="mt-2 text-[10px] font-bold text-slate-400 flex items-center justify-between gap-4">
                                          <span>标准得分</span>
                                          <span className="text-white bg-white/10 px-2 py-1 rounded-lg">{(typeof data.value === 'number' && !isNaN(data.value)) ? data.value.toFixed(0) : '0'} / 100</span>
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
                      
                      <div className="bg-slate-900 rounded-[32px] p-8 shadow-xl relative overflow-hidden text-white">
                        <h5 className="text-xl font-black tracking-tighter mb-1">历史成长纵览</h5>
                        <p className="text-[10px] text-indigo-400 font-bold mb-6 uppercase tracking-widest">记录每次关键指标突破</p>
                        <div className="h-[350px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={trendData}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" />
                              <XAxis dataKey="date" tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} axisLine={false} tickLine={false} />
                              <YAxis hide />
                              <Tooltip 
                                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569', borderRadius: '16px', color: '#fff' }}
                                itemStyle={{ fontWeight: 'bold', fontSize: '12px' }}
                              />
                              {activeStandard.metrics.map((m, i) => (
                                <Line key={m.key} type="monotone" dataKey={m.key} name={m.label} stroke={['#818cf8', '#34d399', '#fbbf24', '#f472b6', '#a78bfa', '#22d3ee', '#fb7185', '#a3e635'][i % 8]} strokeWidth={3} dot={{r: 4, strokeWidth: 2, fill: '#1e293b'}} activeDot={{r: 6}} />
                              ))}
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="col-span-2 space-y-6">
                      <div className="flex justify-between items-center">
                        <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">体能追踪档案表</h5>
                        <button 
                          onClick={() => setShowFitnessForm(true)}
                          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-xs font-black shadow-lg shadow-indigo-600/20 print:hidden"
                        >
                          + 新增评估
                        </button>
                      </div>

                      {showFitnessForm && (
                        <div className="bg-white border-2 border-indigo-100 rounded-3xl p-8 space-y-6 animate-in zoom-in-95 duration-300 print:hidden">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div>
                              <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">评估日期</label>
                              <input type="date" value={fitnessForm.date} onChange={e => setFitnessForm({...fitnessForm, date: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold" />
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-4">
                              <h6 className="text-xs font-black text-indigo-600 uppercase tracking-widest">平衡与协调</h6>
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 mb-1">5M平衡木 (S)</label>
                                  <input type="number" value={fitnessForm.balanceBeam} onChange={e => setFitnessForm({...fitnessForm, balanceBeam: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold" />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 mb-1">沙包投掷 (M)</label>
                                  <input type="number" value={fitnessForm.sandbagThrow} onChange={e => setFitnessForm({...fitnessForm, sandbagThrow: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold" />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 mb-1">2M高攀爬架 (S)</label>
                                  <input type="number" value={fitnessForm.climbingFrame} onChange={e => setFitnessForm({...fitnessForm, climbingFrame: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold" />
                                </div>
                              </div>
                            </div>
                            <div className="space-y-4">
                              <h6 className="text-xs font-black text-indigo-600 uppercase tracking-widest">灵敏与力量</h6>
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 mb-1">10M折返跑 (S)</label>
                                  <input type="number" value={fitnessForm.shuttleRun} onChange={e => setFitnessForm({...fitnessForm, shuttleRun: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold" />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 mb-1">5M障碍跳 (S)</label>
                                  <input type="number" value={fitnessForm.obstacleJump} onChange={e => setFitnessForm({...fitnessForm, obstacleJump: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold" />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 mb-1">立定跳远 (M)</label>
                                  <input type="number" value={fitnessForm.standingLongJump} onChange={e => setFitnessForm({...fitnessForm, standingLongJump: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold" />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 mb-1">悬垂时长 (S)</label>
                                  <input type="number" value={fitnessForm.hangingTime} onChange={e => setFitnessForm({...fitnessForm, hangingTime: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold" />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 mb-1">平板撑 (S)</label>
                                  <input type="number" value={fitnessForm.plankTime} onChange={e => setFitnessForm({...fitnessForm, plankTime: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold" />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 mb-1">握力 (kg)</label>
                                  <input type="number" value={fitnessForm.gripStrength} onChange={e => setFitnessForm({...fitnessForm, gripStrength: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold" />
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">数据分析</label>
                              <textarea value={fitnessForm.dataAnalysis} onChange={e => setFitnessForm({...fitnessForm, dataAnalysis: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold h-20" />
                            </div>
                            <div>
                              <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">教师评估</label>
                              <textarea value={fitnessForm.teacherEvaluation} onChange={e => setFitnessForm({...fitnessForm, teacherEvaluation: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold h-20" />
                            </div>
                          </div>

                          <div className="flex justify-end gap-3">
                            <button onClick={() => setShowFitnessForm(false)} className="px-6 py-2 rounded-xl text-xs font-black text-slate-500 hover:bg-slate-100 transition">取消</button>
                            <button onClick={handleSaveFitness} className="px-6 py-2 bg-indigo-600 text-white rounded-xl text-xs font-black shadow-lg shadow-indigo-600/20 transition">保存记录</button>
                          </div>
                        </div>
                      )}

                      {studentFitnessRecords.length > 1 && (
                        <div className="bg-slate-50 rounded-3xl p-6">
                          <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">体能成长趋势图</h5>
                          <div className="h-[300px]">
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart data={fitnessTrendData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                <XAxis dataKey="date" tick={{fontSize: 10, fontWeight: 700}} axisLine={false} tickLine={false} />
                                <YAxis hide />
                                <Tooltip />
                                <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold' }} />
                                <Line type="monotone" dataKey="立定跳远" stroke="#4f46e5" strokeWidth={3} dot={{r: 4}} />
                                <Line type="monotone" dataKey="沙包投掷" stroke="#10b981" strokeWidth={3} dot={{r: 4}} />
                                <Line type="monotone" dataKey="握力" stroke="#f59e0b" strokeWidth={3} dot={{r: 4}} />
                                <Line type="monotone" dataKey="平衡木" stroke="#ec4899" strokeWidth={3} dot={{r: 4}} />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}

                      {studentFitnessRecords.length === 0 && !showFitnessForm ? (
                        <div className="bg-slate-50 border border-slate-100 border-dashed rounded-[32px] p-12 text-center flex flex-col items-center justify-center">
                          <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center text-4xl mb-4">🏃</div>
                          <h6 className="text-lg font-black text-slate-800 mb-2">暂无体能追踪档案</h6>
                          <p className="text-xs text-slate-500 font-bold max-w-sm mb-6">定期记录幼儿平衡、灵敏、耐力与力量指标，追踪动作发育轨迹，这里当前还没有数据噢！</p>
                          <button 
                            onClick={() => setShowFitnessForm(true)}
                            className="bg-indigo-600 text-white px-6 py-3 rounded-2xl text-sm font-black shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 hover:scale-105 active:scale-95"
                          >
                            + 立即新增首份体能评估
                          </button>
                        </div>
                      ) : (
                        <div className="overflow-x-auto bg-white rounded-3xl border border-slate-100 shadow-sm">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-100">
                                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-r border-slate-100 whitespace-nowrap">评估项目 / 日期</th>
                                {studentFitnessRecords.map(r => (
                                  <th key={r.id} className="p-4 text-[10px] font-black text-indigo-600 uppercase tracking-widest text-center min-w-[120px]">{r.date}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="text-sm font-bold text-slate-700">
                              <tr className="border-b border-slate-50 hover:bg-slate-50/50">
                                <td className="p-4 bg-slate-50/30 font-black text-slate-800 border-r border-slate-100">5M平衡木 (S)</td>
                                {studentFitnessRecords.map(r => <td key={r.id} className="p-4 text-center">{r.balanceBeam}</td>)}
                              </tr>
                              <tr className="border-b border-slate-50 hover:bg-slate-50/50">
                                <td className="p-4 bg-slate-50/30 font-black text-slate-800 border-r border-slate-100">沙包投掷 (M)</td>
                                {studentFitnessRecords.map(r => <td key={r.id} className="p-4 text-center">{r.sandbagThrow}</td>)}
                              </tr>
                              <tr className="border-b border-slate-50 hover:bg-slate-50/50">
                                <td className="p-4 bg-slate-50/30 font-black text-slate-800 border-r border-slate-100">2M高攀爬架 (S)</td>
                                {studentFitnessRecords.map(r => <td key={r.id} className="p-4 text-center">{r.climbingFrame}</td>)}
                              </tr>
                              <tr className="border-b border-slate-50 hover:bg-slate-50/50">
                                <td className="p-4 bg-slate-50/30 font-black text-slate-800 border-r border-slate-100">10M折返跑 (S)</td>
                                {studentFitnessRecords.map(r => <td key={r.id} className="p-4 text-center">{r.shuttleRun}</td>)}
                              </tr>
                              <tr className="border-b border-slate-50 hover:bg-slate-50/50">
                                <td className="p-4 bg-slate-50/30 font-black text-slate-800 border-r border-slate-100">5M障碍跳 (S)</td>
                                {studentFitnessRecords.map(r => <td key={r.id} className="p-4 text-center">{r.obstacleJump}</td>)}
                              </tr>
                              <tr className="border-b border-slate-50 hover:bg-slate-50/50">
                                <td className="p-4 bg-slate-50/30 font-black text-slate-800 border-r border-slate-100">立定跳远 (M)</td>
                                {studentFitnessRecords.map(r => <td key={r.id} className="p-4 text-center">{r.standingLongJump}</td>)}
                              </tr>
                              <tr className="border-b border-slate-50 hover:bg-slate-50/50">
                                <td className="p-4 bg-slate-50/30 font-black text-slate-800 border-r border-slate-100">悬垂时长 (S)</td>
                                {studentFitnessRecords.map(r => <td key={r.id} className="p-4 text-center">{r.hangingTime}</td>)}
                              </tr>
                              <tr className="border-b border-slate-50 hover:bg-slate-50/50">
                                <td className="p-4 bg-slate-50/30 font-black text-slate-800 border-r border-slate-100">平板撑 (S)</td>
                                {studentFitnessRecords.map(r => <td key={r.id} className="p-4 text-center">{r.plankTime}</td>)}
                              </tr>
                              <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                                <td className="p-4 bg-slate-50/30 font-black text-slate-800 border-r border-slate-100">握力 (kg)</td>
                                {studentFitnessRecords.map(r => <td key={r.id} className="p-4 text-center">{r.gripStrength}</td>)}
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      )}

                      {studentFitnessRecords.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                           <div className="bg-indigo-50 p-6 rounded-3xl border border-indigo-100">
                              <h6 className="text-[10px] font-black text-indigo-600 uppercase mb-3">最新数据分析</h6>
                              <p className="text-sm font-bold text-slate-700 leading-relaxed">{studentFitnessRecords[studentFitnessRecords.length-1].dataAnalysis || "暂无分析"}</p>
                           </div>
                           <div className="bg-emerald-50 p-6 rounded-3xl border border-emerald-100">
                              <h6 className="text-[10px] font-black text-emerald-600 uppercase mb-3">最新教师评估</h6>
                              <p className="text-sm font-bold text-slate-700 leading-relaxed">{studentFitnessRecords[studentFitnessRecords.length-1].teacherEvaluation || "暂无评估"}</p>
                           </div>
                        </div>
                      )}
                    </div>
                  )}
               </div>
            </div>

            {report && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-6 duration-700 print:break-inside-avoid">
                <div className="bg-white rounded-[40px] border border-indigo-100 p-8 shadow-sm print:border-slate-200">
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
                <div className="bg-white rounded-[40px] border border-slate-100 p-8 shadow-sm print:break-inside-avoid">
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

                <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-[40px] p-10 text-white shadow-2xl relative overflow-hidden print:bg-white print:text-slate-900 print:border print:border-slate-200 print:shadow-none print:break-inside-avoid">
                   <div className="absolute top-0 right-0 p-8 opacity-10 print:hidden">
                      <svg width="100" height="100" viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z"/></svg>
                   </div>
                   <h4 className="text-2xl font-black mb-6 tracking-tighter flex items-center gap-3 print:text-slate-900">
                     <span className="text-3xl">💌</span> 家园共育建议
                   </h4>
                   <p className="text-indigo-50 text-lg leading-relaxed font-medium mb-8 print:text-slate-700">
                      {report.parentTips || "正在为您制定家庭运动计划..."}
                   </p>
                   <div className="flex flex-wrap gap-4">
                      <div className="bg-white/10 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/20 print:bg-slate-50 print:border-slate-200 print:text-slate-900">
                         <p className="text-[8px] font-black uppercase tracking-widest text-indigo-200 print:text-slate-400">本周目标</p>
                         <p className="text-sm font-bold">每日户外身体活动 60 分钟</p>
                      </div>
                      <div className="bg-white/10 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/20 print:bg-slate-50 print:border-slate-200 print:text-slate-900">
                         <p className="text-[8px] font-black uppercase tracking-widest text-indigo-200 print:text-slate-400">配套环境</p>
                         <p className="text-sm font-bold">安全平整的户外游戏区</p>
                      </div>
                   </div>
                   <div className="mt-10 flex justify-between items-end border-t border-white/10 pt-8 print:border-slate-100">
                      <div>
                        <p className="text-xs font-bold text-indigo-100 print:text-slate-400">扫码查看详细互动视频</p>
                        <div className="w-20 h-20 bg-white mt-2 p-2 rounded-xl border border-slate-100">
                           <div className="w-full h-full bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 font-bold text-center">AI<br/>QR Code</div>
                        </div>
                      </div>
                      <p className="text-[10px] font-black uppercase tracking-widest opacity-40 print:opacity-20">KidoSport Smart Parenting System</p>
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
