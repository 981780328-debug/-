import fetch from 'node-fetch';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || "kidosport-super-secret-key-2026";
const token = jwt.sign({ id: 'u-admin', role: 'MANAGER' }, JWT_SECRET, { expiresIn: '7d' });

async function testApi() {
  const generateRes = await fetch('http://localhost:3000/api/ai/generate', {
     method: 'POST',
     headers: { 
         'Content-Type': 'application/json',
         'Authorization': `Bearer ${token}`
     },
     body: JSON.stringify({
         prompt: 'hello',
         responseFormat: 'json'
     })
  });
  
  console.log(generateRes.status);
  const text = await generateRes.text();
  console.log(text);
}
testApi();
