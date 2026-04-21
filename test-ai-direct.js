require('dotenv').config();
const apiKey = process.env.AI_API_KEY || process.env.DEEPSEEK_API_KEY;
const baseUrl = process.env.AI_BASE_URL || 'https://api.deepseek.com/v1/chat/completions';
const model = process.env.AI_MODEL || 'deepseek-chat';

async function test() {
  console.log("Key:", apiKey ? "Set" : "Not Set");
  const response = await fetch(baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: `你是一个专业的专家。请输出 JSON。` },
        { role: 'user', content: 'hello' }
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
