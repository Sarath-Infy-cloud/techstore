import createResponsivePicture from '../../scripts/optimized-image.js';

export default function decorate(block) {
  if (block.firstElementChild?.classList.contains('hero-layout')) return;

  const content = block.querySelector(':scope > div > div') || block;
  const heroContent = content === block ? document.createElement('div') : content;
  const isPromo = /limited time offer|selected products/i.test(content.textContent);
  const image = content.querySelector('picture img, img');
  const isLcpImage = block === block.closest('main')?.querySelector('.hero');
  let imageElement = image ? image.closest('picture') || image : null;
  if (image && imageElement) {
    const responsivePicture = createResponsivePicture(
      image.getAttribute('src') || image.src,
      image.alt,
      {
        widths: [480, 800, 1200, 1600],
        sizes: '100vw',
        width: Number(image.getAttribute('width')) || 1536,
        height: Number(image.getAttribute('height')) || 1024,
        loading: isLcpImage ? 'eager' : 'lazy',
        priority: isLcpImage,
      },
    );
    responsivePicture.querySelector('img').className = image.className;
    responsivePicture.className = imageElement.className;
    imageElement.replaceWith(responsivePicture);
    imageElement = responsivePicture;
  }
  const linkedImage = imageElement?.closest('a');
  let media;

  heroContent.classList.add('hero-content');

  if (isPromo) {
    block.classList.add('hero-promo-banner');
    const textParagraphs = [...heroContent.querySelectorAll('p')].filter((paragraph) => (
      paragraph.textContent.trim() && !paragraph.querySelector('a[href]')
    ));
    const title = textParagraphs[0];
    const description = textParagraphs[1];
    const action = [...heroContent.querySelectorAll('p')].find((paragraph) => (
      paragraph.querySelector('a[href]')
    ));

    if (title) {
      title.classList.add('hero-promo-title');
      if (!title.matches('h1, h2, h3, h4, h5, h6')) {
        title.setAttribute('role', 'heading');
        title.setAttribute('aria-level', '2');
      }
    }
    if (description) description.classList.add('hero-promo-description');
    if (action) {
      action.classList.add('hero-promo-cta');
      action.querySelector('a[href]').classList.add('hero-promo-link');
    }
  }

  if (imageElement) {
    media = document.createElement('div');
    media.className = 'hero-media';
    const mediaContent = linkedImage || imageElement;
    const imageParent = mediaContent.parentElement;

    media.append(mediaContent);
    if (imageParent !== heroContent && imageParent
      && !imageParent.children.length && !imageParent.textContent.trim()) {
      imageParent.remove();
    }
  }

  if (content === block) {
    while (block.firstChild) heroContent.append(block.firstChild);
  }

  const layout = document.createElement('div');
  layout.className = 'hero-layout';
  layout.append(heroContent);
  if (media) layout.append(media);
  block.replaceChildren(layout);
}
