import fs from 'fs';
const env = fs.readFileSync('.env', 'utf-8');
const DEEPSEEK_API_KEY = env.split('\n').find(line => line.startsWith('DEEPSEEK_API_KEY=')).split('=')[1];
const baseUrl = 'https://api.deepseek.com/v1/chat/completions';
const model = 'deepseek-chat';

const category = '平衡能力';
const prompt = `
    作为资深幼儿体育专家，请针对“${category}”这一运动能力维度，推荐3个有趣的体育游戏。
    如果类别是“全能挑战”，请提供综合性的身体素质游戏。
    
    必须输出严格的 JSON 格式数组，结构如下：
    [
      {
        "title": "string",
        "play": "string",
        "materials": "string",
        "diff": "string"
      }
    ]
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
      ],
      response_format: { type: 'json_object' }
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
