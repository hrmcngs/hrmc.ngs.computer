import { number, SafeError } from './core.js';

// A final standalone /ai-fix line may follow explanatory prose. Never execute
// quoted/fenced commands or choose between several commands in one comment.
export function commandText(body){
  if(typeof body!=='string')return '';
  const text=body.trim();
  if(!/[\r\n]/.test(text))return text;
  if(/```|~~~/.test(text))return '';
  const lines=text.split(/\r?\n/),last=lines.pop().trim();
  if(!/^\/ai-fix(?:\s|$)/.test(last)||lines.some(line=>/^\s*\//.test(line)))return '';
  return last;
}
export function commandMatches(body,command){
  const text=commandText(body);
  if(!text)return false;
  const parts=text.split(/\s+/);
  if(parts.shift()!==command)return false;
  let ai=false,reference=false;
  while(parts.length){
    const flag=parts.shift();
    if(flag==='--ai'&&!ai&&['/ai-fix','/ai-investigate','/ai-report-pr','/ai-review'].includes(command)){ai=true;if(!['tokyo','claude','codex','all'].includes(parts.shift()))return false;}
    else if(['--reference','--no-reference'].includes(flag)&&!reference&&['/ai-fix','/ai-report-pr'].includes(command))reference=true;
    else return false;
  }
  return true;
}
export function referenceChoice(event,env,cfg){
  const fallback=cfg.referencePreviousPRs??true;
  if(typeof fallback!=='boolean')throw new SafeError('CONFIG');
  if(env.GITHUB_EVENT_NAME==='issue_comment'){
    const parts=commandText(event.comment?.body).split(/\s+/);
    const text=parts.filter((p,i)=>p!=='--ai'&&parts[i-1]!=='--ai').join(' ');
    if(['/ai-fix','/ai-report-pr'].some(command=>text===`${command} --reference`))return true;
    if(['/ai-fix','/ai-report-pr'].some(command=>text===`${command} --no-reference`))return false;
  }
  if(env.GITHUB_EVENT_NAME==='workflow_dispatch'){
    const choice=event.inputs?.reference_previous??'default';
    if(!['default','on','off'].includes(choice))throw new SafeError('CONFIG');
    if(choice!=='default')return choice==='on';
  }
  return fallback;
}
export function isCommand(event, env, command, allowPR=false) {
  return env.GITHUB_EVENT_NAME === 'issue_comment'
    && event.action === 'created'
    && (!event.issue?.pull_request || (allowPR&&['/ai-fix','/ai-review'].includes(command)))
    && event.comment?.user?.type === 'User'
    && event.comment.user.login === env.GITHUB_ACTOR
    && typeof event.comment.body === 'string'
    && commandMatches(event.comment.body,command);
}
// Re-read from GitHub at preparation and publication. Deleted/edited commands cannot authorize work.
export async function requireCommand(gh, event, env, command, allowPR=false) {
  if (!isCommand(event,env,command,allowPR) || event.repository?.full_name !== gh.repo) throw new SafeError('ACCESS');
  const n=number(event.issue?.number),id=number(event.comment.id);
  const current=await gh.request(gh.path(`/issues/comments/${id}`));
  if (current.user?.type !== 'User' || current.user.login !== env.GITHUB_ACTOR
    || current.issue_url !== `https://api.github.com/repos/${gh.repo}/issues/${n}`
    || typeof current.body !== 'string' || current.body.trim() !== event.comment.body.trim()) throw new SafeError('ACCESS');
  return n;
}
