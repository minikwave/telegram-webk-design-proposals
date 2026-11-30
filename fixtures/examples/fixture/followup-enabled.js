export function wireFollowUpList(button) {
  button.onclick=async()=>{const {openFollowUpList}=await import('@components/chat/sourcebound/FollowUpUI');openFollowUpList();};
}
