// In-memory comparison of the authorization fields reviewed by the account owner.
type AccessFields = {pFlags?: Record<string, boolean | undefined>};
export type InspectableBot = {
  rights?: AccessFields,
  recipients?: AccessFields & {users?: (number | string)[], exclude_users?: (number | string)[]}
};

function enabled(flags?: AccessFields['pFlags']): string[] | undefined {
  if(!flags || typeof flags !== 'object' || Array.isArray(flags)) return;
  if(Object.values(flags).some(value => value !== undefined && typeof value !== 'boolean')) return;
  return Object.keys(flags).filter(key => flags[key]).sort();
}

function members(ids: (number | string)[] | undefined): string[] | undefined {
  if(ids === undefined) return [];
  if(!Array.isArray(ids) || ids.some(id => !(
    (typeof id === 'string' && /^[1-9]\d*$/.test(id)) ||
    (typeof id === 'number' && Number.isSafeInteger(id) && id > 0)
  ))) return;
  return [...new Set(ids.map(String))].sort();
}

function recipientFields(bot?: InspectableBot) {
  const selectors = enabled(bot?.recipients?.pFlags);
  const included = members(bot?.recipients?.users);
  const excluded = members(bot?.recipients?.exclude_users);
  if(selectors && included && excluded) return [selectors, included, excluded];
}

export function connectedBotRecipients(bot?: InspectableBot): string | undefined {
  const recipients = recipientFields(bot);
  if(recipients) return JSON.stringify(recipients);
}

export function connectedBotAccess(bot?: InspectableBot): string | undefined {
  const rights = enabled(bot?.rights?.pFlags);
  const recipients = recipientFields(bot);
  if(rights && recipients) return JSON.stringify([rights, ...recipients]);
}
