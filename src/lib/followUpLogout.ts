/** Erase browser-local follow-ups even if their UI was never opened in this tab. */
export const followUpPrefix = 'telegram-sourcebound-tasks-v1:';
const testPrefix = 'telegram-sourcebound-test-tasks-v1:';
export function followUpStorageKey(key: string, test: boolean) {
  return test && key.startsWith(followUpPrefix) ? testPrefix + key.slice(followUpPrefix.length) : key;
}
type StoreKind = 'localStorage' | 'sessionStorage';
type TemporaryStore = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;
const temporaryByHost = new WeakMap<object, Partial<Record<StoreKind, TemporaryStore>>>();

/** A tab with disabled web storage still participates in the host's normal logout cleanup. */
export function temporaryFollowUpStore(host: object, kind: StoreKind): TemporaryStore {
  let stores = temporaryByHost.get(host);
  if(!stores) {
    stores = {};
    temporaryByHost.set(host, stores);
  }
  if(stores[kind]) return stores[kind];
  const entries = new Map<string, string>();
  return stores[kind] = {
    get length() {return entries.size;},
    key: index => [...entries.keys()][index] ?? null,
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => {entries.set(key, value);},
    removeItem: key => {entries.delete(key);}
  };
}

export type FollowUpLogoutEvent = {accountNumber?: number, followUpUserId?: string | number, followUpTest?: boolean};

function clearLoggedOutFollowUpStore(storage: Pick<Storage, 'length' | 'key' | 'removeItem'>, event: FollowUpLogoutEvent) {
  const all = event.accountNumber === undefined && event.followUpUserId === undefined;
  const id = String(event.followUpUserId);
  if(!all && (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)))) return;
  if(all) {
    for(let i = storage.length - 1; i >= 0; i--) {
      const key = storage.key(i);
      if(key && [followUpPrefix, testPrefix].some(prefix => key.startsWith(prefix) && /^[1-9]\d*$/.test(key.slice(prefix.length)))) storage.removeItem(key);
    }
  } else {
    storage.removeItem(followUpStorageKey(followUpPrefix + id, !!event.followUpTest));
  }
}

export function clearLoggedOutFollowUps(host: Pick<Window, 'localStorage' | 'sessionStorage'>, event: FollowUpLogoutEvent) {
  for(const kind of ['sessionStorage', 'localStorage'] as const) {
    const temporary = temporaryByHost.get(host)?.[kind];
    if(temporary) clearLoggedOutFollowUpStore(temporary, event);
    try {
      clearLoggedOutFollowUpStore(host[kind], event);
    } catch{
      // One browser store may be inaccessible. Still clean the other and finish host logout.
    }
  }
}
