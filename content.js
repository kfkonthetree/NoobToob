(function() {
  'use strict';

  function htmlToMarkdown(element) {
    let markdown = '';
    const children = element.childNodes;

    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      
      if (child.nodeType === Node.TEXT_NODE) {
        markdown += child.textContent;
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = child.tagName.toLowerCase();
        const className = child.className || '';
        
        if (className.includes('keep') || className.includes('copy_all') || 
            className.includes('thumb_up') || className.includes('thumb_down') ||
            tag === 'button' || tag === 'mat-icon' || tag === 'icon') {
          continue;
        }
        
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
      .replace(/^\s+|\s+$/g, '')
      .replace(/keep\s*Save to note.*?thumb_down/gs, '')
      .replace(/keep_pin\s*Save to note.*?thumb_down/gs, '')
      .replace(/Search results.*?Loading/gs, '')
      .replace(/NotebookLM can be inaccurate;.*/g, '')
      .replace(/Chat history is now saved across sessions.*/g, '')
      .replace(/Generate an AI.*?based on your sources/g, '')
      .replace(/Click to open citation details.*?Bad response/g, '')
      .replace(/add Create notebook.*?Add sources/g, '')
      .replace(/Fast Research.*?Select all sources/g, '')
      .replace(/\d+ sources·.*?(?=\n|$)/g, '')
      .replace(/Today •.*?(?=\n|$)/g, '')
      .replace(/Tuesday, April.*?(?=\n|$)/g, '')
      .replace(/dock_to_right|dock_to_left|share|settings|more_vert/g, '')
      .trim();
  }

  function findMessageBlocks() {
    const messagePairs = document.querySelectorAll('.chat-message-pair');
    const messages = [];

    for (let pair of messagePairs) {
      const userMessages = pair.querySelectorAll('.from-user-container .message-text-content');
      const aiMessages = pair.querySelectorAll('.to-user-container .message-text-content');
      
      for (let msg of userMessages) {
        messages.push({ element: msg, role: 'User' });
      }
      
      for (let msg of aiMessages) {
        messages.push({ element: msg, role: 'NotebookLM' });
      }
    }

    if (messages.length === 0) {
      const userMessages = document.querySelectorAll('.from-user-message-inner-content .message-text-content');
      const aiMessages = document.querySelectorAll('.to-user-message-inner-content .message-text-content');
      
      for (let msg of userMessages) {
        messages.push({ element: msg, role: 'User' });
      }
      
      for (let msg of aiMessages) {
        messages.push({ element: msg, role: 'NotebookLM' });
      }
    }

    return messages;
  }

  function extractMessages() {
    const blocks = findMessageBlocks();
    const messages = [];
    
    for (let block of blocks) {
      const text = htmlToMarkdown(block.element);
      const cleanedText = cleanText(text);
      
      if (cleanedText.length < 10) continue;
      
      if (messages.length > 0 && messages[messages.length - 1].role === block.role) {
        messages[messages.length - 1].content += '\n\n' + cleanedText;
      } else {
        messages.push({
          role: block.role,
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
    console.log('Starting NotebookLM export...');
    const messages = extractMessages();
    
    if (messages.length === 0) {
      alert('未找到聊天记录，请确保页面已加载完整。');
      return;
    }
    
    console.log(`Extracted ${messages.length} messages`);
    const markdown = generateMarkdown(messages);
    downloadMarkdown(markdown);
    console.log('Export completed successfully');
  } catch (error) {
    console.error('Export error:', error);
    alert('导出失败: ' + error.message);
  }
})();
