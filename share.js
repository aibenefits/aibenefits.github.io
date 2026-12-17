/* Share buttons for figures. Each figure gets a small button that opens a dialog
   listing the platforms the figure can be shared to. */
(function () {
  'use strict';

  const figures = Array.from(document.querySelectorAll('figure.figure-card[id]'));
  if (!figures.length || typeof HTMLDialogElement === 'undefined') return;

  const SVG = 'http://www.w3.org/2000/svg';
  const BRAND = {
      "x": "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z",
      "linkedin": "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
      "facebook": "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
      "bluesky": "M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z",
      "reddit": "M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z"
  };
  const STROKE = {
    share: 'M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7',
    email: 'M3 6h18v12H3zM3 7l9 6 9-6',
    close: 'M6 6l12 12M18 6 6 18',
  };

  function icon(name) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(SVG, 'path');
    if (BRAND[name]) {
      svg.setAttribute('fill', 'currentColor');
      path.setAttribute('d', BRAND[name]);
    } else {
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      path.setAttribute('d', STROKE[name]);
    }
    svg.append(path);
    return svg;
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(function (entry) {
      if (entry[0] === 'class') node.className = entry[1];
      else if (entry[0] === 'text') node.textContent = entry[1];
      else node.setAttribute(entry[0], entry[1]);
    });
    [].concat(children || []).forEach(function (child) {
      node.append(child.nodeType ? child : document.createTextNode(child));
    });
    return node;
  }

  const enc = encodeURIComponent;
  const PLATFORMS = [
    /* LinkedIn and Facebook take only a link, so the suggested post is copied for pasting. */
    { id: 'linkedin', name: 'LinkedIn', paste: true, href: (url) => 'https://www.linkedin.com/sharing/share-offsite/?url=' + enc(url) },
    { id: 'bluesky', name: 'Bluesky', href: (url, text) => 'https://bsky.app/intent/compose?text=' + enc(text + ' ' + url) },
    { id: 'x', name: 'X', href: (url, text) => 'https://x.com/intent/post?text=' + enc(text) + '&url=' + enc(url) },
    { id: 'facebook', name: 'Facebook', paste: true, href: (url) => 'https://www.facebook.com/sharer/sharer.php?u=' + enc(url) },
    { id: 'reddit', name: 'Reddit', href: (url, text) => 'https://www.reddit.com/submit?url=' + enc(url) + '&title=' + enc(text) },
  ];

  /* Bump when the preview images or share pages change, so platforms fetch them again. */
  const SHARE_VERSION = '13';
  const PREFIX = 'AI Benefits Survey: ';

  /* One dialog, reused for every figure. */
  const heading = el('h2', { id: 'share-title', class: 'share-title', text: 'Share this chart' });
  const preview = el('img', { class: 'share-preview', width: '1200', height: '630', alt: '' });
  const list = el('ul', { class: 'share-list', role: 'list', 'aria-labelledby': 'share-list-label' });
  const urlField = el('textarea', { id: 'share-url', rows: '5', readonly: '' });
  const copyButton = el('button', { type: 'button', class: 'btn btn-secondary btn-small', text: 'Copy text and link' });
  const copyImageButton = el('button', { type: 'button', class: 'btn btn-secondary btn-small', text: 'Copy chart image' });
  const downloadLink = el('a', { class: 'btn btn-secondary btn-small', text: 'Download chart image' });
  const deviceButton = el('button', { type: 'button', class: 'btn btn-primary btn-small', text: 'Share with the chart attached' });
  const status = el('p', { class: 'share-status', role: 'status' });
  const closeButton = el('button', { type: 'button', class: 'share-close', 'aria-label': 'Close' }, icon('close'));
  const dialog = el('dialog', { class: 'share-dialog', 'aria-labelledby': 'share-title' }, [
    el('div', { class: 'share-head' }, [heading, closeButton]),
    preview,
    el('p', { id: 'share-list-label', class: 'share-label', text: 'Post to' }),
    list,
    status,
    el('div', { class: 'share-copy' }, [
      el('label', { for: 'share-url', text: 'Suggested post' }),
      urlField,
      el('div', { class: 'share-tools' }, [deviceButton, copyButton, copyImageButton, downloadLink]),
    ]),
  ]);
  document.body.append(dialog);

  /* The image can be put on the clipboard, or handed to the device's own share sheet together with
     the text, only in browsers that support it. The buttons stay hidden elsewhere. */
  const canCopyImage = !!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem);
  let canShareFiles = false;
  try {
    canShareFiles = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File([''], 'chart.png', { type: 'image/png' })] }));
  } catch (error) {
    canShareFiles = false;
  }
  copyImageButton.hidden = !canCopyImage;
  deviceButton.hidden = !canShareFiles;

  let current = null; // { id, post, image: promise of the preview image as a blob }

  function open(figure) {
    const title = figure.querySelector('.figure-title').textContent.trim();
    /* Each figure has a small page in share/ that gives it its own preview image and then opens the figure.
       Shared links use the Stanford address, which redirects to the live site. */
    const url = 'https://aibenefits.stanford.edu/share/' + figure.id + '.html?v=' + SHARE_VERSION;
    const imageUrl = new URL('assets/share/' + figure.id + '.png?v=' + SHARE_VERSION, window.location.href).href;
    // The opening chart and the first detailed chart both support finding 1.
    const section = figure.closest('.finding-block');
    const more = document.querySelector('.finding-more[href="#' + (section ? section.id : 'finding-1') + '"]');
    const finding = more && more.closest('li').querySelector('.finding-text');
    const text = PREFIX + (finding ? finding.textContent.trim() : title);
    const post = text + '\n' + url;

    preview.src = imageUrl;
    preview.alt = 'Image shared with the post: ' + title;
    urlField.value = post;
    downloadLink.href = imageUrl;
    downloadLink.setAttribute('download', 'ai-benefits-index-' + figure.id + '.png');
    status.textContent = '';
    current = { id: figure.id, post: post, image: null };
    if (canCopyImage || canShareFiles) {
      /* Export the picture already shown in the dialog, so no separate request is needed. */
      current.image = preview.decode().then(function () {
        const canvas = document.createElement('canvas');
        canvas.width = preview.naturalWidth;
        canvas.height = preview.naturalHeight;
        canvas.getContext('2d').drawImage(preview, 0, 0);
        return new Promise(function (resolve, reject) {
          canvas.toBlob(function (blob) {
            if (blob) resolve(blob);
            else reject(new Error('Image not available'));
          }, 'image/png');
        });
      });
      current.image.catch(function () {});
    }
    list.replaceChildren.apply(
      list,
      PLATFORMS.map(function (platform) {
        const attrs = { class: 'share-option', href: platform.href(url, text) };
        if (!platform.sameTab) {
          attrs.target = '_blank';
          attrs.rel = 'noopener noreferrer';
        }
        const link = el('a', attrs, [icon(platform.id), el('span', { text: platform.name })]);
        if (!platform.sameTab) link.append(el('span', { class: 'sr-only', text: ' (opens in a new tab)' }));
        if (platform.paste) {
          link.addEventListener('click', function () {
            copyPost('The text and link are on your clipboard. Paste them into your ' + platform.name + ' post.');
          });
        }
        return el('li', {}, link);
      })
    );
    dialog.showModal();
  }

  closeButton.addEventListener('click', function () {
    dialog.close();
  });

  function copyPost(message) {
    const done = function () {
      status.textContent = message;
    };
    const manual = function () {
      urlField.focus();
      urlField.select();
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch (error) {
        copied = false;
      }
      status.textContent = copied ? message : 'The text and link are selected. Copy them with your keyboard.';
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(urlField.value).then(done, manual);
    } else {
      manual();
    }
  }

  copyButton.addEventListener('click', function () {
    copyPost('Text and link copied.');
  });

  copyImageButton.addEventListener('click', function () {
    if (!current || !current.image) return;
    const failed = function () {
      status.textContent = 'The image could not be copied. Download it instead.';
    };
    try {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': current.image })]).then(function () {
        status.textContent = 'Chart image copied. Paste it into your post.';
      }, failed);
    } catch (error) {
      failed();
    }
  });

  deviceButton.addEventListener('click', function () {
    if (!current || !current.image) return;
    const shared = current;
    shared.image
      .then(function (blob) {
        const file = new File([blob], 'ai-benefits-index-' + shared.id + '.png', { type: 'image/png' });
        return navigator.share({ files: [file], text: shared.post });
      })
      .catch(function (error) {
        // Closing the share sheet without choosing anything is not an error.
        if (error && error.name === 'AbortError') return;
        status.textContent = 'This device could not share the image. Copy or download it instead.';
      });
  });

  figures.forEach(function (figure) {
    const title = figure.querySelector('.figure-title');
    if (!title) return;
    const button = el('button', { type: 'button', class: 'share-btn', 'aria-haspopup': 'dialog' }, [
      icon('share'),
      el('span', { text: 'Share' }),
      el('span', { class: 'sr-only', text: ' this chart: ' + title.textContent.trim() }),
    ]);
    button.addEventListener('click', function () {
      open(figure);
    });
    const top = el('div', { class: 'figure-top' });
    title.replaceWith(top);
    top.append(title, button);
  });
})();
