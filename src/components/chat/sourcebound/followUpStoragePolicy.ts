/* Sourcebound storage policy: ephemeral by default; persistent only by explicit choice.
 * SPDX-License-Identifier: GPL-3.0-only
 * Both stores contain user-authored titles: neither is encrypted.
 */
import type {FollowUpTask, FollowUpStatus, LocalTaskStorage} from './followUpStore';

export type FollowUpStorageMode = 'session' | 'device';
export type FollowUpStoredTask = {task:FollowUpTask, mode:FollowUpStorageMode};
type StoreOperations = {
  create:typeof import('./followUpStore')['createFollowUp'],
  list:typeof import('./followUpStore')['listFollowUps'],
  edit:typeof import('./followUpStore')['editFollowUp'],
  update:typeof import('./followUpStore')['updateFollowUp'],
  remove:typeof import('./followUpStore')['removeFollowUp'],
  clear:typeof import('./followUpStore')['clearFollowUps']
};

export function createFollowUpStoragePolicy({session, device, operations, sessionAvailable=true, deviceAvailable=true}: {
  session:LocalTaskStorage, device:LocalTaskStorage, operations:StoreOperations, sessionAvailable?:boolean, deviceAvailable?:boolean
}) {
  if(!session || !device || session===device) throw new TypeError('DISTINCT_STORES_REQUIRED');
  const selected=(mode:FollowUpStorageMode) => {
    if(mode==='session') return session;
    if(mode==='device') {if(!deviceAvailable) throw new Error('DEVICE_STORAGE_UNAVAILABLE');return device;}
    throw new Error('INVALID_STORAGE_MODE');
  };
  return {
    /** Session is the default; only an explicit device choice survives a browser session. */
    create(account:string|number, draft:Parameters<StoreOperations['create']>[1], mode:FollowUpStorageMode='session') {
      return operations.create(account, draft, selected(mode));
    },
    /** Read existing device tasks too, including v0.5 records: no silent deletion/migration. */
    list(account:string|number):FollowUpStoredTask[] {
      const all:FollowUpStoredTask[]=[
        ...operations.list(account, session).map(task=>({task, mode:'session' as const})),
        ...(deviceAvailable?operations.list(account, device).map(task=>({task, mode:'device' as const})):[])
      ];
      return all.sort((a, b)=>b.task.createdAt.localeCompare(a.task.createdAt));
    },
    /** A bad store must not hide valid tasks from the other store. Never rewrite
     * unreadable data, never report a partial count as complete. */
    listAvailable(account:string|number):{rows:FollowUpStoredTask[];issues:{mode:FollowUpStorageMode;reason:'UNAVAILABLE'|'UNSUPPORTED_SCHEMA'|'CORRUPTED'|'READ_FAILED'}[]} {
      const rows:FollowUpStoredTask[]=[], issues:{mode:FollowUpStorageMode;reason:'UNAVAILABLE'|'UNSUPPORTED_SCHEMA'|'CORRUPTED'|'READ_FAILED'}[]=[];
      for(const mode of ['session', 'device'] as const) {
        if(mode==='device'&&!deviceAvailable) {issues.push({mode, reason:'UNAVAILABLE'});continue;}
        try {rows.push(...operations.list(account, selected(mode)).map(task=>({task, mode})));}
        catch(error) {const message=error instanceof Error?error.message:'';issues.push({mode, reason:message==='UNSUPPORTED_TASK_SCHEMA'?'UNSUPPORTED_SCHEMA':message==='CORRUPTED_TASKS'?'CORRUPTED':'READ_FAILED'});}
        if(mode==='session'&&!sessionAvailable&&!issues.some(x=>x.mode===mode))issues.push({mode, reason:'UNAVAILABLE'});
      }
      return {rows:rows.sort((a, b)=>b.task.createdAt.localeCompare(a.task.createdAt)), issues};
    },
    listMode(account:string|number, mode:FollowUpStorageMode):FollowUpTask[] {return operations.list(account, selected(mode));},
    update(account:string|number, id:string, status:FollowUpStatus, mode:FollowUpStorageMode, expected?:FollowUpTask) {
      return operations.update(account, id, status, selected(mode), expected);
    },
    edit(account:string|number, id:string, changes:Parameters<StoreOperations['edit']>[2], mode:FollowUpStorageMode, expected?:FollowUpTask) {
      return operations.edit(account, id, changes, selected(mode), expected);
    },
    remove(account:string|number, id:string, mode:FollowUpStorageMode, expected?:FollowUpTask) {
      return operations.remove(account, id, selected(mode), expected);
    },
    clearSession(account:string|number) { operations.clear(account, session);if(!sessionAvailable) throw new Error('PARTIAL_CLEAR_FAILED'); },
    clearDevice(account:string|number) {if(!deviceAvailable) throw new Error('PARTIAL_CLEAR_FAILED');operations.clear(account, device);},
    /** Attempt both removals even if one storage fails; no false success on partial failure. */
    clear(account:string|number) {
      let failures=Number(!sessionAvailable)+Number(!deviceAvailable);
      for(const storage of [session, device]) {
        try {operations.clear(account, storage)} catch{failures++}
      }
      if(failures) throw new Error('PARTIAL_CLEAR_FAILED');
    }
  };
}

/** Pure view of account-scoped tasks; no writes, source inspection, or network. */
export function localTaskDay(offset=0, now=new Date()):string {
  const date=new Date(now.getFullYear(), now.getMonth(), now.getDate()+offset, 12);
  return [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth()+1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export type FollowUpView = {query:string;status:'all'|'open'|'done';due:'all'|'overdue'|'today'|'future'|'none';order:'newest'|'due'};
export function projectFollowUps(rows:readonly FollowUpStoredTask[], view:FollowUpView, today:string):FollowUpStoredTask[] {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(today)||typeof view.query!=='string'||
     !['all', 'open', 'done'].includes(view.status)||!['all', 'overdue', 'today', 'future', 'none'].includes(view.due)||!['newest', 'due'].includes(view.order)) throw new Error('INVALID_TASK_VIEW');
  const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().trim();
  const query=normalize(view.query.slice(0, 80));
  const filtered=rows.filter(({task})=>{
    if(view.status!=='all'&&task.status!==view.status) return false;
    if(query&&!normalize(task.title).includes(query)) return false;
    const date=task.dueDate;
    if(view.due==='none') return date===null;
    if(view.due==='overdue') return task.status==='open'&&date!==null&&date<today;
    if(view.due==='today') return date===today;
    if(view.due==='future') return date!==null&&date>today;
    return true;
  });
  return filtered.sort((a, b)=>{
    if(view.order==='due') {
      const ad=a.task.dueDate, bd=b.task.dueDate;
      if(ad!==bd) {if(ad===null) return 1;if(bd===null) return -1;return ad.localeCompare(bd);}
    }
    return b.task.createdAt.localeCompare(a.task.createdAt);
  });
}

/** Same-origin cooperative exclusion for durable mutations. No queued UI action:
 * a busy or unsupported lock fails closed, and the caller rechecks its lifetime
 * inside the lock. This cannot coordinate older clients or non-cooperating code. */
export async function runDeviceMutation<T>(locks:Pick<LockManager, 'request'>|undefined, key:string, isCurrent:()=>boolean, mutate:()=>T):Promise<T> {
  if(!locks||typeof locks.request!=='function') throw new Error('DEVICE_LOCK_UNAVAILABLE');
  if(!isCurrent()) throw new Error('TASK_CONTEXT_CHANGED');
  return await locks.request('sourcebound-device:'+key, {mode:'exclusive', ifAvailable:true}, lock=>{
    if(!lock) throw new Error('DEVICE_STORAGE_BUSY');
    if(!isCurrent()) throw new Error('TASK_CONTEXT_CHANGED');
    return mutate();
  });
}
