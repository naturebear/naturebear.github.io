/* 阅读进度条：仅文章页生效，挂在固定定位的页头下沿。 */
(() => {
  const start = () => {
    const content = document.querySelector('.single #content');
    if (!content) return;

    const headers = [
      document.getElementById('header-desktop'),
      document.getElementById('header-mobile')
    ].filter(Boolean);
    if (!headers.length) return;

    const bars = headers.map((header) => {
      const bar = document.createElement('div');
      bar.className = 'reading-progress';
      bar.setAttribute('aria-hidden', 'true');
      header.appendChild(bar);
      return bar;
    });

    let frame = 0;

    const update = () => {
      frame = 0;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const startTop = content.getBoundingClientRect().top + scrollTop;
      const distance = content.offsetHeight - window.innerHeight;

      let progress = 0;
      if (distance > 0) {
        progress = (scrollTop - startTop) / distance;
      } else if (scrollTop > startTop) {
        progress = 1;
      }

      const value = Math.min(1, Math.max(0, progress)).toFixed(4);
      bars.forEach((bar) => {
        bar.style.transform = `scaleX(${value})`;
      });
    };

    const request = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request, { passive: true });
    update();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
