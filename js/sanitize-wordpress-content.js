// Turns raw WordPress post_content into safe HTML for display.
// Content came from a database that contains injected spam, so it is treated as untrusted.

// Images are dropped: the old wp-content/uploads files were deleted from the server.
const BLOCKED_TAGS = 'img,picture,figcaption,.wp-caption-text,script,style,iframe,object,embed,form,input,button,textarea,select,title,meta,link,base,frame,frameset,svg,math';

// WordPress stores paragraphs as blank-line separated text (wpautop runs at render time).
function autoParagraph(text) {
  if (/<p[\s>]/i.test(text)) return text;
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => (/^<(h\d|ul|ol|table|blockquote|figure|div|pre|hr)/i.test(block) ? block : `<p>${block.replace(/\n/g, '<br>')}</p>`))
    .join('\n');
}

// Removes shortcodes like [vc_row] but keeps the text inside [caption]...[/caption].
function stripShortcodes(text) {
  return text.replace(/\[\/?[a-z_][\w-]*(\s[^\]]*)?\]/gi, '');
}

function isSafeUrl(value) {
  const url = value.trim().toLowerCase();
  return !url.startsWith('javascript:') && !url.startsWith('vbscript:') && !url.startsWith('data:text');
}

export function sanitizeWordPressContent(raw) {
  const html = autoParagraph(stripShortcodes(raw || ''));
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;

  root.querySelectorAll(BLOCKED_TAGS).forEach((el) => el.remove());
  root.querySelectorAll('h1').forEach((h1) => {
    const h2 = doc.createElement('h2');
    h2.innerHTML = h1.innerHTML;
    h1.replaceWith(h2);
  });

  root.querySelectorAll('*').forEach((el) => {
    [...el.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || name === 'style' || name === 'srcset' || name === 'sizes') el.removeAttribute(attr.name);
      else if (['href', 'src', 'action', 'formaction', 'xlink:href'].includes(name) && !isSafeUrl(attr.value)) el.removeAttribute(attr.name);
    });
    if (el.tagName === 'A') {
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener noreferrer nofollow');
    }
    if (el.tagName === 'IMG') {
      el.setAttribute('loading', 'lazy');
      el.setAttribute('referrerpolicy', 'no-referrer');
    }
  });

  return root.innerHTML;
}

// Plain text version, used for search and excerpts.
export function toPlainText(raw) {
  const doc = new DOMParser().parseFromString(stripShortcodes(raw || ''), 'text/html');
  doc.querySelectorAll('script,style,title').forEach((el) => el.remove());
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}
