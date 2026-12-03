// Each button uses a time inside a verified cue in the corresponding chapter film.
for (const panel of document.querySelectorAll('[data-scene-review]')) {
  const video = panel.closest('section').querySelector('video');
  const buttons = [...panel.querySelectorAll('button[data-seconds]')];
  const status = panel.querySelector('[role=status]');
  const ko = document.documentElement.lang === 'ko';
  let selected;

  function clearSelection() {
    for (const button of buttons) button.setAttribute('aria-pressed', 'false');
    selected = undefined;
    status.textContent = '';
  }
  function showScene() {
    if (!selected || video.readyState < HTMLMediaElement.HAVE_METADATA) return;
    video.pause();
    video.currentTime = Math.min(Number(selected.dataset.seconds), video.duration);
  }
  function reportPosition() {
    if (!selected) return;
    if (Math.abs(video.currentTime - Number(selected.dataset.seconds)) > 0.15) {
      clearSelection();
      return;
    }
    status.textContent = (ko ? '선택한 장면 · ' : 'Selected scene · ') + selected.textContent.trim();
  }
  function reportError() {
    clearSelection();
    status.textContent = ko ? '영상을 열 수 없습니다. 직접 체험에서 같은 기능을 확인하세요.' :
      'The film could not open. Use the interactive demo to try the feature.';
  }
  video.addEventListener('loadedmetadata', showScene);
  video.addEventListener('seeked', reportPosition);
  video.addEventListener('play', clearSelection);
  video.addEventListener('error', reportError);
  for (const button of buttons) {
    button.addEventListener('click', () => {
      clearSelection();
      selected = button;
      selected.setAttribute('aria-pressed', 'true');
      if (video.error) { reportError(); return; }
      if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
        status.textContent = ko ? '영상을 여는 중…' : 'Opening the film…';
        if (video.networkState === HTMLMediaElement.NETWORK_EMPTY) video.load();
      } else {
        showScene();
        if (!video.seeking) reportPosition();
      }
    });
  }
  panel.hidden = false;
}
