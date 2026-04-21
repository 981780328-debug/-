const fetch = require('node-fetch');
async function test() {
  const res = await fetch('http://localhost:3000/api/ai/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: '你好', responseFormat: 'json' })
  });
  console.log(res.status);
  const text = await res.text();
  console.log(text);
}
test();
