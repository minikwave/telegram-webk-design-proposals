/* Resilient local storage access — denied browser storage must not crash Telegram.
 * SPDX-License-Identifier: GPL-3.0-only
 * Memory fallback is temporary and MUST be disclosed in UI.
 */
import {followUpStorageKey, temporaryFollowUpStore} from '@lib/followUpLogout';
import type {LocalTaskStorage} from './followUpStore';
export type StorageAccess = {storage:LocalTaskStorage, available:boolean};
export function createBrowserStorageAccess(host: Pick<Window, 'sessionStorage'|'localStorage'>, test = false):{
  session:StorageAccess, device:StorageAccess
} {
  const access=(mode:'sessionStorage'|'localStorage'):StorageAccess=>{
    let storage:LocalTaskStorage;
    let available=true;
    try {
      storage=host[mode];
      if(!storage || typeof storage.getItem!=='function'||typeof storage.setItem!=='function'||typeof storage.removeItem!=='function')
        throw new Error('STORAGE_UNAVAILABLE');
      const probe='__sourcebound_storage_probe__';
      // Fail closed if the browser denies access even though the Storage getter exists.
      if(storage.getItem(probe)!==null) throw new Error('STORAGE_PROBE_CONFLICT');
      storage.setItem(probe, '1');
      if(storage.getItem(probe)!=='1') throw new Error('STORAGE_PROBE_FAILED');
      storage.removeItem(probe);
    } catch{
      available=false;
      storage=temporaryFollowUpStore(host, mode);
    }
    return {storage:{
      getItem: key=>storage.getItem(followUpStorageKey(key, test)),
      setItem: (key, value)=>storage.setItem(followUpStorageKey(key, test), value),
      removeItem: key=>storage.removeItem(followUpStorageKey(key, test))
    }, available};
  };
  return {
    session:access('sessionStorage'), device:access('localStorage')
  };
}
