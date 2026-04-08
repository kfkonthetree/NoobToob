document.addEventListener('DOMContentLoaded', async function() {
  const exportBtn = document.getElementById('exportBtn');
  const status = document.getElementById('status');
  const filenameInput = document.getElementById('filename');
  const useDefaultCheckbox = document.getElementById('useDefaultName');
  const showSaveDialogCheckbox = document.getElementById('showSaveDialog');
  const savePathInput = document.getElementById('savePath');
  const browseBtn = document.getElementById('browseBtn');

  const settings = await chrome.storage.local.get(['savePath', 'showSaveDialog']);
  if (settings.savePath) {
    savePathInput.value = settings.savePath;
  }
  if (settings.showSaveDialog !== undefined) {
    showSaveDialogCheckbox.checked = settings.showSaveDialog;
  }

  browseBtn.addEventListener('click', async function() {
    try {
      if ('showDirectoryPicker' in window) {
        const dirHandle = await window.showDirectoryPicker({
          mode: 'readwrite'
        });
        
        let path = dirHandle.name;
        
        let currentHandle = dirHandle;
        
        savePathInput.value = path;
        await chrome.storage.local.set({ savePath: path });
        
        status.textContent = '✅ 已选择文件夹: ' + path;
        status.className = 'success';
        setTimeout(() => {
          status.textContent = '';
          status.className = '';
        }, 2000);
      } else {
        status.textContent = '⚠️ 您的浏览器不支持文件夹选择，请手动输入路径';
        status.className = 'error';
        savePathInput.focus();
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Directory picker error:', error);
        status.textContent = '⚠️ 选择文件夹失败，请手动输入路径';
        status.className = 'error';
        savePathInput.focus();
      }
    }
  });

  savePathInput.addEventListener('change', async function() {
    await chrome.storage.local.set({ savePath: this.value });
  });

  showSaveDialogCheckbox.addEventListener('change', async function() {
    await chrome.storage.local.set({ showSaveDialog: this.checked });
  });

  useDefaultCheckbox.addEventListener('change', function() {
    filenameInput.disabled = this.checked;
    if (this.checked) {
      filenameInput.placeholder = '使用 Notebook 名称';
    } else {
      filenameInput.placeholder = '输入自定义文件名';
      filenameInput.focus();
    }
  });

  exportBtn.addEventListener('click', async function() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab.url.includes('notebooklm.google.com')) {
        status.textContent = '❌ 请在 NotebookLM 页面使用此扩展';
        status.className = 'error';
        return;
      }

      exportBtn.disabled = true;
      status.textContent = '⏳ 正在提取聊天记录...';
      status.className = '';

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          if (typeof window.extractAndExportChat === 'function') {
            return window.extractAndExportChat();
          }
          return { success: false, error: '请刷新页面后重试（内容脚本未加载）' };
        }
      });

      const result = results[0].result;

      if (!result || !result.success) {
        const errorMsg = result?.error || '提取聊天记录失败';
        status.textContent = '❌ ' + errorMsg;
        status.className = 'error';
        exportBtn.disabled = false;
        return;
      }

      const markdown = result.markdown;
      const notebookName = result.notebookName || 'NotebookLM';
      
      status.textContent = '📥 正在下载文件...';
      
      let filename;
      if (useDefaultCheckbox.checked) {
        filename = notebookName;
      } else {
        filename = filenameInput.value.trim() || notebookName;
      }
      
      if (!filename.endsWith('.md')) {
        filename += '.md';
      }

      filename = filename.replace(/[<>:"/\\|?*]/g, '_');

      const savePath = savePathInput.value.trim();
      if (savePath) {
        const cleanPath = savePath.replace(/\\/g, '/').replace(/\/$/, '');
        filename = cleanPath + '/' + filename;
      }

      const blob = new Blob([markdown], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);

      const showSaveDialog = showSaveDialogCheckbox.checked;

      chrome.downloads.download({
        url: url,
        filename: filename,
        saveAs: showSaveDialog
      }, (downloadId) => {
        if (chrome.runtime.lastError) {
          status.textContent = '❌ 下载失败: ' + chrome.runtime.lastError.message;
          status.className = 'error';
          exportBtn.disabled = false;
          URL.revokeObjectURL(url);
        } else {
          status.textContent = '✅ 导出成功！';
          status.className = 'success';
          setTimeout(() => {
            URL.revokeObjectURL(url);
            window.close();
          }, 1500);
        }
      });

    } catch (error) {
      console.error('Export error:', error);
      status.textContent = '❌ 导出失败: ' + error.message;
      status.className = 'error';
      exportBtn.disabled = false;
    }
  });
});
