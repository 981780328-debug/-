
import React, { useState, useRef } from 'react';
import { Student, ObservationRecord, EvaluationStandard, Gender, Grade } from '../types';
import { extractDataFromImage, extractDataFromVideo } from '../services/geminiService';

interface Props {
  onImport: (students: Student[], records: ObservationRecord[]) => void;
  activeStandard: EvaluationStandard;
}

interface ValidationError {
  row: number;
  field: string;
  message: string;
}

const ImportView: React.FC<Props> = ({ onImport, activeStandard }) => {
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [pastedData, setPastedData] = useState('');
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [isValidating, setIsValidating] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const handleDownloadTemplate = () => {
    const headers = ['姓名', '性别', '出生日期', '班级', '年级', ...activeStandard.metrics.map(m => m.label)];
    const sample = ['王小明', '男', '2020-05-12', '小一班', '小班', ...activeStandard.metrics.map(m => m.thresholds.pass)];
    const csvContent = "\uFEFF" + [headers.join(','), sample.join(',')].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `幼儿运动数据导入模板_${activeStandard.name}.csv`;
    link.click();
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    setImportStatus("正在识别图像中的表格数据...");

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = (event.target?.result as string).split(',')[1];
      try {
        const extractedText = await extractDataFromImage(base64, file.type, activeStandard);
        setPastedData(prev => (prev ? prev + '\n' + extractedText : extractedText));
        setImportStatus("AI 已成功提取图片数据，请核对后提交。");
      } catch (err) {
        setImportStatus("图像识别失败，请尝试重新拍照或手动输入。");
      } finally {
        setIsScanning(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 检查文件大小，建议控制在 20MB 以内以保证识别速度
    if (file.size > 25 * 1024 * 1024) {
      alert("视频文件过大，建议上传 20MB 以内的短视频以获得最佳识别体验。");
      return;
    }

    setIsScanning(true);
    setImportStatus("正在分析视频中的运动表现，请稍候...");

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = (event.target?.result as string).split(',')[1];
      try {
        const extractedText = await extractDataFromVideo(base64, file.type, activeStandard);
        setPastedData(prev => (prev ? prev + '\n' + extractedText : extractedText));
        setImportStatus("AI 已完成动作分析并提取评估数据，请核对。");
      } catch (err: any) {
        setImportStatus(`视频识别失败：${err.message}`);
      } finally {
        setIsScanning(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const validateAndProcess = (dataRows: any[]) => {
    const errors: ValidationError[] = [];
    const validatedStudents: Student[] = [];
    const validatedRecords: ObservationRecord[] = [];

    dataRows.forEach((row, index) => {
      const rowIndex = index + 1;
      const { name, gender, birthDate, className, grade, ...metrics } = row;

      if (!name || name.trim().length < 1) return; // 忽略空行

      if (name.trim().length < 2) errors.push({ row: rowIndex, field: '姓名', message: '姓名无效' });
      if (gender !== '男' && gender !== '女') errors.push({ row: rowIndex, field: '性别', message: '性别必填(男/女)' });
      
      const recordMetrics: Record<string, number> = {};
      activeStandard.metrics.forEach(m => {
        const val = metrics[m.key];
        if (val === undefined || val === null || isNaN(Number(val))) {
          errors.push({ row: rowIndex, field: m.label, message: `分数缺失` });
        } else {
          recordMetrics[m.key] = Number(val);
        }
      });

      if (errors.filter(e => e.row === rowIndex).length === 0) {
        const studentId = `s-${Date.now()}-${index}`;
        validatedStudents.push({
          id: studentId,
          name: name.trim(),
          gender: gender as Gender,
          birthDate: birthDate || '2020-01-01',
          className: className || '待定',
          grade: (grade as Grade) || '小班'
        });
        validatedRecords.push({
          id: `r-${Date.now()}-${index}`,
          studentId,
          date: new Date().toISOString().split('T')[0],
          standardId: activeStandard.id,
          metrics: recordMetrics
        });
      }
    });

    if (errors.length > 0) {
      setValidationErrors(errors);
    } else {
      setValidationErrors([]);
      onImport(validatedStudents, validatedRecords);
      setImportStatus(`成功通过校验并导入 ${validatedStudents.length} 条记录`);
      setPastedData('');
    }
  };

  const handleManualImport = () => {
    if (!pastedData.trim()) return;
    setIsValidating(true);
    try {
      const lines = pastedData.trim().split('\n');
      const dataRows = lines.map(line => {
        const parts = line.split(/[\t,，\s]+/);
        if (parts.length < 2) return null;
        const row: any = { name: parts[0], gender: parts[1], birthDate: parts[2], className: parts[3], grade: parts[4] };
        activeStandard.metrics.forEach((m, idx) => { row[m.key] = parts[5 + idx]; });
        return row;
      }).filter(Boolean);
      validateAndProcess(dataRows);
    } catch (e) {
      setValidationErrors([{ row: 0, field: '解析', message: '格式错误' }]);
    } finally {
      setIsValidating(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <div className="bg-indigo-600 rounded-[40px] p-10 text-white shadow-2xl flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden">
        <div className="relative z-10 space-y-2">
          <h3 className="text-3xl font-black tracking-tight leading-none">批量导入幼儿运动数据</h3>
          <p className="text-indigo-100 font-medium text-sm">支持文本粘贴、图片识别或视频 AI 动作捕捉归档。</p>
        </div>
        <div className="relative z-10 flex flex-wrap gap-4 justify-center">
           <button 
             onClick={() => imageInputRef.current?.click()}
             className="bg-white text-indigo-600 px-6 py-4 rounded-2xl font-black shadow-lg hover:bg-slate-50 transition flex items-center gap-2 text-sm"
           >
             <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
             拍照识别表格
           </button>
           <button 
             onClick={() => videoInputRef.current?.click()}
             className="bg-indigo-900 text-white px-6 py-4 rounded-2xl font-black shadow-lg hover:bg-black transition flex items-center gap-2 text-sm"
           >
             <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2" ry="2"/></svg>
             视频 AI 分析
           </button>
           <input type="file" ref={imageInputRef} hidden accept="image/*" onChange={handleImageUpload} />
           <input type="file" ref={videoInputRef} hidden accept="video/mp4,video/quicktime,video/x-msvideo" onChange={handleVideoUpload} />
           <button 
             onClick={handleDownloadTemplate}
             className="bg-white/20 hover:bg-white/30 backdrop-blur-md text-white px-6 py-4 rounded-2xl font-black border border-white/20 transition text-sm"
           >
             下载模板
           </button>
        </div>
        <div className="absolute top-0 right-0 p-10 opacity-10 pointer-events-none">
           <svg width="200" height="200" viewBox="0 0 24 24" fill="currentColor"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>
        </div>
      </div>

      <div className={`bg-white rounded-[40px] border-2 border-slate-100 overflow-hidden shadow-sm transition-all duration-500 ${isScanning ? 'ring-4 ring-indigo-500/20 opacity-80' : ''}`}>
        <div className="p-8 border-b border-slate-50 flex justify-between items-center bg-slate-50/30">
          <div className="flex items-center gap-3">
            <h4 className="font-black text-slate-800 tracking-tight">智能录入预览区</h4>
            {isScanning && (
               <div className="flex items-center gap-2 px-3 py-1 bg-indigo-100 text-indigo-600 rounded-full">
                  <div className="w-2 h-2 bg-indigo-600 rounded-full animate-ping"></div>
                  <span className="text-[10px] font-black uppercase tracking-widest">AI 正在进行深度视觉审计...</span>
               </div>
            )}
          </div>
          <div className="flex gap-2">
             {activeStandard.metrics.map(m => (
               <span key={m.key} className="text-[9px] bg-indigo-50 text-indigo-500 px-3 py-1 rounded-full font-black border border-indigo-100">{m.label}</span>
             ))}
          </div>
        </div>
        <div className="p-8 space-y-6 relative">
          {isScanning && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/40 backdrop-blur-sm">
               <div className="bg-slate-900 text-white px-8 py-6 rounded-3xl shadow-2xl flex flex-col items-center gap-4">
                  <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                  <div className="text-center">
                    <p className="font-black uppercase tracking-widest text-xs mb-1">正在处理多媒体流</p>
                    <p className="text-[10px] text-slate-400">大模型正在解析幼儿动作姿态...</p>
                  </div>
               </div>
            </div>
          )}
          <textarea 
            className="w-full h-56 p-6 bg-slate-50 rounded-3xl border-none focus:ring-2 focus:ring-indigo-500 outline-none transition font-mono text-sm leading-relaxed"
            placeholder={`支持图片及视频自动识别。或手动粘贴数据：&#10;张小五  男  2020-01-01  小一班  小班  ${activeStandard.metrics.map(m => m.thresholds.pass).join('  ')}`}
            value={pastedData}
            onChange={(e) => setPastedData(e.target.value)}
          />
          
          <button 
            onClick={handleManualImport}
            disabled={isValidating || !pastedData.trim() || isScanning}
            className="w-full bg-slate-900 text-white py-5 rounded-[24px] font-black shadow-xl shadow-slate-100 hover:bg-indigo-600 transition disabled:opacity-30 flex items-center justify-center gap-3"
          >
            {isValidating ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                执行数据完整性校验...
              </>
            ) : '校验并提交识别结果'}
          </button>
        </div>
      </div>

      {validationErrors.length > 0 && (
        <div className="bg-rose-50 border border-rose-100 rounded-[32px] p-8 space-y-4">
           <div className="flex items-center gap-3 text-rose-600 mb-2">
             <div className="w-8 h-8 bg-rose-600 text-white rounded-full flex items-center justify-center font-black">!</div>
             <h5 className="font-black text-lg">识别/录入异常：发现 {validationErrors.length} 处数据不合规</h5>
           </div>
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
             {validationErrors.map((error, idx) => (
               <div key={idx} className="bg-white p-4 rounded-2xl border border-rose-100 shadow-sm flex justify-between items-center">
                 <div>
                   <p className="text-[8px] font-black text-rose-300 uppercase tracking-widest">第 {error.row} 条数据 | {error.field}</p>
                   <p className="text-xs font-bold text-rose-700">{error.message}</p>
                 </div>
               </div>
             ))}
           </div>
        </div>
      )}

      {importStatus && !validationErrors.length && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-[32px] p-10 flex items-center gap-8 text-indigo-900 animate-in fade-in slide-in-from-bottom-4 shadow-xl shadow-indigo-500/5">
           <div className="w-16 h-16 bg-indigo-500 rounded-3xl flex items-center justify-center text-white text-3xl shadow-lg shadow-indigo-200">✨</div>
           <div className="flex-1">
              <p className="font-black text-2xl tracking-tight">{importStatus}</p>
              <p className="text-indigo-600 font-medium">AI 已自动匹配表头或视频动作。您可以修改预览区文本，确认无误后点击下方按钮提交。</p>
           </div>
        </div>
      )}
    </div>
  );
};

export default ImportView;
