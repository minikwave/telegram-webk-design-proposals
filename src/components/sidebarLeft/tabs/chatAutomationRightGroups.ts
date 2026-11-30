import type {BusinessBotRights} from '@layer';
import type {LangPackKey} from '@lib/langPack';

export type RightKey = keyof BusinessBotRights.businessBotRights['pFlags'];

export type RightGroup = {
  id: string,
  title: LangPackKey,
  rights: Array<{key: RightKey, title: LangPackKey}>,
  fixedRights?: LangPackKey[],
  standalone?: boolean,
  warning?: LangPackKey
};

export const RIGHT_GROUPS: RightGroup[] = [{
  id: 'messages',
  title: 'ChatAutomation.ManageMessages',
  fixedRights: ['ChatAutomation.ReadMessages'],
  rights: [
    {key: 'reply', title: 'ChatAutomation.Reply'},
    {key: 'read_messages', title: 'ChatAutomation.MarkRead'},
    {key: 'delete_sent_messages', title: 'ChatAutomation.DeleteSent'},
    {key: 'delete_received_messages', title: 'ChatAutomation.DeleteReceived'}
  ]
}, {
  id: 'profile',
  title: 'ChatAutomation.ManageProfile',
  warning: 'ChatAutomation.UsernameWarning',
  rights: [
    {key: 'edit_name', title: 'ChatAutomation.EditName'},
    {key: 'edit_bio', title: 'ChatAutomation.EditBio'},
    {key: 'edit_profile_photo', title: 'ChatAutomation.EditPhoto'},
    {key: 'edit_username', title: 'ChatAutomation.EditUsername'}
  ]
}, {
  id: 'gifts',
  title: 'ChatAutomation.ManageGifts',
  warning: 'ChatAutomation.GiftsAndStarsWarning',
  rights: [
    {key: 'view_gifts', title: 'ChatAutomation.ViewGifts'},
    {key: 'sell_gifts', title: 'ChatAutomation.SellGifts'},
    {key: 'change_gift_settings', title: 'ChatAutomation.ChangeGiftSettings'},
    {key: 'transfer_and_upgrade_gifts', title: 'ChatAutomation.TransferGifts'},
    {key: 'transfer_stars', title: 'ChatAutomation.TransferStars'}
  ]
}, {
  id: 'stories',
  title: 'ChatAutomation.ManageStories',
  standalone: true,
  rights: [
    {key: 'manage_stories', title: 'ChatAutomation.ManageStories'}
  ]
}];
