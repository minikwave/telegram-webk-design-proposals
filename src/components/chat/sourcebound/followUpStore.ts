/* Sourcebound — device-only personal tasks. SPDX-License-Identifier: GPL-3.0-only */
/** Persist only a user-authored task title, due date and native message reference.
 * Never persist a forwarded sender, whole source text or wallet/financial secret. */
export type FollowUpStatus = 'open' | 'done';
export type FollowUpTask = {
  id: string; peerId: string; mid: number; threadId?: number; title: string;
  dueDate: string | null; status: FollowUpStatus;
  createdAt: string; updatedAt: string; schemaVersion: 1;
};
const STORAGE_PREFIX = 'telegram-sourcebound-tasks-v1:';
export const validDate = (value: unknown): value is string => {
  if(typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if(year === 0) return false;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day;
};
const MAX_TASKS = 500;
const MAX_STORAGE_CHARS = 1024 * 1024;
const TASK_KEYS = new Set(['schemaVersion', 'id', 'peerId', 'mid', 'threadId', 'title', 'dueDate', 'status', 'createdAt', 'updatedAt']);
const validTimestamp = (v:unknown):v is string => typeof v==='string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString()===v;
const validNumber = (value: unknown) => (typeof value === 'number' && Number.isSafeInteger(value) && value !== 0) ||
  (typeof value === 'string' && /^-?[1-9]\d{0,19}$/.test(value) && Number.isSafeInteger(Number(value)));
export const accountKey = (account: unknown): string => {
  if(!validNumber(account) || Number(account)<=0) throw new Error('INVALID_ACCOUNT');
  return STORAGE_PREFIX + String(account);
};
const asTask = (obj: unknown): obj is FollowUpTask => {
  if(!obj || typeof obj !== 'object') return false;
  const x = obj as Partial<FollowUpTask>;
  return Object.getPrototypeOf(obj)===Object.prototype && Object.keys(obj).every(k=>TASK_KEYS.has(k)) &&
    x.schemaVersion === 1 && typeof x.id === 'string' && /^[A-Za-z0-9_-]{1,99}$/.test(x.id) &&
    typeof x.peerId==='string' && validNumber(x.peerId) && typeof x.mid === 'number' && Number.isSafeInteger(x.mid) && x.mid > 0 &&
    (x.threadId === undefined || (Number.isSafeInteger(x.threadId) && x.threadId > 0)) &&
    typeof x.title === 'string' && x.title.length > 0 && x.title.length <= 140 &&
    (x.dueDate === null || validDate(x.dueDate)) &&
    (x.status === 'open' || x.status === 'done') && validTimestamp(x.createdAt) && validTimestamp(x.updatedAt);
};
export type LocalTaskStorage = Pick<Storage, 'getItem'|'setItem'|'removeItem'>;
function read(account: string | number, storage: LocalTaskStorage): FollowUpTask[] {
  const raw = storage.getItem(accountKey(account));
  if(raw===null) return [];
  if(typeof raw!=='string'||raw.length>MAX_STORAGE_CHARS) throw new Error('CORRUPTED_TASKS');
  let parsed:unknown;
  try {parsed=JSON.parse(raw);} catch{throw new Error('CORRUPTED_TASKS');}
  // Unknown versions are preserved byte-for-byte, never guessed or downgraded.
  const futureVersion=(v:unknown)=>!!v&&typeof v==='object'&&Number.isSafeInteger((v as {schemaVersion?:number}).schemaVersion)&&Number((v as {schemaVersion?:number}).schemaVersion)>1;
  if(futureVersion(parsed)||(Array.isArray(parsed)&&parsed.length<=MAX_TASKS&&parsed.some(futureVersion))) throw new Error('UNSUPPORTED_TASK_SCHEMA');
  if(!Array.isArray(parsed) || parsed.length > MAX_TASKS || !parsed.every(asTask) || new Set(parsed.map(x=>x.id)).size!==parsed.length) {
    // Do not silently delete malformed records when the next edit rewrites localStorage.
    throw new Error('CORRUPTED_TASKS');
  }
  return parsed;
}
function write(account: string | number, items: FollowUpTask[], storage: LocalTaskStorage) {
  if(items.length > MAX_TASKS) throw new Error('TASK_LIMIT');
  if(!items.every(asTask)||new Set(items.map(x=>x.id)).size!==items.length) throw new Error('CORRUPTED_TASKS');
  const key=accountKey(account), encoded=JSON.stringify(items);
  if(encoded.length>MAX_STORAGE_CHARS) throw new Error('TASK_STORAGE_LIMIT');
  storage.setItem(key, encoded);
  if(storage.getItem(key)!==encoded) throw new Error('TASK_WRITE_UNVERIFIED');
}
export function listFollowUps(account: string | number, storage: LocalTaskStorage): FollowUpTask[] {
  return read(account, storage).sort((a, b)=>b.createdAt.localeCompare(a.createdAt));
}
export function createFollowUp(account: string | number, draft: {
  peerId: string|number; mid: number; threadId?:number; title:string; dueDate?:string|null;
}, storage: LocalTaskStorage): FollowUpTask {
  if(!validNumber(draft.peerId) || !Number.isSafeInteger(draft.mid) || draft.mid <= 0 ||
     (draft.threadId!==undefined && (!Number.isSafeInteger(draft.threadId) || draft.threadId<=0))) throw new Error('INVALID_SOURCE');
  if(typeof draft.title !== 'string') throw new Error('INVALID_TITLE');
  const title=draft.title.trim();
  if(!title || title.length > 140) throw new Error('INVALID_TITLE');
  const dueDate=draft.dueDate ?? null;
  if(dueDate !== null && !validDate(dueDate)) throw new Error('INVALID_DATE');
  const tasks=read(account, storage);
  if(tasks.length>=MAX_TASKS) throw new Error('TASK_LIMIT');
  const now=new Date().toISOString();
  const task: FollowUpTask={schemaVersion:1, id:crypto.randomUUID(), peerId:String(draft.peerId), mid:draft.mid,
    ...(draft.threadId!==undefined?{threadId:draft.threadId}:{}),
    title, dueDate, status:'open', createdAt:now, updatedAt:now};
  write(account, [...tasks, task], storage);return task;
}
/** Optimistic revision check for a stale visible list. This does not provide
 * a cross-tab transaction: localStorage read/modify/write is not atomic. */
export function sameTaskRevision(a:FollowUpTask, b:FollowUpTask):boolean {
  return a.id===b.id&&a.peerId===b.peerId&&a.mid===b.mid&&a.threadId===b.threadId&&a.title===b.title&&a.dueDate===b.dueDate&&a.status===b.status&&a.createdAt===b.createdAt&&a.updatedAt===b.updatedAt&&a.schemaVersion===b.schemaVersion;
}
// Millisecond clock ties and clock rollback must not recreate a stale revision.
function nextTaskRevision(previous:string):string {
  const date=new Date(Math.max(Date.now(), Date.parse(previous)+1));
  const next=date.toISOString();
  if(!validTimestamp(next)) throw new Error('TASK_REVISION_EXHAUSTED');
  return next;
}
export function updateFollowUp(account: string|number, id:string, status:FollowUpStatus, storage:LocalTaskStorage, expected?:FollowUpTask): boolean {
  if(!['open', 'done'].includes(status)) throw new Error('INVALID_STATUS');
  const tasks=read(account, storage);const item=tasks.find(x=>x.id===id);if(!item||(expected&&!sameTaskRevision(item, expected))) return false;
  item.status=status;item.updatedAt=nextTaskRevision(item.updatedAt);write(account, tasks, storage);return true;
}
/** Revisions are user-driven and preserve the original source ref. */
export function editFollowUp(account:string|number, id:string, changes:{title:string, dueDate?:string|null}, storage:LocalTaskStorage, expected?:FollowUpTask):boolean {
  if(typeof changes.title !== 'string') throw new Error('INVALID_TITLE');
  const title=changes.title.trim();
  if(!title||title.length>140) throw new Error('INVALID_TITLE');
  const dueDate=changes.dueDate??null;
  if(dueDate!==null&&!validDate(dueDate)) throw new Error('INVALID_DATE');
  const tasks=read(account, storage), task=tasks.find(x=>x.id===id);
  if(!task||(expected&&!sameTaskRevision(task, expected))) return false;
  task.title=title;task.dueDate=dueDate;task.updatedAt=nextTaskRevision(task.updatedAt);
  write(account, tasks, storage);return true;
}
export function removeFollowUp(account: string|number, id:string, storage:LocalTaskStorage, expected?:FollowUpTask): boolean {
  const tasks=read(account, storage);if(expected&&!tasks.some(x=>x.id===id&&sameTaskRevision(x, expected))) return false;const next=tasks.filter(x=>x.id!==id);
  if(next.length===tasks.length) return false;write(account, next, storage);return true;
}
export function clearFollowUps(account: string|number, storage:LocalTaskStorage) {const key=accountKey(account);storage.removeItem(key);if(storage.getItem(key)!==null) throw new Error('TASK_CLEAR_UNVERIFIED');}
