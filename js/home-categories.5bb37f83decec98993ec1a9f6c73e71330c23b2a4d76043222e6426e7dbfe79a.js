(() => {
  const sidebar = document.querySelector('.home-sidebar');
  const slot = document.querySelector('.home-sidebar-slot');
  const main = document.querySelector('.home-main');
  const firstPost = main?.querySelector('.summary');

  if (!sidebar || !slot || !main || !firstPost) return;

  const desktop = window.matchMedia('(min-width: 1001px)');
  let frame = 0;

  const resetInlineLayout = () => {
    sidebar.style.removeProperty('height');
    slot.style.removeProperty('padding-top');
  };

  const syncLayout = () => {
    frame = 0;

    if (!desktop.matches) {
      resetInlineLayout();
      return;
    }

    resetInlineLayout();

    const mainTop = main.getBoundingClientRect().top;
    const firstPostBox = firstPost.getBoundingClientRect();
    const topOffset = Math.max(0, firstPostBox.top - mainTop);

    slot.style.paddingTop = `${topOffset}px`;
    sidebar.style.height = `${firstPostBox.height}px`;
  };

  const scheduleSync = () => {
    if (!frame) frame = window.requestAnimationFrame(syncLayout);
  };

  const observer = new ResizeObserver(scheduleSync);
  observer.observe(firstPost);

  const profile = main.querySelector('.home-profile');
  if (profile) observer.observe(profile);

  if (desktop.addEventListener) {
    desktop.addEventListener('change', scheduleSync);
  } else {
    desktop.addListener(scheduleSync);
  }

  window.addEventListener('resize', scheduleSync, { passive: true });
  window.addEventListener('load', scheduleSync, { once: true });
  document.fonts?.ready.then(scheduleSync);
  scheduleSync();
})();
