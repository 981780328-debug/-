
import React, { useState } from 'react';
import { EvaluationStandard } from '../types';
import { parseStandardFromContent } from '../services/geminiService';
import { api } from '../src/api';

interface Props {
  currentStandard: EvaluationStandard;
  onUpdate: (std: EvaluationStandard) => void;
}

const StandardConfigView: React.FC<Props> = ({ currentStandard, onUpdate }) => {
  const [importMode, setImportMode] = useState<'upload' | 'link' | 'manual'>('upload');
  const [isParsing, setIsParsing] = useState(false);
  const [pastedContent, setPastedContent] = useState('');
  const [feishuUrl, setFeishuUrl] = useState('');
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const handleAIParse = async (content: string, source: string) => {
    if (!content.trim()) return;
    setIsParsing(true);
    try {
      const newStd = await parseStandardFromContent(content, source);
      onUpdate(newStd);
      alert(`AI 识别成功！已自动生成“${newStd.name}”评价系统。`);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setIsParsing(false);
    }
  };

  const handleBackup = async () => {
    setIsBackingUp(true);
    try {
      const data = await api.maintenance.getBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kidosport-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      alert('备份失败，请重试');
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRestore = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!confirm('警告：导入备份将清空当前所有幼儿、班级和成绩数据！此操作不可逆。确定要继续吗？')) {
      event.target.value = '';
      return;
    }

    setIsRestoring(true);
    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const data = JSON.parse(e.target?.result as string);
          await api.maintenance.restore(data);
          alert('数据恢复成功！系统将自动刷新。');
          window.location.reload();
        } catch (err) {
          alert('解析备份文件失败，请确保文件格式正确。');
        }
      };
      reader.readAsText(file);
    } catch (e) {
      alert('恢复失败，请重试');
    } finally {
      setIsRestoring(false);
      event.target.value = '';
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* 顶部状态 */}
      <div className="bg-white p-8 rounded-[40px] border shadow-sm flex items-center justify-between">
         <div className="flex items-center gap-6">
            <div className="w-16 h-16 bg-indigo-600 rounded-3xl flex items-center justify-center text-3xl shadow-xl shadow-indigo-100">📋</div>
            <div>
               <h3 className="text-2xl font-black text-slate-800 tracking-tight">自定义评价体系配置</h3>
               <p className="text-slate-400 font-medium">当前活跃：<span className="text-indigo-600 font-bold">{currentStandard.name} (v{currentStandard.version})</span></p>
            </div>
         </div>
         <div className="flex gap-2">
            {['upload', 'link', 'manual'].map((mode) => (
              <button
                key={mode}
                onClick={() => setImportMode(mode as any)}
                className={`px-6 py-3 rounded-2xl font-bold transition ${importMode === mode ? 'bg-slate-900 text-white shadow-xl' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
              >
                {mode === 'upload' && '文档/表格导入'}
                {mode === 'link' && '飞书/外部链接'}
                {mode === 'manual' && '高级代码模式'}
              </button>
            ))}
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* 左侧：导入区 */}
        <div className="space-y-8">
          <div className="space-y-6">
            {importMode === 'upload' && (
            <div className="bg-white p-10 rounded-[40px] border-4 border-dashed border-slate-100 flex flex-col items-center justify-center text-center">
               <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mb-6">
                  <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>
               </div>
               <h4 className="text-xl font-black text-slate-800 mb-2">上传本地 Word/Excel</h4>
               <p className="text-slate-400 text-sm mb-8 px-10">AI 将自动识别表格结构并提取评价阈值，无需手动调整格式。</p>
               
               <div className="w-full space-y-4">
                  <textarea 
                    placeholder="或者直接粘贴文档中的表格内容、指标描述文本..."
                    className="w-full h-40 p-4 bg-slate-50 rounded-3xl text-sm border-none focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                    value={pastedContent}
                    onChange={(e) => setPastedContent(e.target.value)}
                  />
                  <button 
                    disabled={isParsing || !pastedContent}
                    onClick={() => handleAIParse(pastedContent, "粘贴内容")}
                    className="w-full bg-indigo-600 text-white py-5 rounded-3xl font-black shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition disabled:opacity-30"
                  >
                    {isParsing ? 'AI 正在智能解析指标中...' : '开始 AI 识别并生成'}
                  </button>
               </div>
            </div>
          )}

          {importMode === 'link' && (
             <div className="bg-white p-10 rounded-[40px] border shadow-sm space-y-6">
                <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-2xl border border-blue-100">
                   <div className="text-2xl">🔗</div>
                   <div>
                      <p className="text-sm font-bold text-blue-900">支持飞书多维表格 / Web链接</p>
                      <p className="text-[10px] text-blue-700">请确保链接已开启“所有人可查看”或复制表格全文粘贴</p>
                   </div>
                </div>
                <input 
                  type="text" 
                  placeholder="在此输入飞书多维表格分享链接..."
                  className="w-full p-5 bg-slate-50 rounded-2xl border-none outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  value={feishuUrl}
                  onChange={(e) => setFeishuUrl(e.target.value)}
                />
                <button 
                  onClick={() => alert("由于浏览器安全策略限制，请直接将飞书表格内容全选复制，在‘文档导入’模式下粘贴，AI 将为您完美还原结构。")}
                  className="w-full bg-slate-900 text-white py-5 rounded-3xl font-black shadow-xl hover:bg-slate-800 transition"
                >
                  测试链接同步
                </button>
             </div>
          )}

          {importMode === 'manual' && (
             <div className="bg-slate-900 p-8 rounded-[40px] shadow-2xl space-y-4 h-full">
                <p className="text-emerald-400 font-mono text-xs">// 开发者协议模式 (JSON)</p>
                <textarea 
                   className="w-full h-80 bg-transparent text-emerald-500 font-mono text-xs outline-none border-none resize-none"
                   value={JSON.stringify(currentStandard, null, 2)}
                   onChange={(e) => {
                     try { onUpdate(JSON.parse(e.target.value)); } catch(err) {}
                   }}
                />
             </div>
          )}
          </div>

          {/* 数据维护区 */}
          <div className="bg-white p-10 rounded-[40px] border shadow-sm space-y-6">
             <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-amber-50 text-amber-500 rounded-2xl flex items-center justify-center text-xl">💾</div>
                <div>
                   <h4 className="text-lg font-black text-slate-800">数据维护与备份</h4>
                   <p className="text-xs text-slate-400 font-medium">定期导出数据以防意外丢失，支持全量导出为 JSON 格式</p>
                </div>
             </div>
             <div className="flex gap-4">
                <button 
                  onClick={handleBackup}
                  disabled={isBackingUp}
                  className="flex-1 bg-slate-100 text-slate-600 py-4 rounded-2xl font-bold hover:bg-slate-200 transition flex items-center justify-center gap-2"
                >
                  {isBackingUp ? '正在导出...' : '导出全量备份数据'}
                </button>
                <div className="flex-1 relative">
                  <input 
                    type="file" 
                    accept=".json" 
                    onChange={handleRestore}
                    className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
                    disabled={isRestoring}
                  />
                  <button 
                    className={`w-full h-full py-4 rounded-2xl font-bold transition flex items-center justify-center gap-2 ${isRestoring ? 'bg-slate-50 text-slate-300' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'}`}
                  >
                    {isRestoring ? '正在恢复...' : '导入备份数据'}
                  </button>
                </div>
             </div>
          </div>
        </div>

        {/* 右侧：预览区 */}
        <div className="bg-white p-10 rounded-[40px] border shadow-sm flex flex-col h-full">
           <div className="flex justify-between items-center mb-8">
              <h4 className="text-xl font-black text-slate-800 tracking-tighter">生成的评价表预览</h4>
              <span className="text-[10px] bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full font-black uppercase tracking-widest">Active Standard</span>
           </div>
           
           <div className="space-y-4 flex-1 overflow-y-auto pr-2">
              {currentStandard.metrics.map((m, idx) => (
                <div key={m.key} className="p-5 bg-slate-50 rounded-3xl border border-slate-100 flex items-center justify-between group hover:border-indigo-300 transition animate-in fade-in slide-in-from-right-4" style={{ animationDelay: `${idx * 100}ms` }}>
                   <div className="flex items-center gap-4">
                      <div className="text-3xl grayscale group-hover:grayscale-0 transition">{m.icon}</div>
                      <div>
                         <p className="font-bold text-slate-800">{m.label}</p>
                         <p className="text-[10px] text-slate-400 font-medium">单位：{m.unit} | 标识：{m.key}</p>
                      </div>
                   </div>
                   <div className="text-right">
                      <div className="flex gap-2">
                         <div className="text-center">
                            <p className="text-[8px] text-slate-400 uppercase font-black">优秀</p>
                            <p className="text-xs font-black text-emerald-600">≥{m.thresholds.excellent}</p>
                         </div>
                         <div className="text-center">
                            <p className="text-[8px] text-slate-400 uppercase font-black">达标</p>
                            <p className="text-xs font-black text-indigo-500">≥{m.thresholds.pass}</p>
                         </div>
                      </div>
                   </div>
                </div>
              ))}
           </div>

           <div className="mt-8 pt-8 border-t space-y-4">
              <div className="flex items-center gap-3 text-slate-500 text-xs">
                 <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                 系统已根据当前配置重构数据导入列和 AI 分析逻辑
              </div>
           </div>
        </div>
      </div>
    </div>
  );
};

export default StandardConfigView;
