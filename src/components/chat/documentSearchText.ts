import type {Message} from '@layer';

export function excludesLocalIndex(message: Message.message): boolean {
  if(!message.pFlags || message.pFlags.noforwards || message.ttl_period ||
    message.entities?.some(entity=>entity._==='messageEntitySpoiler')) return true;
  const media=message.media;
  return !!media && (media._==='messageMediaPaidMedia' ||
    ('ttl_seconds' in media && !!media.ttl_seconds) ||
    ('pFlags' in media && !!media.pFlags && 'spoiler' in media.pFlags && !!media.pFlags.spoiler));
}

/** Only a plain attachment's visible filename. Never read the file, preview, file handle, URL or media-specific metadata. */
export function ordinaryDocumentName(message: Message.message): string {
  const media=message.media;
  if(media?._!=='messageMediaDocument' || !media.pFlags || excludesLocalIndex(message) ||
    media.pFlags.video || media.pFlags.round || media.pFlags.voice || media.pFlags.nopremium) return '';
  const doc=media.document;
  if(doc?._!=='document' || !Array.isArray(doc.attributes)) return '';
  if(doc.attributes.some(attr=>attr._==='documentAttributeSticker' || attr._==='documentAttributeAnimated' ||
    attr._==='documentAttributeCustomEmoji' || attr._==='documentAttributeVideo' || attr._==='documentAttributeAudio')) return '';
  const name=doc.attributes.find(attr=>attr._==='documentAttributeFilename')?.file_name;
  if(typeof name!=='string' || name.length>1024) return '';
  // Keep path components and direction-changing controls out of the search excerpt.
  if(name.includes('/') || name.includes('\\')) return '';
  return name.replace(/[\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/gu, ' ').trim().slice(0, 160);
}

export function topicSearchText(message: Message.message): string {
  const caption=typeof message.message==='string' ? message.message : '';
  const name=ordinaryDocumentName(message);
  return name && caption ? name + ' · ' + caption : name || caption;
}
