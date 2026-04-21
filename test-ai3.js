import fs from 'fs';
const env = fs.readFileSync('.env', 'utf-8');
const DEEPSEEK_API_KEY = env.split('\n').find(line => line.startsWith('DEEPSEEK_API_KEY=')).split('=')[1];
const baseUrl = 'https://api.deepseek.com/v1/chat/completions';
const model = 'deepseek-chat';

const prompt = `
    你是一名资深幼儿体育教研员。请分析“全班”班级的群体运动表现。
    
    【班级背景】
    班级名称：全班
    年级阶段：幼儿
    
    【评价体系】
    []
    
    【全班平均数据】
    {"metric1": 10}
    
    任务要求：
    1. 现状解读：结合该年龄段（幼儿）的发育特点，解读全班平均水平。
    2. 风险识别：明确指出哪些指标低于体系设定的合格线，并分析可能的原因。
    3. 教学建议：针对薄弱环节，给出下一阶段的集体教学重点。
    
    必须输出严格的 JSON 格式，结构如下：
    {
      "analysis": "群体表现深度分析...",
      "keyWeakness": "核心薄弱项识别...",
      "actionPlan": "针对性的集体教学行动计划..."
    }
  `;

async function test() {
  const response = await fetch(baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${DEEPSEEK_API_KEY}`
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: `你是一个专业的幼儿教育和运动评估专家。请务必只输出合法的 JSON 格式内容，不要包含任何 Markdown 代码块标签或其他解释性文字。` },
        { role: 'user', content: prompt }
      ]
    })
  });
  
  if (!response.ok) {
    const errorData = await response.text();
    console.error('Error:', errorData);
    return;
  }
  
  const data = await response.json();
  console.log('Success:', data.choices[0].message.content);
}
test();
