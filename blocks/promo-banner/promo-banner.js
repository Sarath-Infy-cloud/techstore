const headingSelector = 'h1, h2, h3, h4, h5, h6';

export default function decorate(block) {
  if (block.firstElementChild?.classList.contains('promo-banner-layout')) return;

  const source = block.querySelector(':scope > div > div') || block;
  const content = source === block ? document.createElement('div') : source;
  if (source === block) {
    while (block.firstChild) content.append(block.firstChild);
  }

  const image = content.querySelector('picture, img');
  const imageElement = image?.closest('picture') || image;
  const linkedImage = imageElement?.closest('a');
  const imageWrapper = document.createElement('div');
  imageWrapper.className = 'promo-banner-image';

  if (imageElement) {
    const imageContent = linkedImage || imageElement;
    const imageParent = imageContent.parentElement;
    imageWrapper.append(imageContent);
    if (imageParent !== content && imageParent
      && !imageParent.children.length && !imageParent.textContent.trim()) {
      imageParent.remove();
    }
  }

  if (source === block) {
    while (block.firstChild) content.append(block.firstChild);
  }

  const title = content.querySelector(headingSelector)
    || [...content.querySelectorAll('p')].find((paragraph) => (
      paragraph.textContent.trim() && !paragraph.querySelector('a')
    ));
  if (title) {
    title.classList.add('promo-banner-title');
    if (!title.matches(headingSelector)) {
      title.setAttribute('role', 'heading');
      title.setAttribute('aria-level', '2');
    }
  }

  const paragraphs = [...content.querySelectorAll('p')];
  const action = paragraphs.find((paragraph) => paragraph.querySelector('a[href]'));
  if (action) {
    action.classList.add('promo-banner-action');
    action.querySelector('a[href]').classList.add('promo-banner-action-link');
  }

  const description = paragraphs.find((paragraph) => (
    paragraph !== action && paragraph !== title && paragraph.textContent.trim()
  ));
  if (description) description.classList.add('promo-banner-description');

  content.classList.add('promo-banner-content');
  const layout = document.createElement('div');
  layout.className = 'promo-banner-layout';
  if (imageElement) layout.append(imageWrapper);
  layout.append(content);
  block.replaceChildren(layout);
}
