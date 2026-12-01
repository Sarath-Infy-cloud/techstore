import createResponsivePicture from './optimized-image.js';
import { formatProductPrice } from './product-service.js';

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export default function createProductCard(product, classPrefix = 'product-card') {
  const card = createElement('article', `${classPrefix}-card`);
  const href = product.path || '/products';
  const imageLink = createElement('a', `${classPrefix}-product-link`);
  imageLink.href = href;
  imageLink.setAttribute('aria-label', `View ${product.name}`);

  const media = createElement('div', `${classPrefix}-media`);
  if (product.image) {
    const isProductList = classPrefix === 'product-list';
    const picture = createResponsivePicture(product.image, product.name, {
      widths: isProductList ? [240, 320, 480] : [320, 480, 640],
      sizes: isProductList
        ? '(min-width: 1200px) 11vw, (min-width: 901px) 22vw, 46vw'
        : '(min-width: 1200px) 23vw, (min-width: 700px) 30vw, 46vw',
      width: 800,
      height: 800,
    });
    picture.querySelector('img').classList.add(`${classPrefix}-image`);
    media.append(picture);
  } else {
    media.append(createElement('span', `${classPrefix}-image-placeholder`, 'Image unavailable'));
  }
  imageLink.append(media);

  const content = createElement('div', `${classPrefix}-card-content`);
  const name = createElement('a', `${classPrefix}-name`, product.name);
  name.href = href;
  const brand = createElement(
    'p',
    `${classPrefix}-brand`,
    product.brand || 'Brand unavailable',
  );
  const category = createElement(
    'p',
    `${classPrefix}-category`,
    product.category || 'Category unavailable',
  );
  const priceText = product.price === null || !product.currency
    ? 'Price unavailable'
    : formatProductPrice(product.price, product.currency);
  const price = createElement('p', `${classPrefix}-price`, priceText);
  const details = createElement('a', `${classPrefix}-view-details`, 'View details');
  details.href = href;
  content.append(name, brand, category, price, details);
  card.append(imageLink, content);
  return card;
}
