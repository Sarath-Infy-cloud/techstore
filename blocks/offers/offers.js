import createResponsivePicture from '../../scripts/optimized-image.js';

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function getImageUrl(card) {
  const image = card.querySelector('picture img, img');
  if (image?.getAttribute('src')) return new URL(image.getAttribute('src'), window.location.href).href;

  const link = card.querySelector('a[href]');
  if (!link) return '';

  let url;
  try {
    url = new URL(link.getAttribute('href'), window.location.href);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Offer image URL could not be parsed.', error);
    return '';
  }
  const authoredMediaPath = url.hash.match(/^#\/[^/]+\/[^/]+(\/images\/[^?#]+)$/i)?.[1];
  if (authoredMediaPath) return new URL(authoredMediaPath, window.location.origin).href;
  if (/^\/images\/(?:[^/]+\/)*[^/]+\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(url.pathname)) {
    return url.href;
  }
  return '';
}

function getOfferLink(title) {
  const normalizedTitle = title.toLowerCase();
  if (/laptop|notebook/.test(normalizedTitle)) return '/products?category=laptops';
  if (/audio|headphone|earbud/.test(normalizedTitle)) return '/products?category=audio';
  if (/wearable|watch/.test(normalizedTitle)) return '/products?category=wearables';
  if (/phone|mobile/.test(normalizedTitle)) return '/products?category=smartphones';
  return '/products';
}

function createOfferCard(source) {
  const paragraphs = [...source.querySelectorAll('p, h1, h2, h3, h4, h5, h6')]
    .map((element) => element.textContent.trim())
    .filter(Boolean);
  const discount = paragraphs.find((text) => /\d+\s*%/.test(text)) || '';
  const title = paragraphs.find((text) => !/\d+\s*%/.test(text)) || 'Featured offer';
  const item = createElement('li', 'offers-item');
  const card = createElement('article', 'offers-card');
  const media = createElement('div', 'offers-media');
  const imageUrl = getImageUrl(source);

  if (imageUrl) {
    const picture = createResponsivePicture(imageUrl, title, {
      widths: [320, 480, 640],
      sizes: '(min-width: 900px) 30vw, 100vw',
      width: 640,
      height: 400,
    });
    picture.querySelector('img').classList.add('offers-image');
    media.append(picture);
  }
  if (discount) media.append(createElement('span', 'offers-discount', discount));

  const content = createElement('div', 'offers-content');
  content.append(
    createElement('h3', 'offers-title', title),
    createElement('a', 'offers-link', `Shop ${title}`),
  );
  content.querySelector('a').href = getOfferLink(title);
  card.append(media, content);
  item.append(card);
  return item;
}

export default function decorate(block) {
  const authoredCards = [...block.children].flatMap((row) => [...row.children])
    .filter((card) => card.textContent.trim());
  const heading = createElement('h2', 'offers-heading', 'Special Offers');
  const list = createElement('ul', 'offers-list');
  list.append(...authoredCards.map(createOfferCard));
  block.replaceChildren(heading, list);
}
