
import { GoogleGenAI, Type } from "@google/genai";
import { ObservationRecord, Student, EvaluationStandard } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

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
    
    必须输出严格的 JSON 格式。
    
    文件内容：${content}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: { 
        responseMimeType: "application/json",
        // 使用 responseSchema 确保输出结构与 EvaluationStandard 类型对齐
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            name: { type: Type.STRING },
            version: { type: Type.STRING },
            metrics: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  key: { type: Type.STRING },
                  label: { type: Type.STRING },
                  unit: { type: Type.STRING },
                  icon: { type: Type.STRING },
                  description: { type: Type.STRING },
                  thresholds: {
                    type: Type.OBJECT,
                    properties: {
                      excellent: { type: Type.NUMBER },
                      pass: { type: Type.NUMBER }
                    },
                    required: ["excellent", "pass"]
                  }
                },
                required: ["key", "label", "unit", "icon", "description", "thresholds"]
              }
            }
          },
          required: ["id", "name", "version", "metrics"]
        }
      }
    });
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
  const metricDescriptions = activeStandard.metrics.map(m => `${m.label}(key:${m.key},单位:${m.unit})`).join(", ");
  const prompt = `
    你是一个数据录入专家。请读取图片中的成绩表并对齐到当前系统评价指标。
    
    当前系统指标定义：${metricDescriptions}
    
    任务：
    1. 提取：姓名, 性别, 出生日期, 班级, 年级。
    2. 提取数据并映射到上述指标 key 中。
    
    输出格式要求（纯文本，每行一条数据，空格分隔）：
    姓名 性别 出生日期 班级 年级 指标1分数 指标2分数 ...
  `;

  // 修正多模态输入结构，遵循 contents: { parts: [...] } 规范
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: {
      parts: [
        { inlineData: { data: base64Data, mimeType } },
        { text: prompt }
      ]
    }
  });
  return response.text || "";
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
 * 个体报告：根据 activeStandard 的阈值定义进行逻辑推理，使用 Pro 模型进行复杂分析
 */
export const generateIndividualReport = async (student: Student, record: ObservationRecord, activeStandard: EvaluationStandard): Promise<IndividualReportResponse> => {
  const standardContext = JSON.stringify(activeStandard.metrics);
  const studentData = JSON.stringify(record.metrics);

  const prompt = `
    作为运动评估专家，请根据以下自定义评价体系和幼儿数据生成深度报告。
    
    评价体系定义：${standardContext}
    幼儿：${student.name}, ${student.grade}
    实测数据：${studentData}
    
    任务：
    1. 对比数据与体系中的 thresholds（excellent/pass）。
    2. 识别哪些指标超过了 excellent，哪些低于 pass。
    3. 生成针对性报告和3个具体的运动干预游戏。
    
    返回 JSON 结构。
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: prompt,
      config: { 
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            strengths: { type: Type.STRING },
            improvements: { type: Type.STRING },
            parentTips: { type: Type.STRING },
            recommendedGames: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  target: { type: Type.STRING },
                  play: { type: Type.STRING },
                  duration: { type: Type.STRING }
                },
                required: ["title", "target", "play", "duration"]
              }
            }
          },
          required: ["summary", "strengths", "improvements", "parentTips", "recommendedGames"]
        }
      }
    });
    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("生成个人报告失败:", error);
    throw error;
  }
};

/**
 * 班级报告：分析群体与标准的偏差，使用 Pro 模型进行复杂逻辑推理
 */
export const generateClassReport = async (className: string, avgMetrics: Record<string, number>, activeStandard: EvaluationStandard) => {
  const standardContext = JSON.stringify(activeStandard.metrics);
  const avgData = JSON.stringify(avgMetrics);

  const prompt = `
    分析“${className}”的群体运动表现。
    评价体系：${standardContext}
    全班平均数据：${avgData}
    
    请输出 JSON。
    要求：必须提及具体哪个指标低于体系设定的合格线。
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: prompt,
      config: { 
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            analysis: { type: Type.STRING },
            keyWeakness: { type: Type.STRING },
            actionPlan: { type: Type.STRING }
          },
          required: ["analysis", "keyWeakness", "actionPlan"]
        }
      }
    });
    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("生成班级报告失败:", error);
    return { analysis: "无法生成分析", keyWeakness: "数据不足", actionPlan: "请检查测评数据" };
  }
};

/**
 * 方案库：根据具体指标推荐游戏
 * 修补 LibraryView.tsx 报错：添加缺失的 getRecommendedGames 导出函数
 */
export const getRecommendedGames = async (category: string) => {
  const prompt = `
    作为资深幼儿体育专家，请针对“${category}”这一运动能力维度，推荐3个有趣的体育游戏。
    如果类别是“全能挑战”，请提供综合性的身体素质游戏。
    
    必须输出严格的 JSON 格式数组。
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: { 
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              play: { type: Type.STRING },
              materials: { type: Type.STRING },
              diff: { type: Type.STRING }
            },
            required: ["title", "play", "materials", "diff"]
          }
        }
      }
    });
    return JSON.parse(response.text || "[]");
  } catch (error) {
    console.error("获取推荐游戏失败:", error);
    return [];
  }
};
