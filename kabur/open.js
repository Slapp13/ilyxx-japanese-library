(() => {
  const link = document.querySelector('#play-kabur');
  if (!link) return;
  let frame, old;
  function close() {
    if (!frame) return;
    frame.remove();
    frame = null;
    document.documentElement.style.overflow = old;
    try {
      screen.orientation.unlock();
    } catch {}
    link.focus({ preventScroll: true });
  }
  addEventListener('popstate', close);
  addEventListener('message', (e) => {
    if (
      frame &&
      e.origin === location.origin &&
      e.source === frame.contentWindow &&
      e.data === 'ilyxx:kabur:exit'
    ) {
      close();
      history.back();
    }
  });
  link.addEventListener('click', async (e) => {
    if (
      frame ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      (!/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && !matchMedia('(pointer:coarse)').matches) ||
      location.protocol === 'file:'
    )
      return;
    e.preventDefault();
    frame = document.createElement('iframe');
    frame.title = 'Kabur dari Dosen';
    frame.allow = 'fullscreen; autoplay; clipboard-write';
    frame.style.cssText =
      'position:fixed;inset:0;border:0;width:100%;height:100%;z-index:2147483647;background:#10283a';
    old = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    history.pushState({ kabur: true }, '', '#kabur');
    frame.src = link.href;
    document.body.append(frame);
    frame.focus();
    try {
      await frame.requestFullscreen?.({ navigationUI: 'hide' });
    } catch {}
    if (frame)
      try {
        await screen.orientation.lock('landscape');
      } catch {}
  });
})();
