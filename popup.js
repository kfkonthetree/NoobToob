document.addEventListener('DOMContentLoaded', function() {
  const exportBtn = document.getElementById('exportBtn');
  const status = document.getElementById('status');

  exportBtn.addEventListener('click', async function() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab.url.includes('notebooklm.google.com')) {
        status.textContent = '请在 NotebookLM 页面使用';
        status.style.color = '#ea4335';
        return;
      }

      exportBtn.disabled = true;
      status.textContent = '正在导出...';
      status.style.color = '#5f6368';

      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });

      status.textContent = '导出成功!';
      status.style.color = '#34a853';
      
      setTimeout(() => {
        window.close();
      }, 1500);
    } catch (error) {
      console.error('Export error:', error);
      status.textContent = '导出失败，请重试';
      status.style.color = '#ea4335';
      exportBtn.disabled = false;
    }
  });
});
