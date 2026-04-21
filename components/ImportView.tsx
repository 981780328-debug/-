
import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { Student, ObservationRecord, EvaluationStandard, Gender, Grade, User } from '../types';
import { extractDataFromImage, extractDataFromVideo } from '../services/geminiService';
import { api } from '../src/api';

interface Props {
  onImport: (students: Student[], records: ObservationRecord[]) => void | Promise<void>;
  activeStandard: EvaluationStandard;
  existingStudents?: Student[];
  currentUser?: User;
}

interface ValidationError {
  row: number;
  field: string;
  message: string;
}

const ImportView: React.FC<Props> = ({ onImport, activeStandard, existingStudents = [], currentUser }) => {
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [pastedData, setPastedData] = useState('');
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [isValidating, setIsValidating] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsValidating(true);
    setImportStatus("正在解析 Excel 表格基础结构...");
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const bstr = event.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // 提取带表头的原始数据
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
        
        if (jsonData.length === 0) {
          throw new Error("表格中没有检测到有效数据");
        }

        // 智能检测：如果它看起来完全符合我们的标准模板，就直接执行导入，完全跳过大模型和等待时间
        const firstRow = jsonData[0] as any;
        if ('姓名' in firstRow || 'name' in firstRow || '测评日期' in firstRow) {
           const formattedData = jsonData.map((row: any) => ({
             date: row['测评日期'] || row['date'],
             name: row['姓名'] || row['name'],
             birthDate: row['出生年月'] || row['birthDate'],
             age: row['年龄'] || row['age'],
             height: row['身高'] || row['height'],
             weight: row['体重'] || row['weight'],
             gender: row['性别'] || row['gender'],
             className: row['班级'] || row['className'],
             grade: row['年级'] || row['grade'],
             ...row
           }));
           // 极速直通车
           setTimeout(async () => {
             await validateAndProcess(formattedData);
             setIsValidating(false);
           }, 500); // 加一点点延迟让状态 UI 流畅切换
           return;
        }
        
        // 我们只需将获取的数据转换为文本字符串，填充到大面积文本框中让接下来的系统校验
        const textToPut = XLSX.utils.sheet_to_csv(worksheet, { FS: '\t' });
        setPastedData(textToPut);
        setImportStatus("✅ Excel 表格成功加载，由于表头无法直接匹配，请稍后点击下方校验按钮使用 AI 进行对齐导入");
      } catch (err: any) {
        setImportStatus(`文件解析失败：${err.message}`);
        setIsValidating(false);
      } finally {
        // Clear the input allowing the same file to be selected again if needed
        if (excelInputRef.current) excelInputRef.current.value = '';
      }
    };
    // ... code above handles file load ...
    reader.readAsBinaryString(file);
  };

  const handleDownloadTemplate = () => {
    const headers = ['测评日期', '姓名', '出生年月', '年龄', '身高', '体重', '性别', '班级', '年级', ...activeStandard.metrics.map(m => m.label)];
    const sample = [new Date().toISOString().split('T')[0], '王小明', '2020-05', '5', '110', '20', '男', '小一班', '小班', ...activeStandard.metrics.map(m => m.thresholds.pass)];
    
    const worksheet = XLSX.utils.aoa_to_sheet([headers, sample]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "导入模板");
    
    XLSX.writeFile(workbook, `幼儿运动数据导入模板_${activeStandard.name}.xlsx`);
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

  const validateAndProcess = async (dataRows: any[]) => {
    const errors: ValidationError[] = [];
    const validatedStudents: Student[] = [];
    const validatedRecords: ObservationRecord[] = [];

    dataRows.forEach((row, index) => {
      const rowIndex = index + 1;
      let { date, name, birthDate, age, height, weight, gender, className, grade, ...metrics } = row;

      if (!name || name.trim().length < 1) return; // 忽略空行

      if (name.trim().length < 2) {
        errors.push({ row: rowIndex, field: '姓名', message: '姓名无效，至少2个字符' });
      }
      if (gender && gender !== '男' && gender !== '女') {
        gender = '男'; // default if invalid
      }
      if (birthDate && !String(birthDate).match(/^\d{4}-\d{2}(-\d{2})?$/)) {
        birthDate = '2020-01'; // default if invalid format, allow missing
      }
      
      const recordMetrics: Record<string, number> = {};
      activeStandard.metrics.forEach(m => {
        const val = metrics[m.key] || metrics[m.label] || row[m.label];
        // 允许分数缺失，只提取有效数字
        if (val !== undefined && val !== null && String(val).trim() !== '' && !isNaN(Number(val))) {
          recordMetrics[m.key] = Number(val);
        }
      });

      // We no longer strictly block the whole batch for one missing name. We just skip the row if the name is missing or it's a header.
      if (!name || String(name).trim().length < 1 || String(name) === '姓名' || String(name).toLowerCase() === 'name') {
         return; // Skip headers and empty rows silently
      }

      const studentName = String(name).trim();
      if (studentName.length < 2) {
         // Optionally you can log this, but let's just skip it to make it extremely bulletproof
         return; 
      }

      // Handle Class Permission (If Teacher, force set their class. Else use the provided one or default).
      let studentClass = className || '统一班级';
      if (currentUser?.role === 'TEACHER' && currentUser.assignedClass) {
          studentClass = currentUser.assignedClass;
      }

      let studentId;
      const existingInSystem = existingStudents.find(s => s.name === studentName && s.className === studentClass);
      const existingInBatch = validatedStudents.find(s => s.name === studentName && s.className === studentClass);
      
      if (existingInSystem) {
        studentId = existingInSystem.id;
      } else if (existingInBatch) {
        studentId = existingInBatch.id;
      } else {
        studentId = `s-${Date.now()}-${index}`;
        validatedStudents.push({
          id: studentId,
          name: studentName,
          gender: (gender as Gender) || '男',
          birthDate: birthDate || '2020-01',
          className: studentClass,
          grade: (grade as Grade) || '小班',
          age: age && !isNaN(Number(age)) ? Number(age) : undefined,
          height: height && !isNaN(Number(height)) ? Number(height) : undefined,
          weight: weight && !isNaN(Number(weight)) ? Number(weight) : undefined
        });
      }

      let recordDate = date;
      if (!recordDate || !String(recordDate).match(/^\d{4}-\d{2}-\d{2}$/)) {
         recordDate = new Date().toISOString().split('T')[0];
      }

      validatedRecords.push({
        id: `r-${Date.now()}-${index}`,
        studentId,
        date: recordDate,
        standardId: activeStandard.id,
        metrics: recordMetrics
      });
    });

    if (validatedRecords.length > 0) {
      setValidationErrors([]);
      try {
        await onImport(validatedStudents, validatedRecords);
        // Let user know how many were successful
        let successMsg = `成功导入 ${validatedRecords.length} 条测评记录。`;
        if (dataRows.length > validatedRecords.length) {
           successMsg += ` (自动过滤了 ${dataRows.length - validatedRecords.length} 行空白或非数据行)`;
        }
        setImportStatus(successMsg);
        setPastedData('');
      } catch (e: any) {
         setValidationErrors([{ row: 0, field: '数据存入服务器失败', message: String(e.message || e) }]);
         setImportStatus(null);
      }
    } else {
      setValidationErrors([{ row: 0, field: '数据内容', message: '未能从您提供的数据中找到任何包含姓名的有效幼儿记录，请检查格式' }]);
    }
  };

  const handleManualImport = async () => {
    if (!pastedData.trim()) return;
    setIsValidating(true);
    setImportStatus("正使用 AI 深度解析并格式化您的数据...");
    try {
      const prompt = `
您是一个专业的数据清洗引擎。请解析用户提供的所有信息，将其转化为结构化数据。即使缺少某些列，也要尽力对齐。
当前测评系统包含以下各项评价指标：${activeStandard.metrics.map(m => m.label).join(', ')}

请提取以下列信息（如果缺失则留空串或省略）：
姓名、出生年月（YYYY-MM）、年龄、身高、体重、性别、班级、年级，以及各项评价指标的分数（只提取数字）。

将这批数据以严格的 JSON 数组形式返回，结构示例：
[
  { "name": "张三", "gender": "男", "className": "小一班", "grade": "小班", "birthDate": "2020-01", "age": 5, "height": 110, "weight": 20, "10M折返跑": 8.5, ... }
]

需要解析的输入文本：
${pastedData}
`;
      const aiResponse = await api.ai.generate(prompt, 'json');
      // Clean up markdown block if AI includes it
      let jsonStr = aiResponse.text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const dataRows = JSON.parse(jsonStr);
      
      if (!Array.isArray(dataRows)) {
         throw new Error("Invalid format");
      }
      
      await validateAndProcess(dataRows);
    } catch (e) {
      console.error("Manual Import AI Error:", e);
      setValidationErrors([{ row: 0, field: '解析格式', message: '数据极度不规则或AI服务遇到问题，请规范数据格式或稍后重试' }]);
      setImportStatus(null);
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
             className="bg-white/20 hover:bg-white/30 backdrop-blur-md text-white px-6 py-4 rounded-2xl font-black border border-white/20 transition text-sm flex items-center justify-center min-w-[200px]"
           >
             下载填报模板
           </button>
           <button 
             onClick={() => excelInputRef.current?.click()}
             className="bg-teal-500 text-white px-6 py-4 rounded-2xl font-black shadow-lg hover:bg-teal-600 transition flex items-center gap-2 text-sm ml-auto"
           >
             <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13h2"/><path d="M8 17h2"/><path d="M14 13h2"/><path d="M14 17h2"/></svg>
             选择 Excel 上传
           </button>
           <input type="file" ref={excelInputRef} hidden accept=".xlsx, .xls, .csv" onChange={handleFileUpload} />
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
            placeholder={`支持图片及视频自动识别。或手动粘贴数据：&#10;2026-03-30  张小五  2020-01  5  110  20  男  小一班  小班  ${activeStandard.metrics.map(m => m.thresholds.pass).join('  ')}`}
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
              {!importStatus.includes('成功导入') && (
                <p className="text-indigo-600 font-medium mt-2">AI 已经准备好了数据，现在您可以随意修改预览区文本，或者直接点击上方的深色按钮完成最终校验并提交录入。</p>
              )}
           </div>
        </div>
      )}
    </div>
  );
};

export default ImportView;
