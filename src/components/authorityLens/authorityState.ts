/* Native Account Business Bot state parser — do not infer external financial rights. GPL-3.0-only. */
export type BusinessBotView={status:'CONNECTED'|'DISCONNECTED'|'UNKNOWN', botId:string|null, rights:string[], recipientScope:'ALL'|'SELECTED'|'EXCEPT_SELECTED'|'NONE'|'UNKNOWN', checkedAt:string|null};
type RecipientScope = BusinessBotView['recipientScope'];
const selectors = ['existing_chats', 'new_chats', 'contacts', 'non_contacts'] as const;

function recipientScope(value: unknown): RecipientScope {
  if(!value || typeof value !== 'object' || Array.isArray(value)) return 'UNKNOWN';
  const recipients = value as Record<string, unknown>;
  const rawFlags = recipients.pFlags;
  if(rawFlags !== undefined && (!rawFlags || typeof rawFlags !== 'object' || Array.isArray(rawFlags))) return 'UNKNOWN';
  const flags = (rawFlags ?? {}) as Record<string, unknown>;
  const known = new Set<string>([...selectors, 'exclude_selected']);
  if(Object.entries(flags).some(([key, flag]) => !known.has(key) || typeof flag !== 'boolean')) return 'UNKNOWN';
  const {users, exclude_users: excluded} = recipients;
  if((users !== undefined && !Array.isArray(users)) || (excluded !== undefined && !Array.isArray(excluded))) return 'UNKNOWN';
  if(recipients._ !== 'businessBotRecipients' && rawFlags === undefined && users === undefined && excluded === undefined) return 'UNKNOWN';

  // Telegram unions the selected categories and users, then applies the inverse and explicit exceptions.
  const allSelected = (flags.existing_chats === true && flags.new_chats === true) ||
    (flags.contacts === true && flags.non_contacts === true);
  const hasSelection = allSelected || selectors.some(key => flags[key] === true) || (Array.isArray(users) && users.length > 0);
  const hasExceptions = Array.isArray(excluded) && excluded.length > 0;
  if(flags.exclude_selected === true) {
    if(allSelected) return 'NONE';
    return hasSelection || hasExceptions ? 'EXCEPT_SELECTED' : 'ALL';
  }
  if(allSelected) return hasExceptions ? 'EXCEPT_SELECTED' : 'ALL';
  return hasSelection ? 'SELECTED' : 'NONE';
}
export function deriveBusinessBotView(bot:unknown, {verified=false, checkedAt=null}:{verified?:boolean, checkedAt?:string|null}={}):BusinessBotView {
  const unknown:BusinessBotView={status:'UNKNOWN', botId:null, rights:[], recipientScope:'UNKNOWN', checkedAt:null};
  if(!verified) return unknown;
  if(bot===null||bot===undefined) return {status:'DISCONNECTED', botId:null, rights:[], recipientScope:'UNKNOWN', checkedAt};
  if(typeof bot!=='object'||!bot) return unknown;
  const obj=bot as Record<string, unknown>;const id=obj.bot_id;
  const rawId = typeof id === 'number' || typeof id === 'string' ? String(id) : '';
  if(!/^[1-9]\d{0,15}$/.test(rawId) || !Number.isSafeInteger(Number(rawId))) return unknown;
  const rights=obj.rights && typeof obj.rights==='object' ? obj.rights as Record<string, unknown> : {};
  const flags=rights.pFlags && typeof rights.pFlags==='object' ? rights.pFlags as Record<string, unknown> : {};
  const active=Object.entries(flags).filter(([key, value])=>value===true&&/^[a-z_]{1,45}$/.test(key)).map(([key])=>key);
  return {status:'CONNECTED', botId:String(id), rights:active, recipientScope:recipientScope(obj.recipients), checkedAt};
}
