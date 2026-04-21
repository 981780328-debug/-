import fs from 'fs';
const env = fs.readFileSync('.env', 'utf-8');
const DEEPSEEK_API_KEY = env.split('\n').find(line => line.startsWith('DEEPSEEK_API_KEY=')).split('=')[1];
const baseUrl = 'https://api.deepseek.com/v1/chat/completions';
const model = 'deepseek-chat';

const prompt = `必须输出严格的 JSON 格式数组，结构如下：
    [
      { "a": "b" }
    ]`;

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
        { role: 'system', content: `你是一个专业的幼儿教育和运动评估专家。请务必只输出合法的 JSON 格式内容。` },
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
