(function() {
  'use strict';

  function getNotebookName() {
    const coverTitle = document.querySelector('.cover-title');
    if (coverTitle && coverTitle.textContent.trim()) {
      return coverTitle.textContent.trim();
    }
    
    const selectors = [
      '.cover-title',
      'h1.notebook-title',
      '.notebook-name',
      '[data-notebook-name]',
      'h1[class*="notebook"]',
      'div[class*="notebook-title"]',
      'span[class*="notebook-name"]'
    ];
    
    for (let selector of selectors) {
      const element = document.querySelector(selector);
      if (element && element.textContent.trim()) {
        return element.textContent.trim();
      }
    }
    
    const titleElement = document.querySelector('title');
    if (titleElement) {
      const title = titleElement.textContent;
      if (title && !title.includes('NotebookLM')) {
        return title.split(' - ')[0].trim();
      }
    }
    
    return 'NotebookLM';
  }

  function cleanText(text) {
    return text
      .replace(/\d+\s*more_horiz/g, '')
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
      .replace(/dock_to_right|dock_to_left|share|settings|more_vert|more_horiz/g, '')
      .replace(/landscape_2|photo_spark|play_arrow|tune|audio_magic_eraser|tablet|subscriptions|flowchart|auto_tab_group|cards_star|quiz|stacked_bar_chart|table_view/gs, '')
      .replace(/保存到笔记/g, '')
      .replace(/copy_all/g, '')
      .replace(/thumb_up/g, '')
      .replace(/thumb_down/g, '')
      .replace(/(\d+)\.\s*([^*]+?)\s*\*\*\1\.\s*\2\*\*/g, '**$1. $2**')
      .replace(/\n\s*\n\s*\n\s*\n/g, '\n\n')
      .replace(/\n\s*\n\s*\n/g, '\n\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/^\s+|\s+$/g, '')
      .trim();
  }

  function extractParagraphs(element, paragraphs) {
    const children = element.childNodes;
    
    for (let child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const className = child.className || '';
        
        if (className.includes('paragraph') && !className.includes('list-item')) {
          const innerText = extractTextContent(child);
          if (innerText.trim().length > 0) {
            paragraphs.push(innerText.trim());
          }
        } else if (child.className && child.className.includes && child.className.includes('list-item')) {
          const innerText = extractTextContent(child);
          if (innerText.trim().length > 0) {
            paragraphs.push(innerText.trim());
          }
        } else {
          extractParagraphs(child, paragraphs);
        }
      }
    }
  }

  function extractTextContent(element) {
    let text = '';
    const children = element.childNodes;
    
    for (let child of children) {
      if (child.nodeType === Node.TEXT_NODE) {
        text += child.textContent;
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = child.tagName.toLowerCase();
        const className = child.className || '';
        
        if (tag === 'button' || className.includes('citation-marker')) {
          continue;
        }
        
        if (tag === 'strong' || tag === 'b') {
          text += '**' + extractTextContent(child) + '**';
        } else if (tag === 'em' || tag === 'i') {
          text += '*' + extractTextContent(child) + '*';
        } else {
          text += extractTextContent(child);
        }
      }
    }
    
    return text;
  }

  function findAllChatMessages() {
    const messages = [];
    const chatPairs = document.querySelectorAll('.chat-message-pair');
    
    for (let pair of chatPairs) {
      const userContainer = pair.querySelector('.from-user-container');
      const aiContainer = pair.querySelector('.to-user-container');
      
      if (userContainer) {
        const text = userContainer.textContent;
        const cleaned = cleanText(text);
        if (cleaned.length > 5) {
          if (messages.length > 0 && messages[messages.length - 1].role === 'User') {
            messages[messages.length - 1].content += '\n\n' + cleaned;
          } else {
            messages.push({ role: 'User', content: cleaned });
          }
        }
      }
      
      if (aiContainer) {
        const paragraphs = [];
        extractParagraphs(aiContainer, paragraphs);
        
        let content = '';
        if (paragraphs.length > 0) {
          content = paragraphs.join('\n\n');
        } else {
          content = cleanText(aiContainer.textContent);
        }
        
        if (content.length > 5) {
          if (messages.length > 0 && messages[messages.length - 1].role === 'NotebookLM') {
            messages[messages.length - 1].content += '\n\n' + content;
          } else {
            messages.push({ role: 'NotebookLM', content: content });
          }
        }
      }
    }
    
    if (messages.length === 0) {
      const userMsgs = document.querySelectorAll('.from-user-container, .from-user-message-inner-content');
      const aiMsgs = document.querySelectorAll('.to-user-container, .to-user-message-inner-content');
      
      for (let el of userMsgs) {
        const text = el.textContent;
        const cleaned = cleanText(text);
        if (cleaned.length > 5) {
          messages.push({ role: 'User', content: cleaned });
        }
      }
      
      for (let el of aiMsgs) {
        const paragraphs = [];
        extractParagraphs(el, paragraphs);
        
        let content = '';
        if (paragraphs.length > 0) {
          content = paragraphs.join('\n\n');
        } else {
          content = cleanText(el.textContent);
        }
        
        if (content.length > 5) {
          messages.push({ role: 'NotebookLM', content: content });
        }
      }
    }
    
    return messages;
  }

  function generateMarkdown(messages) {
    let markdown = '# NotebookLM Conversation\n\n';
    markdown += `Exported: ${new Date().toLocaleString()}\n\n`;
    markdown += '---\n\n';
    
    for (let msg of messages) {
      markdown += `==${msg.role}==： `;
      markdown += msg.content + '\n\n';
    }
    
    return markdown;
  }

  function extractAndExportChat() {
    try {
      console.log('Starting NotebookLM export...');
      const notebookName = getNotebookName();
      const messages = findAllChatMessages();
      
      if (messages.length === 0) {
        return { success: false, error: '未找到聊天记录，请确保页面已加载完整。' };
      }
      
      console.log(`Extracted ${messages.length} messages from notebook: ${notebookName}`);
      const markdown = generateMarkdown(messages);
      
      return { 
        success: true, 
        markdown: markdown,
        notebookName: notebookName
      };
    } catch (error) {
      console.error('Export error:', error);
      return { success: false, error: error.message };
    }
  }

  window.extractAndExportChat = extractAndExportChat;
})();
