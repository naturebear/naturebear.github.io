(() => {
  const containers = document.querySelectorAll('[data-tag-bubbles]');
  if (!containers.length || !window.d3?.hierarchy || !window.d3?.pack) return;

  const svgNamespace = 'http://www.w3.org/2000/svg';

  const svgElement = (name, attributes = {}) => {
    const element = document.createElementNS(svgNamespace, name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    return element;
  };

  const weightedLength = (value) => Array.from(value).reduce(
    (length, character) => length + (character.codePointAt(0) > 255 ? 1 : 0.52),
    0
  );

  // 超出可用宽度时截断并加省略号（按中英文不同字宽计算）
  const fitText = (value, maxUnits) => {
    if (weightedLength(value) <= maxUnits) return value;
    let units = 0;
    let result = '';
    for (const character of Array.from(value)) {
      const width = character.codePointAt(0) > 255 ? 1 : 0.52;
      if (units + width > maxUnits - 0.52) break;
      units += width;
      result += character;
    }
    return `${result}…`;
  };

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

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const precisePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    let entrancePlayed = reduceMotion.matches;
    let lastWidth = 0;
    let lastHeight = 0;
    let bubbles = [];
    let dynamicsFrame = 0;
    let dynamicsReadyAt = 0;
    let lastFrameAt = 0;
    let hoveredBubble = null;
    let focusedBubble = null;
    const pointer = { active: false, x: 0, y: 0 };

    const render = (force = false) => {
      const width = Math.max(260, Math.round(chart.clientWidth));
      const height = Math.max(360, Math.round(chart.clientHeight));
      if (!force && Math.abs(width - lastWidth) < 2 && Math.abs(height - lastHeight) < 2 && svg.childElementCount) return;
      stopDynamics();
      bubbles = [];
      hoveredBubble = null;
      focusedBubble = null;
      pointer.active = false;
      lastWidth = width;
      lastHeight = height;
      const animateEntrance = !entrancePlayed && !reduceMotion.matches;
      entrancePlayed = true;
      dynamicsReadyAt = performance.now() + (animateEntrance ? 320 : 0);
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

      // 背景星点：固定伪随机，保证每次渲染位置一致
      const starGroup = svgElement('g', { class: 'tag-bubble-stars', 'aria-hidden': 'true' });
      let seed = 7;
      const random = () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      };
      for (let starIndex = 0; starIndex < 90; starIndex += 1) {
        starGroup.appendChild(svgElement('circle', {
          cx: (random() * width).toFixed(1),
          cy: (random() * height).toFixed(1),
          r: (0.6 + random() * 1.3).toFixed(1),
          opacity: (0.18 + random() * 0.4).toFixed(2)
        }));
      }
      svg.appendChild(starGroup);

      const leaves = root.leaves();

      leaves.forEach((node, index) => {
        const item = node.data;
        const radius = node.r;
        const anchor = svgElement('a', {
          href: item.url,
          class: `tag-bubble-link ${item.count > 1 ? 'tag-bubble-link--big' : 'tag-bubble-link--small'}`,
          transform: `translate(${node.x}, ${node.y})`,
          tabindex: '0',
          'aria-label': `${item.name}，${item.count} 篇文章`
        });

        const bubble = {
          anchor,
          x: node.x,
          y: node.y,
          radius,
          offsetX: 0,
          offsetY: 0,
          phase: index * 0.83 + 0.4
        };
        bubbles.push(bubble);

        const title = svgElement('title');
        title.textContent = `${item.name}：${item.count} 篇文章`;
        anchor.appendChild(title);

        const motion = svgElement('g', { class: 'tag-bubble-motion' });
        if (animateEntrance) {
          motion.classList.add('tag-bubble-motion--enter');
          motion.addEventListener('animationend', () => {
            motion.classList.remove('tag-bubble-motion--enter');
          }, { once: true });
        }
        anchor.appendChild(motion);

        const circle = svgElement('circle', {
          r: radius,
          class: `tag-bubble-circle ${item.count > 1 ? 'tag-bubble-circle--big' : 'tag-bubble-circle--small'}`
        });
        motion.appendChild(circle);

        // 文字：名称 + 篇数整体垂直居中；窄屏时设最小字号并截断，保证可读
        const compact = width < 520;
        const sizeCap = item.count > 1 ? 22 : 15;
        const textWidth = radius * 1.8;
        let labelLines = [item.name];
        let nameSize = Math.min(sizeCap, radius * 0.34, textWidth / weightedLength(item.name));
        const words = item.name.trim().split(/\s+/);
        if (nameSize < 7 && words.length > 1) {
          labelLines = words;
          const longestLine = Math.max(...words.map(weightedLength));
          nameSize = Math.min(sizeCap, radius * 0.34, textWidth / longestLine);
        }
        const minNameSize = compact ? 9 : 8;
        if (nameSize < minNameSize) {
          nameSize = Math.min(minNameSize, radius * 0.4);
          labelLines = labelLines.map((line) => fitText(line, textWidth / nameSize));
        }
        const showName = radius >= 18 && nameSize >= 6.5;
        const countSize = Math.max(9, Math.min(15, radius * 0.28));
        const lines = [];
        if (showName) {
          labelLines.forEach((line) => lines.push({ text: line, size: nameSize, className: 'tag-bubble-name' }));
        }
        if (radius >= 13) {
          lines.push({ text: String(item.count), size: countSize, className: 'tag-bubble-count' });
        }
        const lineHeight = (line) => line.size * 1.15;
        const totalHeight = lines.reduce((sum, line) => sum + lineHeight(line), 0);
        let cursor = -totalHeight / 2;
        lines.forEach((line) => {
          const baseline = cursor + lineHeight(line) * 0.8;
          cursor += lineHeight(line);
          const text = svgElement('text', {
            class: line.className,
            'text-anchor': 'middle',
            y: baseline.toFixed(1),
            'font-size': line.size.toFixed(1)
          });
          text.textContent = line.text;
          motion.appendChild(text);
        });

        const holdWithMouse = (event) => {
          hoveredBubble = bubble;
          anchor.classList.add('is-held');
          showTooltip(event, anchor, item);
        };
        const releaseMouse = () => {
          if (hoveredBubble === bubble) hoveredBubble = null;
          anchor.classList.toggle('is-held', focusedBubble === bubble);
          hideTooltip();
        };
        const holdWithKeyboard = (event) => {
          focusedBubble = bubble;
          anchor.classList.add('is-held');
          showTooltip(event, anchor, item);
        };
        const releaseKeyboard = () => {
          if (focusedBubble === bubble) focusedBubble = null;
          anchor.classList.toggle('is-held', hoveredBubble === bubble);
          hideTooltip();
        };
        anchor.addEventListener('mouseenter', holdWithMouse);
        anchor.addEventListener('mousemove', (event) => showTooltip(event, anchor, item));
        anchor.addEventListener('mouseleave', releaseMouse);
        anchor.addEventListener('focus', holdWithKeyboard);
        anchor.addEventListener('blur', releaseKeyboard);
        svg.appendChild(anchor);
      });
      startDynamics();
    };

    const setBubblePosition = (bubble) => {
      bubble.anchor.setAttribute(
        'transform',
        `translate(${bubble.x + bubble.offsetX}, ${bubble.y + bubble.offsetY})`
      );
    };

    const stopDynamics = () => {
      if (dynamicsFrame) window.cancelAnimationFrame(dynamicsFrame);
      dynamicsFrame = 0;
      lastFrameAt = 0;
    };

    const resetDynamics = () => {
      bubbles.forEach((bubble) => {
        bubble.offsetX = 0;
        bubble.offsetY = 0;
        setBubblePosition(bubble);
      });
    };

    const animateDynamics = (time) => {
      dynamicsFrame = 0;
      if (reduceMotion.matches || !precisePointer.matches || document.hidden || !bubbles.length) {
        lastFrameAt = 0;
        return;
      }

      dynamicsFrame = window.requestAnimationFrame(animateDynamics);
      if (time < dynamicsReadyAt) {
        lastFrameAt = time;
        return;
      }

      const delta = Math.min(40, Math.max(8, time - (lastFrameAt || time - 16.67)));
      const smoothing = 1 - Math.pow(0.86, delta / 16.67);
      const elapsed = time / 1000;
      lastFrameAt = time;

      bubbles.forEach((bubble) => {
        if (bubble === hoveredBubble || bubble === focusedBubble) return;

        const floatRange = Math.min(4.5, Math.max(2, bubble.radius * 0.07));
        let targetX = Math.sin(elapsed * 0.62 + bubble.phase) * floatRange;
        let targetY = Math.cos(elapsed * 0.48 + bubble.phase * 1.31) * floatRange;

        if (pointer.active) {
          const deltaX = pointer.x - (bubble.x + bubble.offsetX);
          const deltaY = pointer.y - (bubble.y + bubble.offsetY);
          const distance = Math.hypot(deltaX, deltaY);
          const influence = Math.min(240, Math.max(150, bubble.radius * 3.2));

          if (distance > 1 && distance < influence) {
            const proximity = Math.pow(1 - distance / influence, 2);
            const pull = Math.min(14, Math.max(7, bubble.radius * 0.22)) * proximity;
            targetX += (deltaX / distance) * pull;
            targetY += (deltaY / distance) * pull;
          }
        }

        bubble.offsetX += (targetX - bubble.offsetX) * smoothing;
        bubble.offsetY += (targetY - bubble.offsetY) * smoothing;
        setBubblePosition(bubble);
      });
    };

    const startDynamics = () => {
      if (dynamicsFrame || reduceMotion.matches || !precisePointer.matches || document.hidden || !bubbles.length) return;
      lastFrameAt = 0;
      dynamicsFrame = window.requestAnimationFrame(animateDynamics);
    };

    const syncDynamics = () => {
      if (reduceMotion.matches || !precisePointer.matches) {
        stopDynamics();
        resetDynamics();
      } else {
        startDynamics();
      }
    };

    chart.addEventListener('pointermove', (event) => {
      if (event.pointerType && event.pointerType !== 'mouse') {
        pointer.active = false;
        return;
      }
      const chartBox = chart.getBoundingClientRect();
      if (!chartBox.width || !chartBox.height) return;
      pointer.x = (event.clientX - chartBox.left) * (lastWidth / chartBox.width);
      pointer.y = (event.clientY - chartBox.top) * (lastHeight / chartBox.height);
      pointer.active = true;
    });
    chart.addEventListener('pointerleave', () => { pointer.active = false; });
    chart.addEventListener('pointercancel', () => { pointer.active = false; });
    reduceMotion.addEventListener('change', syncDynamics);
    precisePointer.addEventListener('change', syncDynamics);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopDynamics();
      else startDynamics();
    });
    window.addEventListener('pagehide', stopDynamics);
    window.addEventListener('pageshow', (event) => {
      if (!event.persisted) return;
      entrancePlayed = reduceMotion.matches;
      render(true);
    });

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
