import {
  addToCart,
  addToWishlist,
  isWishlisted,
  readBlockConfig,
} from '../../scripts/product-data.js';
import { formatProductPrice, getProductByPath } from '../../scripts/product-service.js';
import createResponsivePicture from '../../scripts/optimized-image.js';

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createButton(text, action, className = '') {
  const button = createElement('button', className, text);
  button.type = 'button';
  button.dataset.action = action;
  return button;
}

function showMessage(block, text, isError = false) {
  const message = block.querySelector('.product-details-message');
  if (!message) return;
  message.textContent = text;
  message.hidden = !text;
  message.setAttribute('role', isError ? 'alert' : 'status');
}

function renderProduct(block, product, config) {
  const layout = createElement('div', 'product-details-layout');
  const gallery = createElement('section', 'product-details-gallery');
  gallery.setAttribute('aria-label', 'Product images');
  const { images: imageUrls } = product;
  const mainImageWrap = createElement('div', 'product-details-main-image-wrap');
  if (imageUrls.length) {
    const picture = createResponsivePicture(imageUrls[0], product.name, {
      widths: [480, 800, 1200, 1600],
      sizes: '(min-width: 1024px) 50vw, 100vw',
      width: 900,
      height: 900,
      loading: 'eager',
      priority: true,
    });
    picture.querySelector('img').classList.add('product-details-main-image');
    mainImageWrap.append(picture);
  } else {
    mainImageWrap.append(createElement(
      'p',
      'product-details-image-unavailable',
      'Image unavailable',
    ));
  }
  const thumbnails = createElement('div', 'product-details-thumbnails');
  thumbnails.setAttribute('role', 'group');
  thumbnails.setAttribute('aria-label', 'Choose product image');
  thumbnails.hidden = !imageUrls.length;
  imageUrls.forEach((url, index) => {
    const button = createButton('', 'image', 'product-details-thumbnail');
    button.dataset.image = url;
    button.setAttribute('aria-label', `Show product image ${index + 1}`);
    button.setAttribute('aria-pressed', String(index === 0));
    const picture = createResponsivePicture(url, '', {
      widths: [160],
      sizes: '76px',
      width: 76,
      height: 76,
    });
    button.append(picture);
    thumbnails.append(button);
  });
  gallery.append(mainImageWrap, thumbnails);

  const information = createElement('section', 'product-details-information');
  information.setAttribute('aria-labelledby', 'product-details-title');
  const category = createElement('p', 'product-details-category', product.category);
  const title = createElement('h1', 'product-details-title', product.name);
  title.id = 'product-details-title';
  const brand = createElement(
    'p',
    'product-details-brand',
    product.brand || 'Brand unavailable',
  );
  const rating = createElement('p', 'product-details-rating', `★ ${product.rating.toFixed(1)} / 5`);
  rating.hidden = !product.rating;
  rating.setAttribute('aria-label', `Rated ${product.rating.toFixed(1)} out of 5`);
  const reviewsCount = createElement('span', 'product-details-review-count', `(${product.reviews.length} reviews)`);
  rating.append(' ', reviewsCount);
  const price = createElement('div', 'product-details-price');
  const priceText = product.price === null || !product.currency
    ? 'Price unavailable'
    : formatProductPrice(product.price, product.currency);
  price.append(createElement('strong', 'product-details-sale-price', priceText));

  const availabilityText = product.availability || (
    product.stock === null ? 'Availability information unavailable' : 'In stock'
  );
  const availability = createElement('p', 'product-details-availability', availabilityText);
  if (/out of stock/i.test(availabilityText)) availability.classList.add('is-unavailable');
  const highlightHeading = createElement('h2', 'product-details-highlights-heading', 'Highlights');
  const highlightList = createElement('ul', 'product-details-highlights');
  highlightHeading.hidden = !product.highlights.length;
  highlightList.hidden = !product.highlights.length;
  product.highlights.forEach((highlight) => highlightList.append(createElement('li', '', highlight)));

  const purchase = createElement('div', 'product-details-purchase');
  const quantityLabel = createElement('label', 'product-details-quantity-label', 'Quantity');
  const quantity = createElement('input', 'product-details-quantity');
  quantity.type = 'number';
  quantity.min = '1';
  quantity.value = '1';
  quantity.inputMode = 'numeric';
  quantity.setAttribute('aria-label', 'Quantity');
  quantityLabel.append(quantity);
  const decrement = createButton('−', 'decrement', 'product-details-quantity-button');
  decrement.setAttribute('aria-label', 'Decrease quantity');
  const increment = createButton('+', 'increment', 'product-details-quantity-button');
  increment.setAttribute('aria-label', 'Increase quantity');
  const quantityControl = createElement('div', 'product-details-quantity-control');
  quantityControl.append(decrement, quantityLabel, increment);
  const addLabel = config['add to cart label'] || 'Add to Cart';
  const addButton = createButton(addLabel, 'add-cart', 'product-details-add');
  addButton.dataset.productId = product.id;
  addButton.disabled = product.price === null || !product.currency;
  const wishlist = createButton('Add to Wishlist', 'wishlist', 'product-details-wishlist');
  wishlist.dataset.productId = product.id;
  try {
    if (isWishlisted(product.id)) wishlist.textContent = 'Saved to Wishlist';
  } catch (error) {
    showMessage(block, error.message, true);
  }
  purchase.append(quantityControl, addButton, wishlist);
  information.append(
    category,
    brand,
    title,
    rating,
    price,
    availability,
    highlightHeading,
    highlightList,
    purchase,
  );

  const content = createElement('section', 'product-details-content');
  content.setAttribute('aria-label', 'Product information');
  const tabList = createElement('div', 'product-details-tabs');
  tabList.setAttribute('role', 'tablist');
  tabList.setAttribute('aria-label', 'Product information tabs');
  const panels = createElement('div', 'product-details-panels');
  const tabContent = [
    { id: 'description', label: config['description tab label'] || 'Description' },
    { id: 'specifications', label: config['specifications tab label'] || 'Specifications' },
    { id: 'reviews', label: config['reviews tab label'] || 'Reviews' },
  ];
  tabContent.forEach(({ id, label }, index) => {
    const tab = createButton(label, 'tab', 'product-details-tab');
    const panelId = `product-details-panel-${id}`;
    tab.id = `product-details-tab-${id}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panelId);
    tab.setAttribute('aria-selected', String(index === 0));
    tab.tabIndex = index === 0 ? 0 : -1;

    const panel = createElement('div', 'product-details-panel');
    panel.id = panelId;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    panel.hidden = index !== 0;

    if (id === 'description') {
      panel.append(createElement('p', '', product.description || 'No description is available.'));
    } else if (id === 'specifications') {
      const list = createElement('ul', 'product-details-specifications');
      product.specifications.forEach((specification) => list.append(createElement('li', '', specification)));
      if (!product.specifications.length) list.append(createElement('li', '', 'Specifications are not available.'));
      panel.append(list);
    } else {
      const list = createElement('ul', 'product-details-reviews');
      product.reviews.forEach((review) => {
        const item = createElement('li', 'product-details-review');
        item.append(createElement('p', 'product-details-review-text', review.text));
        if (review.rating !== null) {
          item.append(createElement('p', 'product-details-review-rating', `${review.rating} / 5`));
        }
        list.append(item);
      });
      if (!product.reviews.length) list.append(createElement('li', '', 'No reviews are available.'));
      panel.append(list);
    }

    tabList.append(tab);
    panels.append(panel);
  });
  content.append(tabList, panels);
  layout.append(gallery, information);
  block.replaceChildren(layout, content);
}

export default async function decorate(block) {
  const config = readBlockConfig(block);
  const message = createElement('p', 'product-details-message');
  message.hidden = true;
  message.setAttribute('role', 'status');
  block.replaceChildren(message);

  let product;
  try {
    const params = new URLSearchParams(window.location.search);
    const productPath = params.get('path') || params.get('productPath') || params.get('id')
      || window.location.pathname;
    product = await getProductByPath(productPath);
  } catch (error) {
    showMessage(block, error.message || 'Product details could not be loaded.', true);
    return;
  }
  if (!product) {
    showMessage(block, 'Product not found in the published product indexes.', true);
    return;
  }

  renderProduct(block, product, config);
  block.append(message);
  if (product.metadataUnavailable) {
    showMessage(
      block,
      'Some product details are unavailable. Check this page metadata and reindex its category.',
      true,
    );
  }

  block.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button || !block.contains(button)) return;
    if (button.dataset.action === 'image') {
      const picture = createResponsivePicture(button.dataset.image, product.name, {
        widths: [480, 800, 1200, 1600],
        sizes: '(min-width: 1024px) 50vw, 100vw',
        width: 900,
        height: 900,
        loading: 'eager',
      });
      picture.querySelector('img').classList.add('product-details-main-image');
      block.querySelector('.product-details-main-image-wrap').replaceChildren(picture);
      block.querySelectorAll('.product-details-thumbnail').forEach((thumbnail) => {
        thumbnail.setAttribute('aria-pressed', String(thumbnail === button));
      });
    } else if (button.dataset.action === 'tab') {
      const tabs = [...block.querySelectorAll('[role="tab"]')];
      tabs.forEach((tab) => {
        const selected = tab === button;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        block.querySelector(`#${tab.getAttribute('aria-controls')}`).hidden = !selected;
      });
    } else if (button.dataset.action === 'decrement' || button.dataset.action === 'increment') {
      const quantity = block.querySelector('.product-details-quantity');
      const current = Math.max(1, Math.floor(Number(quantity.value) || 1));
      quantity.value = String(Math.max(1, current + (button.dataset.action === 'increment' ? 1 : -1)));
    } else if (button.dataset.action === 'add-cart') {
      const quantity = block.querySelector('.product-details-quantity');
      const amount = Math.max(1, Math.floor(Number(quantity.value) || 1));
      quantity.value = String(amount);
      try {
        addToCart(product, amount);
        showMessage(block, `${product.name} added to cart.`);
      } catch (error) {
        showMessage(block, error.message || 'This product could not be added to your cart.', true);
      }
    } else if (button.dataset.action === 'wishlist') {
      try {
        addToWishlist(product);
        button.textContent = 'Saved to Wishlist';
        showMessage(block, `${product.name} added to your wishlist.`);
      } catch (error) {
        showMessage(block, error.message || 'This product could not be saved.', true);
      }
    }
  });

  block.addEventListener('keydown', (event) => {
    if (!event.target.matches('[role="tab"]') || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const tabs = [...block.querySelectorAll('[role="tab"]')];
    const index = tabs.indexOf(event.target);
    let nextIndex;
    if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    else nextIndex = (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    event.preventDefault();
    tabs[nextIndex].focus();
    tabs[nextIndex].click();
  });
}
