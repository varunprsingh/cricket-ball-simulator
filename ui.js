/* Common, user-triggered share behaviour. No external services or tracking. */
window.CherryUI = Object.freeze({
  async share(button, params, path = location.pathname) {
    const url = new URL(path, location.href);
    url.search = new URLSearchParams(params).toString();
    try {
      await navigator.clipboard.writeText(url.href);
      const label = button.textContent;
      button.textContent = 'Copied ✓';
      button.disabled = true;
      setTimeout(() => { button.textContent = label; button.disabled = false; }, 1400);
    } catch {
      window.prompt('Copy this experiment link:', url.href);
    }
  }
});

document.body.dataset.pane = 'view';
for(const button of document.querySelectorAll('.mobile-switch button')) {
  button.addEventListener('click', () => {
    document.body.dataset.pane = button.dataset.pane;
    for(const other of document.querySelectorAll('.mobile-switch button'))other.setAttribute('aria-pressed',String(other===button));
  });
}
