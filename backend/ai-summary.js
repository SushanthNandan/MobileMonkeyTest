const fs = require('fs');
const path = require('path');
const { VertexAI } = require('@google-cloud/vertexai');

const project = process.env.GOOGLE_PROJECT_ID;
const location = 'us-central1'; // or 'us-east1' / 'europe-west4'

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS || !project) {
  console.error('❌ Missing GOOGLE_APPLICATION_CREDENTIALS or GOOGLE_CLOUD_PROJECT');
  process.exit(1);
}

// 🔁 Find latest log file
function getLatestLogFile(logDir = './logs') {
  
    // Resolve the log directory relative to the project root
    let resolvedLogDir = path.resolve(process.cwd(), logDir); // Use process.cwd() instead of __dirname
    console.log(`🗂 Original log directory: ${resolvedLogDir}`);
  
    // Replace 'backend' with 'logs' in the resolved path
    if (resolvedLogDir.includes('backend')) {
      resolvedLogDir = resolvedLogDir.replace('backend/','');
    }
    console.log(`🗂 Updated log directory: ${resolvedLogDir}`);
  
    logDir = resolvedLogDir;
    
    const files = fs.readdirSync(logDir)
    .filter(f => f.startsWith('device_log_') && f.endsWith('.txt'))
    .map(f => ({
      name: f,
      time: fs.statSync(path.join(logDir, f)).mtime.getTime()
    }))
    .sort((a, b) => b.time - a.time);

  if (files.length === 0) {
    console.error('❌ No log files found in logs/');
    process.exit(1);
  }

  return path.join(logDir, files[0].name);
}

// 🧠 Call Gemini via Vertex AI
async function summarizeAppFromFile(filePath) {
  const appText = fs.readFileSync(filePath, 'utf-8');

  const vertexAI = new VertexAI({ project: project, location });
  const generativeModel = vertexAI.getGenerativeModel({
    model: 'gemini-2.5-pro', // or gemini-1.5-pro
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 2048
    }
  });

  const prompt = `
Analyze the following Android app log data and provide a clear summary:

- 🧠 CPU/Memory/GPU usage
- 🎮 Frame rate or jank issues
- 🛠 Performance problems
- ✅ Optimization ideas
- 🚨 Warnings (e.g. memory leaks)
- FATAL EXCEPTIONs or ANRs,

Just show 5 points of improvement. with beautifications.

Also return the data properly formated it , add line breaks, and make it easy to read. 

Example output:

1. **Optimize Main Thread Operations:** Profile the app to identify the code . 2. **Resolve ClassNotFoundException:** Verify that the library (or its equivalent). \n\n3. **Implement Memory Leak Detection:** Use memory profiling tools 
Strickly follow the format of the example output. don't mention or new lins breaks etc.

like
 1. **    .
 2. **    .
 3. **    .
 4. **    .
 5. **    .

"""
${appText}
"""
`;

  const result = await generativeModel.generateContent(prompt);
  const response = result.response;
  console.log('\n📦 Vertex AI Gemini Summary:\n');
  const output = response.candidates?.[0]?.content?.parts?.[0]?.text;
  console.log('\n📦 Vertex AI Gemini Summary:\n');
  console.log(output || '❌ No output from Gemini');
  return output || '❌ No output from Gemini';
}




module.exports = {
  summarizeAppFromFile,
  getLatestLogFile,
};