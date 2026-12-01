import { addToCart } from '../../scripts/product-data.js';
import {
  formatProductPrice,
  getAllProducts,
  getProductByPath,
} from '../../scripts/product-service.js';
import createResponsivePicture from '../../scripts/optimized-image.js';

const PRODUCT_LIMIT = 5;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createProductCard(product) {
  const item = createElement('li', 'trending-products-item');
  const card = createElement('article', 'trending-products-card');
  const productLink = createElement('a', 'trending-products-link');
  productLink.href = product.path;

  if (product.image) {
    const media = createElement('div', 'trending-products-media');
    const picture = createResponsivePicture(product.image, '', {
      widths: [240, 360, 480],
      sizes: '(min-width: 1200px) 22vw, (min-width: 700px) 30vw, 46vw',
      width: 480,
      height: 480,
    });
    picture.classList.add('trending-products-picture');
    picture.querySelector('img').classList.add('trending-products-image');
    media.append(picture);
    productLink.append(media);
  }

  const name = createElement('h3', 'trending-products-name', product.name);
  productLink.append(name);

  const details = createElement('div', 'trending-products-details');
  const price = createElement('p', 'trending-products-price');
  price.textContent = product.price === null || !product.currency
    ? 'Price unavailable'
    : formatProductPrice(product.price, product.currency);

  const addButton = createElement('button', 'trending-products-add', 'Add to Cart');
  addButton.type = 'button';
  addButton.dataset.productId = product.id;
  addButton.setAttribute('aria-label', `Add to Cart: ${product.name}`);
  addButton.disabled = product.price === null || !product.currency;
  details.append(price, addButton);
  card.append(productLink, details);
  item.append(card);
  return item;
}

function updateStatus(status, message, isError = false) {
  status.textContent = message;
  status.hidden = !message;
  status.setAttribute('role', isError ? 'alert' : 'status');
}

export default async function decorate(block) {
  const authoredHeading = block.querySelector('h1, h2, h3, h4, h5, h6');
  const headingText = authoredHeading?.textContent.trim() || 'Trending Products';

  const section = createElement('section', 'trending-products-layout');
  const header = createElement('div', 'trending-products-header');
  const heading = createElement('h2', 'trending-products-heading', headingText);
  if (authoredHeading?.id) heading.id = authoredHeading.id;
  const viewAll = createElement('a', 'trending-products-view-all', 'View all products');
  viewAll.href = '/products';
  header.append(heading, viewAll);

  const list = createElement('ul', 'trending-products-list');
  list.setAttribute('aria-label', 'Featured products');
  const status = createElement('p', 'trending-products-status', 'Loading featured products…');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  section.append(header, list, status);
  block.replaceChildren(section);

  let products;
  try {
    const candidates = (await getAllProducts())
      .sort((first, second) => (
        second.lastModified - first.lastModified || first.name.localeCompare(second.name)
      ))
      .slice(0, PRODUCT_LIMIT);
    products = (await Promise.all(candidates.map((product) => getProductByPath(product.path))))
      .filter(Boolean);
  } catch (error) {
    updateStatus(status, error.message || 'Trending products could not be loaded.', true);
    return;
  }

  list.replaceChildren(...products.map(createProductCard));
  if (products.length) {
    updateStatus(status, '');
  } else {
    updateStatus(status, 'No featured products are available.');
  }

  block.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-product-id]');
    if (!button || !block.contains(button)) return;
    const product = products.find((item) => item.id === button.dataset.productId);
    if (!product) return;

    try {
      addToCart(product);
      updateStatus(status, `${product.name} added to cart.`);
    } catch (error) {
      updateStatus(status, error.message || 'This product could not be added to your cart.', true);
    }
  });
}
