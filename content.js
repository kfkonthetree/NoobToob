(function() {
  'use strict';

  function log(message, data) {
    console.log('[NotebookLM Exporter]', message, data || '');
  }

  function htmlToMarkdown(element) {
    let markdown = '';
    const children = element.childNodes;

    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      
      if (child.nodeType === Node.TEXT_NODE) {
        markdown += child.textContent;
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = child.tagName.toLowerCase();
        
        switch (tag) {
          case 'strong':
          case 'b':
            markdown += '**' + htmlToMarkdown(child) + '**';
            break;
          case 'em':
          case 'i':
            markdown += '*' + htmlToMarkdown(child) + '*';
            break;
          case 'br':
            markdown += '\n';
            break;
          case 'p':
            markdown += '\n\n' + htmlToMarkdown(child) + '\n\n';
            break;
          case 'ul':
            let ulContent = '';
            for (let li of child.children) {
              if (li.tagName.toLowerCase() === 'li') {
                ulContent += '- ' + htmlToMarkdown(li) + '\n';
              }
            }
            markdown += '\n' + ulContent + '\n';
            break;
          case 'ol':
            let olContent = '';
            let index = 1;
            for (let li of child.children) {
              if (li.tagName.toLowerCase() === 'li') {
                olContent += index + '. ' + htmlToMarkdown(li) + '\n';
                index++;
              }
            }
            markdown += '\n' + olContent + '\n';
            break;
          case 'code':
            markdown += '`' + htmlToMarkdown(child) + '`';
            break;
          case 'pre':
            markdown += '\n```\n' + htmlToMarkdown(child) + '\n```\n';
            break;
          default:
            markdown += htmlToMarkdown(child);
        }
      }
    }

    return markdown;
  }

  function cleanText(text) {
    return text
      .replace(/\n\s*\n\s*\n/g, '\n\n')
      .replace(/^\s+|\s+$/g, '');
  }

  function findMessageBlocks() {
    const candidates = [];
    
    log('Starting to find message blocks...');

    const chatPanel = document.querySelector('chat-panel');
    if (chatPanel) {
      log('Found chat-panel element', chatPanel);
      const allChildren = chatPanel.querySelectorAll('*');
      log('Total elements in chat-panel:', allChildren.length);
    }

    const roleLog = document.querySelector('[role="log"]');
    if (roleLog) {
      log('Found [role="log"] element', roleLog);
      const children = roleLog.querySelectorAll(':scope > *');
      for (let child of children) {
        const text = child.textContent.trim();
        if (text.length > 0) {
          candidates.push(child);
        }
      }
    }

    if (candidates.length === 0) {
      const regions = document.querySelectorAll('[role="region"]');
      log('Found [role="region"] elements:', regions.length);
      for (let region of regions) {
        const text = region.textContent.trim();
        if (text.length > 50) {
          candidates.push(region);
        }
      }
    }

    if (candidates.length === 0) {
      const ngElements = document.querySelectorAll('[_nghost-ng-c]');
      log('Found Angular host elements:', ngElements.length);
      for (let el of ngElements) {
        const text = el.textContent.trim();
        if (text.length > 100) {
          const isChildOfCandidate = candidates.some(c => c.contains(el));
          if (!isChildOfCandidate) {
            candidates.push(el);
          }
        }
      }
    }

    if (candidates.length === 0) {
      const allDivs = document.querySelectorAll('div');
      log('Searching all divs, total:', allDivs.length);
      for (let div of allDivs) {
        const text = div.textContent.trim();
        if (text.length > 100) {
          const isChildOfCandidate = candidates.some(c => c.contains(div));
          if (!isChildOfCandidate) {
            candidates.push(div);
          }
        }
      }
    }

    log('Found candidate blocks:', candidates.length);
    return candidates;
  }

  function detectRole(element) {
    const html = element.innerHTML.toLowerCase();
    
    if (html.includes('user') || html.includes('profile') || html.includes('avatar')) {
      return 'User';
    }
    
    const svgPaths = element.querySelectorAll('svg path');
    for (let path of svgPaths) {
      const d = path.getAttribute('d') || '';
      if (d.includes('M12') && d.includes('C')) {
        return 'User';
      }
    }
    
    return null;
  }

  function extractMessages() {
    const blocks = findMessageBlocks();
    const messages = [];
    
    let lastRole = 'NotebookLM';
    
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      const text = htmlToMarkdown(block);
      const cleanedText = cleanText(text);
      
      if (cleanedText.length < 10) continue;
      
      let role = detectRole(block);
      
      if (!role) {
        role = lastRole === 'User' ? 'NotebookLM' : 'User';
      }
      
      log(`Block ${i}`, { role: role, preview: cleanedText.substring(0, 100) });
      
      lastRole = role;
      
      if (messages.length > 0 && messages[messages.length - 1].role === role) {
        messages[messages.length - 1].content += '\n\n' + cleanedText;
      } else {
        messages.push({
          role: role,
          content: cleanedText
        });
      }
    }
    
    return messages;
  }

  function generateMarkdown(messages) {
    let markdown = '# NotebookLM Conversation\n\n';
    markdown += `Exported: ${new Date().toLocaleString()}\n\n`;
    markdown += '---\n\n';
    
    for (let msg of messages) {
      markdown += `## ${msg.role}\n\n`;
      markdown += msg.content + '\n\n';
    }
    
    return markdown;
  }

  function downloadMarkdown(content) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `NotebookLM_Export_${timestamp}.md`;
    
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    URL.revokeObjectURL(url);
  }

  try {
    log('Starting NotebookLM export...');
    const messages = extractMessages();
    
    if (messages.length === 0) {
      log('No messages found');
      alert('未找到聊天记录，请确保页面已加载完整。请查看浏览器控制台的调试信息。');
      return;
    }
    
    log(`Extracted ${messages.length} messages`, messages);
    const markdown = generateMarkdown(messages);
    log('Generated markdown preview:', markdown.substring(0, 500));
    downloadMarkdown(markdown);
    log('Export completed successfully');
  } catch (error) {
    console.error('[NotebookLM Exporter] Error:', error);
    alert('导出失败: ' + error.message + '\n请查看浏览器控制台获取更多信息。');
  }
})();
