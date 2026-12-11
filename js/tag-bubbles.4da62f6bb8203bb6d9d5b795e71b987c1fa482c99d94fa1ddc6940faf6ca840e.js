(() => {
  const containers = document.querySelectorAll('[data-tag-bubbles]');
  if (!containers.length || !window.d3?.hierarchy || !window.d3?.pack) return;

  const svgNamespace = 'http://www.w3.org/2000/svg';
  const palette = [
    '#3867d6', '#20a58a', '#d98516', '#b456c8',
    '#2988c8', '#d85668', '#6676c9', '#59923c',
    '#b76533', '#8a62b8', '#168f9d', '#c04f87',
    '#7162a8', '#a37916', '#3979a8', '#a64f42'
  ];

  const svgElement = (name, attributes = {}) => {
    const element = document.createElementNS(svgNamespace, name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    return element;
  };

  const weightedLength = (value) => Array.from(value).reduce(
    (length, character) => length + (character.codePointAt(0) > 255 ? 1 : 0.62),
    0
  );

  containers.forEach((container) => {
    const chart = container.querySelector('.tag-bubble-chart');
    const fallback = container.querySelector('.tag-bubble-fallback');
    const links = Array.from(fallback?.querySelectorAll('a[data-tag-name]') || []);
    if (!chart || !fallback || !links.length) return;

    const data = links.map((link) => ({
      name: link.dataset.tagName,
      count: Number(link.dataset.tagCount),
      url: link.href
    })).filter((item) => item.name && item.count > 0);

    if (!data.length) return;

    const svg = svgElement('svg', {
      class: 'tag-bubble-svg',
      role: 'group',
      'aria-label': `共 ${data.length} 个标签，气泡面积按文章数量映射`
    });
    const tooltip = document.createElement('div');
    tooltip.className = 'tag-bubble-tooltip';
    tooltip.hidden = true;
    tooltip.setAttribute('role', 'status');
    chart.replaceChildren(svg, tooltip);

    const hideTooltip = () => {
      tooltip.classList.remove('is-visible');
      tooltip.hidden = true;
    };

    const showTooltip = (event, anchor, item) => {
      tooltip.classList.remove('is-visible');
      tooltip.textContent = `${item.name} · ${item.count} 篇文章`;
      tooltip.hidden = false;

      const chartBox = chart.getBoundingClientRect();
      let left;
      let top;

      if (event.type === 'focus') {
        const anchorBox = anchor.getBoundingClientRect();
        left = anchorBox.left - chartBox.left + anchorBox.width / 2 - tooltip.offsetWidth / 2;
        top = anchorBox.top - chartBox.top - tooltip.offsetHeight - 8;
      } else {
        left = event.clientX - chartBox.left + 12;
        top = event.clientY - chartBox.top + 12;
      }

      left = Math.max(8, Math.min(left, chart.clientWidth - tooltip.offsetWidth - 8));
      top = Math.max(8, Math.min(top, chart.clientHeight - tooltip.offsetHeight - 8));
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
      tooltip.classList.add('is-visible');
    };

    let entrancePlayed = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastWidth = 0;
    let lastHeight = 0;

    const render = () => {
      const width = Math.max(260, Math.round(chart.clientWidth));
      const height = Math.max(360, Math.round(chart.clientHeight));
      if (Math.abs(width - lastWidth) < 2 && Math.abs(height - lastHeight) < 2 && svg.childElementCount) return;
      lastWidth = width;
      lastHeight = height;
      const animateEntrance = !entrancePlayed;
      entrancePlayed = true;
      const root = window.d3.hierarchy({ children: data })
        .sum((item) => item.count)
        .sort((a, b) => b.value - a.value || a.data.name.localeCompare(b.data.name));

      window.d3.pack()
        .size([width, height])
        .padding(Math.max(5, Math.min(10, width * 0.009)))(root);

      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      svg.setAttribute('width', width);
      svg.setAttribute('height', height);
      svg.replaceChildren();
      hideTooltip();

      const leaves = root.leaves();
      const entranceOrder = new Map(
        leaves.slice()
          .sort((a, b) => b.r - a.r)
          .map((node, order) => [node, order])
      );

      leaves.forEach((node, index) => {
        const item = node.data;
        const radius = node.r;
        const anchor = svgElement('a', {
          href: item.url,
          class: 'tag-bubble-link',
          transform: `translate(${node.x}, ${node.y})`,
          tabindex: '0',
          'aria-label': `${item.name}，${item.count} 篇文章`
        });

        const title = svgElement('title');
        title.textContent = `${item.name}：${item.count} 篇文章`;
        anchor.appendChild(title);

        const motion = svgElement('g', { class: 'tag-bubble-motion' });
        if (animateEntrance) {
          motion.classList.add('tag-bubble-motion--enter');
          motion.style.setProperty('--enter-delay', `${entranceOrder.get(node) * 30}ms`);
          motion.addEventListener('animationend', () => {
            motion.classList.remove('tag-bubble-motion--enter');
          }, { once: true });
        }
        anchor.appendChild(motion);

        const circle = svgElement('circle', {
          r: radius,
          class: 'tag-bubble-circle',
          fill: palette[index % palette.length]
        });
        motion.appendChild(circle);

        let labelLines = [item.name];
        let nameSize = Math.min(17, radius * 0.32, (radius * 1.6) / weightedLength(item.name));
        const words = item.name.trim().split(/\s+/);
        if (nameSize < 7 && words.length > 1) {
          labelLines = words;
          const longestLine = Math.max(...words.map(weightedLength));
          nameSize = Math.min(17, radius * 0.32, (radius * 1.6) / longestLine);
        }
        const showName = radius >= 18 && nameSize >= 6.5;
        const countSize = Math.max(9, Math.min(15, radius * 0.28));

        if (showName) {
          labelLines.forEach((line, lineIndex) => {
            const baseline = labelLines.length === 1
              ? (radius >= 25 ? -2 : 3)
              : (lineIndex * 1.1 - 0.55) * nameSize;
            const nameText = svgElement('text', {
              class: 'tag-bubble-name',
              'text-anchor': 'middle',
              y: baseline,
              'font-size': nameSize
            });
            nameText.textContent = line;
            motion.appendChild(nameText);
          });
        }

        if (radius >= 13) {
          const lastNameBaseline = labelLines.length === 1 ? -2 : 0.55 * nameSize;
          const countText = svgElement('text', {
            class: 'tag-bubble-count',
            'text-anchor': 'middle',
            y: showName && radius >= 25 ? lastNameBaseline + countSize + 3 : 4,
            'font-size': countSize
          });
          countText.textContent = item.count;
          motion.appendChild(countText);
        }

        const show = (event) => showTooltip(event, anchor, item);
        anchor.addEventListener('mouseenter', show);
        anchor.addEventListener('mousemove', show);
        anchor.addEventListener('mouseleave', hideTooltip);
        anchor.addEventListener('focus', show);
        anchor.addEventListener('blur', hideTooltip);
        svg.appendChild(anchor);
      });
    };

    render();
    fallback.hidden = true;
    fallback.setAttribute('aria-hidden', 'true');

    let resizeTimer = 0;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(render, 100);
    });
    observer.observe(chart);
  });
})();
