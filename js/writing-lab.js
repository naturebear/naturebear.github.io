(() => {
  'use strict';
  document.querySelectorAll('.writing-lab').forEach(lab => {
    if (lab.dataset.ready) return;
    lab.dataset.ready = 'true';
    const buttons = [...lab.querySelectorAll('[data-step]')];
    const panels = [...lab.querySelectorAll('[data-step-panel]')];
    const choose = index => {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      panels.forEach((panel, i) => { panel.hidden = i !== index; });
    };
    if (buttons.length) {
      lab.querySelector('[data-step-controls]').hidden = false;
      panels.forEach((panel, i) => { panel.id = `writing-step-${[...document.querySelectorAll('.writing-lab')].indexOf(lab)}-${i}`; buttons[i].setAttribute('aria-controls', panel.id); });
      buttons.forEach((button, i) => button.addEventListener('click', () => choose(i)));
      choose(0);
    }
    const slider = lab.querySelector('input[type="range"]');
    if (slider) {
      lab.querySelector('[data-range-label]').hidden = false;
      const result = lab.querySelector('[data-range-result]');
      result.hidden = false;
      const messages = ['知道建议是什么，还不知道具体怎样做。','知道会前怎样准备，但还没看到会上怎样安排。','已经掌握会前准备和会议安排。','还知道紧急情况的处理边界。','完整读完，知道怎样检查试行是否有用。'];
      const update = () => {
        const n = Number(slider.value);
        lab.querySelector('output').textContent = String(n);
        lab.querySelectorAll('.lab-priority li').forEach((item, i) => { item.classList.toggle('is-read', i < n); item.classList.toggle('is-unread', i >= n); });
        result.textContent = `读到第 ${n} 段：${messages[n - 1]} 标有“未读”的部分还没有读到。`;
      };
      slider.addEventListener('input', update); update();
    }
    const editControls = lab.querySelector('[data-edit-controls]');
    if (editControls) {
      editControls.hidden = false;
      const status = lab.querySelector('[data-edit-status]'); status.hidden = false;
      const report = () => { status.textContent = `已标记 ${lab.querySelectorAll('.is-marked').length} 处表达。标记是检查线索，请结合事实决定是否修改。`; };
      lab.querySelectorAll('[data-mark]').forEach(button => button.addEventListener('click', () => {
        const active = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed', String(active));
        lab.querySelectorAll(`[data-issue="${button.dataset.mark}"]`).forEach(span => span.classList.toggle('is-marked', active)); report();
      }));
      lab.querySelector('[data-reset]').addEventListener('click', () => {
        lab.querySelectorAll('[data-mark]').forEach(button => button.setAttribute('aria-pressed', 'false'));
        lab.querySelectorAll('.is-marked').forEach(span => span.classList.remove('is-marked')); report();
      });
    }
    const copy = lab.querySelector('[data-copy]');
    if (copy) {
      copy.hidden = false;
      copy.addEventListener('click', async () => {
        const status = lab.querySelector('[data-copy-status]');
        try { await navigator.clipboard.writeText(lab.querySelector('[data-copy-text]').textContent.trim()); status.textContent = '已复制，可以粘贴到新对话。'; }
        catch { status.textContent = '浏览器未允许复制，请选中上方文字手动复制。'; }
      });
    }
  });
})();
