import { execFileSync } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';

async function ready() {
  try {
    const response = await fetch('http://127.0.0.1:3000/', {
      redirect: 'error', signal: AbortSignal.timeout(1500)
    });
    return response.ok && (await response.text()).includes('<title>MovieMatch');
  } catch {
    return false;
  }
}

async function ensureRunning() {
  if (await ready()) return;
  process.env.PORT = '3000';
  await import('../server.js');
  for (let i = 0; i < 60; i++) {
    await wait(250);
    if (await ready()) return;
  }
  throw new Error('MovieMatch startup timed out');
}

await ensureRunning();
if (process.argv.includes('--open')) {
  execFileSync('powershell.exe', ['-NoProfile', '-Command', 'Start-Process http://localhost:3000'],
    { windowsHide: true });
}
