/* Topic Lens — local-only Worker. SPDX-License-Identifier: GPL-3.0-only. */
import {analyzeLocal, type IndexedMessage} from './model';
type Request = {id: number, messages: IndexedMessage[], peerId: string};
self.addEventListener('message', (event: MessageEvent<Request>) => {
  const req = event.data;
  if(!req || !Number.isSafeInteger(req.id) || typeof req.peerId !== 'string' || !Array.isArray(req.messages)) {
    self.postMessage({id: req?.id ?? null, ok:false, error:'INVALID_REQUEST'});
    return;
  }
  try {
    self.postMessage({id:req.id, ok:true, analysis:analyzeLocal(req.messages, req.peerId, 500)});
  } catch{
    self.postMessage({id:req.id, ok:false, error:'CLASSIFICATION_FAILED'});
  }
});
