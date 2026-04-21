
import { ObservationRecord, Student, EvaluationStandard } from "../types";
import { api } from "../src/api";

/**
 * 提取 AI 返回文本中可能的 JSON 字符串并进行解析，兼容 markdown 代码块 
 */
function parseAIJSON(text: string, defaultVal: any) {
  if (!text) return defaultVal;
  try {
    return JSON.parse(text);
  } catch (e) {
    try {
       const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/);
       if (jsonMatch) return JSON.parse(jsonMatch[1]);
       
       const rawMatch = text.match(/```\s*([\s\S]*?)\s*```/);
       if (rawMatch) return JSON.parse(rawMatch[1]);
       
       // Fallback for arrays
       if (Array.isArray(defaultVal)) {
         const arrMatch = text.match(/\[[\s\S]*\]/);
         if (arrMatch) return JSON.parse(arrMatch[0]);
       } else {
         const objMatch = text.match(/\{[\s\S]*\}/);
         if (objMatch) return JSON.parse(objMatch[0]);
       }
    } catch (err) {
      console.error("Failed to parse extracted JSON", err);
    }
    return defaultVal;
  }
}

/**
 * AI 解析用户上传的体系文档
 */
export const parseStandardFromContent = async (content: string, fileName: string): Promise<EvaluationStandard> => {
  const prompt = `
    你是一名资深幼教评价系统专家。请深度分析这份名为 "${fileName}" 的评价体系文件。
    
    任务：
    1. 提取所有评价维度（指标）。
    2. 为每个指标设定科学的 key（英文驼峰）、label（中文名）、unit（单位）。
    3. 识别其对应的“优秀”和“合格”阈值数字。
    
    必须输出严格的 JSON 格式，结构如下：
    {
      "id": "string",
      "name": "string",
      "version": "string",
      "metrics": [
        {
          "key": "string",
          "label": "string",
          "unit": "string",
          "icon": "string",
          "description": "string",
          "thresholds": {
            "excellent": number,
            "pass": number
          }
        }
      ]
    }
    
    文件内容：${content}
  `;

  try {
    const response = await api.ai.generate(prompt, 'json');
    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("解析标准失败:", error);
    throw new Error("AI 无法识别该文档结构，请确保包含明确的指标和数值。");
  }
};

/**
 * 拍照识别数据：根据当前 activeStandard 动态对齐列
 */
export const extractDataFromImage = async (base64Data: string, mimeType: string, activeStandard: EvaluationStandard) => {
  const prompt = `
    您是一个光学字符识别和数据录入专家。请读取图片中的成绩表，并提取以下列信息（如果缺失则留空）：
    姓名、出生年月（YYYY-MM）、年龄、身高、体重、性别、班级、年级，以及各项评价指标的分数（只提取数字）。
    当前系统包含的评价指标：${activeStandard.metrics.map(m => m.label).join(', ')}
    
    将这批数据以严格的 JSON 数组形式返回，结构示例：
    [
      { "name": "张三", "gender": "男", "className": "小一班", "grade": "小班", "birthDate": "2020-01", "age": 5, "height": 110, "weight": 20, "10M折返跑": 8.5, ... }
    ]
    提示：如果当前模型不支持视觉分析，请返回空数组 [] 并提示用户需要在环境变量中配置支持视觉大模型(如 gpt-4o, qwen-vl-plus)。
  `;

  try {
    const response = await api.ai.generate(prompt, 'json', base64Data, mimeType);
    return response.text || "[]";
  } catch (err: any) {
    console.error("Image extract fail", err);
    throw new Error("图像识别失败，可能是当前配置的 AI 模型不支持视觉处理，请直接粘贴表格文本来进行智能提取。");
  }
};

export const extractDataFromVideo = async (base64Data: string, mimeType: string, activeStandard: EvaluationStandard) => {
  const prompt = `
    请观察视频内容分析幼儿的运动表现（如当前支持视频模型的话）。
    如果不支持视频文件，请返回空数组 []。
  `;

  try {
    const response = await api.ai.generate(prompt, 'text', base64Data, mimeType);
    return response.text || "[]";
  } catch (error) {
    console.error("视频分析失败:", error);
    throw new Error("视频分析失败，请检查模型是否支持视频，或视频文件过大。");
  }
};

export interface IndividualReportResponse {
  summary: string;
  strengths: string;
  improvements: string;
  parentTips: string;
  recommendedGames: Array<{
    title: string;
    target: string;
    play: string;
    duration: string;
  }>;
}

/**
 * 个体报告生成
 */
export const generateIndividualReport = async (student: Student, record: ObservationRecord, activeStandard: EvaluationStandard): Promise<IndividualReportResponse> => {
  const standardContext = JSON.stringify(activeStandard.metrics);
  const studentData = JSON.stringify(record.metrics);

  const prompt = `
    你是一名资深幼儿体育教育与心理发育专家。请遵循“科学数据为基，全人评价为本”的原则，为幼儿生成深度评估报告。
    
    【第一步：科学数据对标（严谨性）】
    请严格对比【本次实测数据】与【评价体系定义】中的 thresholds（优秀/合格线）。
    - 必须准确识别出哪些指标达到了 excellent，哪些处于 pass 边缘，哪些低于合格线。
    - 评价必须基于客观数据，不夸大，不回避问题。
    
    【第二步：全人评价生成（人文性）】
    在数据分析的基础上，结合幼儿的年龄、性别、身体发育（BMI）以及运动表现，进行全人维度的深度解读：
    - 身体素质：分析各项指标背后的身体机能联系（如：平衡能力好可能代表核心力量稳）。
    - 心理与习惯：从运动表现推测其意志品质、协调性及可能的运动兴趣。
    - 发展建议：不仅是补短板，更要从促进幼儿身心全面发展的角度给出建议。
    
    【输入信息】
    幼儿：${student.name} (${student.gender}, ${student.grade}, 出生日期: ${student.birthDate})
    身体发育：身高 ${student.height || '未录入'}cm, 体重 ${student.weight || '未录入'}kg
    评价体系：${standardContext}
    实测数据：${studentData}
    
    必须输出严格的 JSON 格式，结构如下：
    {
      "summary": "【科学对标结论】+【全人发展定性描述】",
      "strengths": "基于数据的优势分析，并挖掘其潜在的运动天赋...",
      "improvements": "客观指出未达标项，并从身体机能角度分析原因...",
      "parentTips": "不仅是运动建议，还应包含营养、作息及心理鼓励等全人关怀建议...",
      "recommendedGames": [
        {
          "title": "游戏名称",
          "target": "针对的具体指标与全人发展目标",
          "play": "玩法说明",
          "duration": "建议时长"
        }
      ]
    }
  `;

  try {
    const response = await api.ai.generate(prompt, 'json');
    return parseAIJSON(response.text, {});
  } catch (error) {
    console.error("生成个人报告失败:", error);
    throw error;
  }
};

/**
 * 班级报告生成
 */
export const generateClassReport = async (className: string, avgMetrics: Record<string, number>, activeStandard: EvaluationStandard, grade?: string) => {
  const standardContext = JSON.stringify(activeStandard.metrics);
  const avgData = JSON.stringify(avgMetrics);

  const prompt = `
    你是一名资深幼儿体育教研员。请分析“${className}”班级的群体运动表现。
    
    【班级背景】
    班级名称：${className}
    年级阶段：${grade || '未指定'}
    
    【评价体系】
    ${standardContext}
    
    【全班平均数据】
    ${avgData}
    
    任务要求：
    1. 现状解读：结合该年龄段（${grade || '幼儿'}）的发育特点，解读全班平均水平。
    2. 风险识别：明确指出哪些指标低于体系设定的合格线，并分析可能的原因。
    3. 教学建议：针对薄弱环节，给出下一阶段的集体教学重点。
    
    必须输出严格的 JSON 格式，结构如下：
    {
      "analysis": "群体表现深度分析...",
      "keyWeakness": "核心薄弱项识别...",
      "actionPlan": "针对性的集体教学行动计划..."
    }
  `;

  try {
    const response = await api.ai.generate(prompt, 'json');
    return parseAIJSON(response.text, { analysis: "无法生成分析", keyWeakness: "数据不足", actionPlan: "请检查测评数据" });
  } catch (error) {
    console.error("生成班级报告失败:", error);
    return { analysis: "无法生成分析", keyWeakness: "数据不足", actionPlan: "请检查测评数据" };
  }
};

/**
 * 方案库推荐
 */
export const getRecommendedGames = async (category: string) => {
  const prompt = `
    作为资深幼儿体育专家，请针对“${category}”这一运动能力维度，推荐3个有趣的体育游戏。
    如果类别是“全能挑战”，请提供综合性的身体素质游戏。
    
    必须输出严格的 JSON 格式对象，包含一个 "games" 数组，结构如下：
    {
      "games": [
        {
          "title": "string",
          "play": "string",
          "materials": "string",
          "diff": "string"
        }
      ]
    }
  `;

  try {
    const response = await api.ai.generate(prompt, 'json');
    let result = parseAIJSON(response.text, { games: [] });
    
    if (result && Array.isArray(result.games)) {
       return result.games;
    }
    return [];
  } catch (error) {
    console.error("获取推荐游戏失败:", error);
    return [];
  }
};

/**
 * 智能周教案生成 (基于班级薄弱项)
 */
export const generateWeeklyLessonPlan = async (className: string, weaknesses: string, activeStandard: EvaluationStandard, grade?: string): Promise<any> => {
  const standardContext = activeStandard.metrics.map(m => `${m.label}(单位:${m.unit})`).join(", ");
  
  const prompt = `
    你是一名资深幼儿体育教育专家。请为“${className}”制定一份针对性的“周体育活动教案”。
    
    【背景信息】
    1. 年级阶段：${grade || '幼儿'}（请确保游戏难度与此阶段匹配）
    2. 班级当前薄弱环节：${weaknesses}
    3. 评价体系指标：${standardContext}
    
    任务：
    设计一周3次体育活动（周一、周三、周五），每次活动必须包含：
    - 准备活动（Warm-up）：趣味性导入
    - 核心游戏/训练（Core Activities）：至少2个，需高度针对薄弱项，且符合${grade || '该年龄段'}的体能特点
    - 放松整理（Cool-down）：静态拉伸或呼吸调整
    
    必须输出严格的 JSON 格式，结构如下：
    {
      "title": "针对${weaknesses}的专项提升周计划",
      "targetWeakness": "${weaknesses}",
      "sessions": [
        {
          "day": "周一",
          "theme": "活动主题",
          "warmUp": "准备活动描述",
          "coreActivities": ["游戏1描述", "游戏2描述"],
          "coolDown": "放松活动描述",
          "duration": "25-30分钟",
          "equipment": "所需器材"
        }
      ]
    }
  `;

  try {
    const response = await api.ai.generate(prompt, 'json');
    return parseAIJSON(response.text, {});
  } catch (error) {
    console.error("生成教案失败:", error);
    throw new Error("AI 无法生成教案，请稍后再试。");
  }
};
