/* Telegram Business Bot control adapter; action success requires readback. GPL-3.0-only. */
import {connectedBotAccess, type InspectableBot} from '../../lib/appManagers/utils/connectedBotAccess';
type BusinessBot = ({bot_id: number|string} & InspectableBot) | undefined;
type BusinessManager = {
 getConnectedBot:(force?:boolean)=>Promise<BusinessBot>,
 updateConnectedBot:(opts:{previousBotId:number, reviewedAccess?:string})=>Promise<unknown>,
};
// The Telegram request can outlive the panel. Only the actual settlement releases this guard.
type Principal = BusinessManager | string;
const updating = new Set<Principal>();
export const isBusinessUpdatePending = (owner: Principal) => updating.has(owner);
export function withBusinessDeadline<T>(operation: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('BUSINESS_RESPONSE_TIMEOUT')), 12000);
    operation.then(value => {clearTimeout(timer);resolve(value);}, error => {clearTimeout(timer);reject(error);});
  });
}

type DisconnectResult = 'DISCONNECTED' | 'VERIFIED_ABSENT' | 'STILL_CONNECTED' | 'ALREADY_ABSENT' | 'REVIEW_CHANGED' | 'UNKNOWN';

export async function disconnectBusinessBot(
  manager: BusinessManager,
  expectedId: number,
  isCurrentScope: () => boolean = () => true,
  owner: Principal = manager,
  reviewedAccess?: string
): Promise<DisconnectResult> {
  if(!Number.isSafeInteger(expectedId) || expectedId <= 0 || !isCurrentScope() || updating.has(owner)) return 'UNKNOWN';
  const before = await withBusinessDeadline(manager.getConnectedBot(true));
  if(!isCurrentScope() || updating.has(owner)) return 'UNKNOWN';
  if(!before) return reviewedAccess === undefined ? 'UNKNOWN' : 'ALREADY_ABSENT';
  if(Number(before.bot_id) !== expectedId) return reviewedAccess === undefined ? 'UNKNOWN' : 'REVIEW_CHANGED';
  if(reviewedAccess !== undefined && connectedBotAccess(before) !== reviewedAccess) return 'REVIEW_CHANGED';

  updating.add(owner);
  let mutation: Promise<unknown>;
  try {
    mutation = manager.updateConnectedBot(reviewedAccess === undefined ?
      {previousBotId: expectedId} : {previousBotId: expectedId, reviewedAccess});
  } catch(error) {
    updating.delete(owner);
    throw error;
  }

  // Keep the guard after a local timeout until the actual dispatched operation settles.
  const outcome = await withBusinessDeadline(Promise.resolve(mutation).then(
    () => 'ack' as const,
    (error: unknown) => {
      const message = (error as {message?: string} | null)?.message;
      return message === 'CONNECTED_BOT_ACCESS_CHANGED' || message === 'CONNECTED_BOT_CHANGED' ? 'changed' : 'unconfirmed';
    }
  ).finally(() => updating.delete(owner)));
  if(!isCurrentScope()) return 'UNKNOWN';
  if(outcome === 'changed') return 'REVIEW_CHANGED';
  const observed = await withBusinessDeadline(manager.getConnectedBot(true));
  if(!isCurrentScope()) return 'UNKNOWN';
  if(observed != null) return outcome === 'unconfirmed' && Number(observed.bot_id) === expectedId ? 'STILL_CONNECTED' : 'UNKNOWN';
  return outcome === 'ack' ? 'DISCONNECTED' : 'VERIFIED_ABSENT';
}
