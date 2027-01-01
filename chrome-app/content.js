'use strict';

// The file is injected on every icon click, so keep its scope private:
// top-level constants would clash with the ones from the previous injection.
(() => {
  const HIGHLIGHT = 'kunglao';
  const ERROR_ID = 'eng-help-error';
  const SKIPPED_TAGS =
    'script, style, noscript, textarea, template, svg, .' + HIGHLIGHT;

  const parsingFunc = allinnerText => {
    allinnerText = allinnerText.replace(/\W/g, ' ');
    allinnerText = allinnerText.toLowerCase();
    const words = allinnerText.split(/\s+/).filter(Boolean);
    return words.filter((v, i, a) => a.indexOf(v) === i);
  };

  if (!window.__engHelpContentInitialized) {
    window.__engHelpContentInitialized = true;
    chrome.runtime.onMessage.addListener(msg => {
      if (msg.error) {
        showErrorPopup();
      } else if (Array.isArray(msg)) {
        hideErrorPopup();
        clearHighlights();
        highlightWords(msg);
      }
    });
  }

  chrome.runtime.sendMessage(null, parsingFunc(document.body.innerText));

  function clearHighlights() {
    for (const node of document.querySelectorAll(`span.${HIGHLIGHT}`)) {
      const parent = node.parentNode;
      node.replaceWith(...node.childNodes);
      parent.normalize();
    }
  }

  function highlightWords(words) {
    if (words.length === 0) {
      return;
    }

    const regexp = new RegExp(`\\b(${words.join('|')})\\b`, 'gi');
    const walker =
      document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) {
      if (!walker.currentNode.parentElement.closest(SKIPPED_TAGS)) {
        textNodes.push(walker.currentNode);
      }
    }
    textNodes.forEach(node => highlightTextNode(node, regexp));
  }

  function highlightTextNode(node, regexp) {
    // Splitting by a capturing group puts the matches at odd indexes
    const parts = node.textContent.split(regexp);
    if (parts.length === 1) {
      return;
    }

    // Build nodes instead of HTML, so page text is never parsed as markup
    const fragment = document.createDocumentFragment();
    parts.forEach((part, i) => {
      if (i % 2 === 0) {
        fragment.append(part);
        return;
      }
      const span = document.createElement('span');
      span.className = HIGHLIGHT;
      span.textContent = part;
      fragment.append(span);
    });
    node.replaceWith(fragment);
  }

  function hideErrorPopup() {
    const popup = document.getElementById(ERROR_ID);
    if (popup) {
      popup.remove();
    }
  }

  function showErrorPopup() {
    hideErrorPopup();

    const overlay = document.createElement('div');
    overlay.id = ERROR_ID;
    overlay.className = 'eng-help-error-overlay';

    const popup = document.createElement('div');
    popup.className = 'eng-help-error-popup';
    popup.textContent = 'Server stopped';

    const close = document.createElement('button');
    close.className = 'eng-help-error-close';
    close.type = 'button';
    close.textContent = 'X';
    close.addEventListener('click', hideErrorPopup);

    popup.append(close);
    overlay.append(popup);
    document.documentElement.append(overlay);
  }
})();
