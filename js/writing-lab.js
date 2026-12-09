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
      const messages = ['知道谁在什么时候试用，但还不知道入口。','知道入口和行动，但还没读到试行范围与期限。','已经掌握行动、期限和适用范围。','还知道出错时去哪里寻求帮助。','完整读完，知道后续如何决定推广范围。'];
      const update = () => {
        const n = Number(slider.value);
        lab.querySelector('output').textContent = String(n);
        lab.querySelectorAll('.lab-priority li').forEach((item, i) => { item.classList.toggle('is-read', i < n); item.classList.toggle('is-unread', i >= n); });
        result.textContent = `读到第 ${n} 段：${messages[n - 1]} 划线部分表示尚未阅读。`;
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
