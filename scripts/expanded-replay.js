import {execFileSync} from 'node:child_process';

for(const coverage of ['original','before','after']){
  for(const task of coverage==='original'?['groups']:['groups','individual']){
    execFileSync(process.execPath,['scripts/replay32.js','--cached','--'+task,'--coverage='+coverage],{stdio:'inherit'});
  }
}
await import('./expanded-report.js');
