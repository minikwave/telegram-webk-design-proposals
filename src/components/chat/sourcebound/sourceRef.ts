/* Sourcebound original-reference check. GPL-3.0-only.
 * An account-scoped cache lookup is not, by itself, evidence that a message
 * belongs to the task's original chat and message ID.
 */
export type SavedSourcePointer = {peerId: string | number, mid: number};
export type CandidateSource = {_?: string, peerId?: unknown, mid?: unknown} | null | undefined;

export function isVerifiedSourceMessage(candidate: CandidateSource, source: SavedSourcePointer): boolean {
  return candidate?._ === 'message' &&
    Number.isSafeInteger(source.mid) && source.mid > 0 &&
    Number.isSafeInteger(candidate.mid) && candidate.mid === source.mid &&
    typeof candidate.peerId !== 'undefined' &&
    String(candidate.peerId) === String(source.peerId);
}

/** Resolve using only the native manager supplied by the authenticated host.
 * The refresh must confirm this pointer in a fresh, scoped host response.
 * A cancelled UI must never consume a late lookup result.
 */
export async function resolveSourceWhileCurrent({source, isCurrent, read, refresh, timeoutMs=8000}: {
  source: SavedSourcePointer;
  isCurrent: () => boolean;
  read: () => CandidateSource;
  refresh: () => Promise<boolean>;
  timeoutMs?: number;
}): Promise<'ready' | 'unavailable' | 'stale'> {
  try {
    if(!isCurrent()) return 'stale';
    const snapshot=Object.freeze({peerId:String(source.peerId), mid:source.mid});
    if(!/^-?[1-9]\d*$/.test(snapshot.peerId)||!Number.isSafeInteger(Number(snapshot.peerId))||!Number.isSafeInteger(snapshot.mid)||snapshot.mid<=0) return 'unavailable';
    if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000) return 'unavailable';
    let timer: ReturnType<typeof setTimeout> | undefined;
    let found: boolean;
    try {
      found=await Promise.race([
        refresh(), new Promise<boolean>(resolve=>{timer=setTimeout(()=>resolve(false), timeoutMs);})
      ]);
    } finally {if(timer!==undefined)clearTimeout(timer);}
    if(!isCurrent()||String(source.peerId)!==snapshot.peerId||source.mid!==snapshot.mid) return 'stale';
    if(!found) return 'unavailable';
    return isVerifiedSourceMessage(read(), snapshot)?'ready':'unavailable';
  } catch{
    return isCurrent()?'unavailable':'stale';
  }
}

/** One shared slot for the three native feature panels, not the entire host.
 * A UI timeout cannot release the slot while the underlying host call is live.
 * No queue, no retry, no account/message data held by the gate. */
export function createNativeSourceGate() {
  let pending=false;
  return Object.freeze({
    isPending:()=>pending,
    async run<T>(isCurrent:()=>boolean, operation:()=>Promise<T>|T):Promise<T> {
      if(!isCurrent()) throw new Error('native_source_stale');
      if(pending) throw new Error('native_source_busy');
      pending=true;
      try {return await operation();} finally {pending=false;}
    }
  });
}
export const nativeSourceGate=createNativeSourceGate();
/** Bound the UI wait without cancelling or releasing an already dispatched call. */
export async function waitForSourceOperation<T>(operation:()=>Promise<T>, timeoutMs=8000):Promise<T> {
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000) throw new Error('invalid_source_timeout');
  let timer:ReturnType<typeof setTimeout>|undefined;
  try {return await Promise.race([operation(), new Promise<never>((_, reject)=>{
    timer=setTimeout(()=>reject(new Error('native_source_timeout')), timeoutMs);
  })]);} finally {if(timer!==undefined)clearTimeout(timer);}
}
