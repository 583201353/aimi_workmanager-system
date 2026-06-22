#!/usr/bin/env node
// 羽哥工作管理系统 - 本地服务器
// 启动：node server.js
// 访问：http://aimiworklog.local:3000

const http = require('http');
const fs = require('fs');
const path = require('path');

const CUSTOM_DOMAIN = 'aimiworklog.local';
const START_PORT = 3000;
const MAX_PORT = 3010;
const DATA_DIR = __dirname;
const DATA_FILE = path.join(DATA_DIR, '工作数据.json');
const PORT_FILE = path.join(DATA_DIR, '.server-port');

let PORT = START_PORT;

// 检查端口是否可用
function isPortFree(port) {
  return new Promise((resolve) => {
    const testServer = http.createServer();
    testServer.listen(port, '127.0.0.1', () => {
      testServer.close(() => resolve(true));
    });
    testServer.on('error', () => resolve(false));
  });
}

// 自动查找可用端口
async function findPort() {
  for (let p = START_PORT; p <= MAX_PORT; p++) {
    if (await isPortFree(p)) return p;
  }
  throw new Error('无法找到可用端口 (3000-3010 均被占用)');
}

// 初始化数据文件
function initData() {
  if (!fs.existsSync(DATA_FILE)) {
    const sample = { tasks: loadSampleData() };
    fs.writeFileSync(DATA_FILE, JSON.stringify(sample, null, 2), 'utf-8');
    return sample;
  }
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
  } catch {
    return { tasks: [] };
  }
}

function loadSampleData() {
  const today = formatDate(new Date());
  const yesterday = formatDate(new Date(Date.now() - 86400000));
  return [
    { id: genId(), date: today,    title: '策划Q3营销活动方案', content: '需要与团队确认预算',       owner: '刘凡', cat: '营销', priority: 'high', status: 'todo', note: '' },
    { id: genId(), date: today,    title: '审核本周推文内容',   content: '',                             owner: '',     cat: '营销', priority: 'mid',  status: 'done', note: '' },
    { id: genId(), date: today,    title: '分析上周运营数据报表', content: '',                             owner: '王羽', cat: '运营', priority: 'high', status: 'todo', note: '' },
    { id: genId(), date: today,    title: '与助理开早会分配任务', content: '',                             owner: '',     cat: '管理', priority: 'mid',  status: 'done', note: '' },
    { id: genId(), date: yesterday, title: '官网内容更新',         content: '',                             owner: '刘千琦', cat: '运营', priority: 'mid',  status: 'done', note: '' },
    { id: genId(), date: yesterday, title: '客户跟进方案发送',     content: '已发送给张总',               owner: '刘凡', cat: '营销', priority: 'high', status: 'done', note: '' },
    { id: genId(), date: yesterday, title: '竞品调研报告',         content: '本周内完成即可',               owner: '',     cat: '营销', priority: 'low',  status: 'todo', note: '' },
  ];
}

function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function formatDate(d) { return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }

function readData() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')); }
  catch { return { tasks: [] }; }
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

// ── HTTP Server ──
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204); res.end(); return;
  }

  const url = new URL(req.url, 'http://localhost:' + PORT);
  const method = req.method;

  // ── 静态文件 ──
  if (method === 'GET' && (url.pathname === '/' || url.pathname === '/工作管理系统.html')) {
    const html = fs.readFileSync(path.join(__dirname, '工作管理系统.html'), 'utf-8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html); return;
  }

  // ── API: 获取所有任务 ──
  if (method === 'GET' && url.pathname === '/api/tasks') {
    const data = readData();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data.tasks)); return;
  }

  // ── API: 新增任务 ──
  if (method === 'POST' && url.pathname === '/api/tasks') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const task = JSON.parse(body);
        task.id = task.id || genId();
        const data = readData();
        data.tasks.push(task);
        writeData(data);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, task }));
      } catch(e) {
        res.writeHead(400); res.end(JSON.stringify({ error: e.message }));
      }
    }); return;
  }

  // ── API: 更新任务 ──
  if (method === 'PUT' && url.pathname.startsWith('/api/tasks/')) {
    const taskId = url.pathname.split('/').pop();
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const task = JSON.parse(body);
        const data = readData();
        const idx = data.tasks.findIndex(t => t.id === taskId);
        if (idx < 0) { res.writeHead(404); res.end(JSON.stringify({ error: 'not found' })); return; }
        data.tasks[idx] = { ...data.tasks[idx], ...task, id: taskId };
        writeData(data);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, task: data.tasks[idx] }));
      } catch(e) {
        res.writeHead(400); res.end(JSON.stringify({ error: e.message }));
      }
    }); return;
  }

  // ── API: 删除任务 ──
  if (method === 'DELETE' && url.pathname.startsWith('/api/tasks/')) {
    const taskId = url.pathname.split('/').pop();
    const data = readData();
    const before = data.tasks.length;
    data.tasks = data.tasks.filter(t => t.id !== taskId);
    if(data.tasks.length === before) { res.writeHead(404); res.end(JSON.stringify({ error: 'not found' })); return; }
    writeData(data);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true })); return;
  }

  // ── API: 批量导入 ──
  if (method === 'POST' && url.pathname === '/api/import') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const imported = JSON.parse(body);
        if (!imported.tasks || !Array.isArray(imported.tasks)) throw new Error('格式错误');
        writeData({ tasks: imported.tasks });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, count: imported.tasks.length }));
      } catch(e) {
        res.writeHead(400); res.end(JSON.stringify({ error: e.message }));
      }
    }); return;
  }

  // ── API: 导出 ──
  if (method === 'GET' && url.pathname === '/api/export') {
    const data = readData();
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="workbuddy-backup.json"'
    });
    res.end(JSON.stringify(data, null, 2)); return;
  }

  // 404
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'not found' }));
});

// 启动
initData();
(async () => {
  PORT = await findPort();
  server.listen(PORT, '127.0.0.1', () => {
    // 写入端口号供外部读取
    fs.writeFileSync(PORT_FILE, String(PORT), 'utf-8');
    const domainUrl = 'http://' + CUSTOM_DOMAIN + ':' + PORT;
    console.log('✅ 羽哥工作管理系统已启动');
    console.log('   端口: ' + PORT + (PORT !== START_PORT ? ' (' + START_PORT + ' 已占用，自动切换)' : ''));
    console.log('   打开: ' + domainUrl);
    console.log('   (或 http://localhost:' + PORT + ')');
    console.log('   数据文件: ' + DATA_FILE);
    console.log('   按 Ctrl+C 停止服务\n');
  });
})();
