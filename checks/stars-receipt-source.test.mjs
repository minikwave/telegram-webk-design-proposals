import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// Run against a Web K checkout with WebK-Stars-Receipt-Source.patch applied.
const root=process.env.TWEB_ROOT;
if (!root) throw Error('Set TWEB_ROOT to the patched Web K checkout.');
const {getReceiptSourceMid}=await import(pathToFileURL(resolve(root,'src/components/popups/receiptSource.ts')));
const message={mid:17,peerId:51,media:{_:'messageMediaInvoice',currency:'XTR',receipt_msg_id:88}};
test('opens the original invoice using its local chat message id',()=>{
  assert.equal(getReceiptSourceMid(message,51,'XTR'),17);
});
for(const [name,changed,seller,currency] of [
  ['missing invoice',undefined,51,'XTR'],
  ['forwarded copy',{...message,fwd_from:{}},51,'XTR'],
  ['other merchant',message,52,'XTR'],
  ['other receipt currency',message,51,'USD'],
  ['other invoice currency',{...message,media:{...message.media,currency:'USD'}},51,'XTR'],
  ['unpaid invoice',{...message,media:{...message.media,receipt_msg_id:undefined}},51,'XTR'],
  ['different media',{...message,media:{...message.media,_:'messageMediaPhoto'}},51,'XTR'],
  ['unusable anchor',{...message,mid:0},51,'XTR']
]) {
  test(name,()=>assert.equal(getReceiptSourceMid(changed,seller,currency),undefined));
}
