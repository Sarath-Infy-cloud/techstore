import {
  DEFAULT_FREE_SHIPPING_THRESHOLD,
  DEFAULT_SHIPPING_FEE,
  formatPrice,
  getCart,
  readBlockConfig,
  removeFromCart,
  updateCartQuantity,
} from '../../scripts/product-data.js';
import { getProductByPath } from '../../scripts/product-service.js';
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

function parseAmount(value, fallback) {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(String(value).replace(/[^\d.]/g, ''));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function showMessage(block, text, isError = false) {
  const message = block.querySelector('.cart-message');
  if (!message) return;
  message.textContent = text;
  message.hidden = !text;
  message.setAttribute('role', isError ? 'alert' : 'status');
}

function createCartItem(item, product, config) {
  const row = createElement('li', 'cart-item');
  row.dataset.productId = item.id;
  const picture = product.image
    ? createResponsivePicture(product.image, product.name, {
      widths: [160, 240],
      sizes: '120px',
      width: 120,
      height: 120,
    })
    : null;
  const image = picture?.querySelector('img');
  if (image) image.classList.add('cart-item-image');

  const detail = createElement('div', 'cart-item-details');
  const name = createElement('a', 'cart-item-name', product.name || item.id);
  name.href = product.path || `/product?id=${encodeURIComponent(item.id)}`;
  const category = createElement('p', 'cart-item-category', product.category);
  const { price, currency } = product;
  const unitPriceText = price === null || !currency
    ? 'Price unavailable'
    : `${formatPrice(price, currency)} each`;
  const unitPrice = createElement('p', 'cart-item-price', unitPriceText);

  const controls = createElement('div', 'cart-item-controls');
  const quantityLabel = createElement('label', 'cart-quantity-label', 'Quantity');
  const quantity = createElement('input', 'cart-quantity');
  quantity.type = 'number';
  quantity.min = '1';
  quantity.step = '1';
  quantity.value = String(item.quantity);
  quantity.dataset.action = 'quantity';
  quantity.setAttribute('aria-label', `Quantity of ${product.name || item.id}`);
  const decrement = createButton('−', 'decrement', 'cart-quantity-button');
  decrement.setAttribute('aria-label', `Decrease quantity of ${product.name || item.id}`);
  const increment = createButton('+', 'increment', 'cart-quantity-button');
  increment.setAttribute('aria-label', `Increase quantity of ${product.name || item.id}`);
  quantityLabel.append(quantity);
  const quantityControl = createElement('div', 'cart-quantity-control');
  quantityControl.append(decrement, quantityLabel, increment);
  const remove = createButton(config['remove button'] || 'Remove', 'remove', 'cart-remove');
  controls.append(quantityControl, remove);

  const lineTotalText = price === null || !currency
    ? 'Price unavailable'
    : formatPrice(price * item.quantity, currency);
  const lineTotal = createElement('p', 'cart-item-total', lineTotalText);
  lineTotal.setAttribute('aria-label', `Line total ${lineTotalText}`);
  detail.append(name, category, unitPrice, controls);
  row.append(...[picture, detail, lineTotal].filter(Boolean));
  return row;
}

export default async function decorate(block) {
  const config = readBlockConfig(block);
  const freeShippingThreshold = parseAmount(
    config['free shipping threshold'],
    DEFAULT_FREE_SHIPPING_THRESHOLD,
  );
  const shippingFee = parseAmount(config['shipping fee'], DEFAULT_SHIPPING_FEE);
  const layout = createElement('div', 'cart-layout');
  const title = createElement('h1', 'cart-heading', config.heading || 'Your Cart');
  const itemsSection = createElement('section', 'cart-items-section');
  itemsSection.setAttribute('aria-label', 'Cart items');
  const itemsHeading = createElement(
    'h2',
    'cart-items-heading',
    config['cart items heading'] || 'Cart Items',
  );
  const itemsList = createElement('ul', 'cart-items');
  const emptyState = createElement('div', 'cart-empty');
  emptyState.hidden = true;
  const emptyHeading = config['empty heading']
    || config['empty cart heading']
    || config['empty cart message']
    || 'Your cart is empty';
  const emptyDescription = config['empty message']
    || (config['empty cart message'] ? '' : 'Add something you love to get started.');
  emptyState.append(
    createElement('h2', '', emptyHeading),
  );
  if (emptyDescription) emptyState.append(createElement('p', '', emptyDescription));
  const continueLink = createElement(
    'a',
    'cart-continue-shopping',
    config['continue shopping'] || config['continue shopping label'] || 'Continue Shopping',
  );
  continueLink.href = config['continue shopping link'] || '/products';
  emptyState.append(continueLink);
  const summary = createElement('aside', 'cart-summary');
  summary.setAttribute('aria-labelledby', 'cart-summary-heading');
  const summaryHeading = createElement(
    'h2',
    '',
    config['order summary heading'] || config['summary heading'] || 'Order Summary',
  );
  summaryHeading.id = 'cart-summary-heading';
  const subtotalRow = createElement('div', 'cart-summary-row');
  subtotalRow.append(
    createElement('span', '', config['subtotal label'] || 'Subtotal'),
    createElement('strong', 'cart-subtotal'),
  );
  const shippingRow = createElement('div', 'cart-summary-row');
  shippingRow.append(
    createElement('span', '', config['shipping label'] || 'Shipping'),
    createElement('strong', 'cart-shipping'),
  );
  const totalRow = createElement('div', 'cart-summary-total');
  totalRow.append(
    createElement('span', '', config['total label'] || 'Total'),
    createElement('strong', 'cart-total'),
  );
  const shippingMessage = createElement('p', 'cart-shipping-message');
  const checkout = createButton(
    config['checkout button'] || config['checkout button label'] || 'Proceed to Checkout',
    'checkout',
    'cart-checkout',
  );
  summary.append(summaryHeading, subtotalRow, shippingRow, shippingMessage, totalRow, checkout);
  itemsSection.append(itemsHeading, itemsList, emptyState);
  layout.append(title, itemsSection, summary);

  const message = createElement('p', 'cart-message');
  message.hidden = true;
  message.setAttribute('role', 'status');
  block.replaceChildren(layout, message);

  let latestProducts = new Map();
  let savedItems = [];

  const render = () => {
    try {
      savedItems = getCart();
    } catch (error) {
      showMessage(block, error.message || 'The saved cart could not be read.', true);
      return;
    }

    const activeItems = savedItems.map((item) => ({
      item,
      product: latestProducts.get(item.id) || item.product,
    })).filter(({ product }) => (
      product && (product.name || product.id)
    ));
    itemsList.replaceChildren(
      ...activeItems.map(({ item, product }) => createCartItem(item, product, config)),
    );
    const isEmpty = activeItems.length === 0;
    itemsHeading.hidden = isEmpty;
    emptyState.hidden = !isEmpty;
    itemsList.hidden = isEmpty;
    summary.hidden = isEmpty;
    if (isEmpty) return;

    const currencies = new Set(activeItems.map(({ product }) => product.currency).filter(Boolean));
    const hasUnavailablePricing = activeItems.some(({ product }) => (
      product.price === null || !product.currency
    ));
    const canCheckout = !hasUnavailablePricing && currencies.size === 1;
    checkout.disabled = !canCheckout;
    if (!canCheckout) {
      subtotalRow.querySelector('strong').textContent = 'Unavailable';
      shippingRow.querySelector('strong').textContent = 'Unavailable';
      totalRow.querySelector('strong').textContent = 'Unavailable';
      shippingMessage.textContent = currencies.size > 1
        ? 'Products in different currencies cannot be checked out together.'
        : 'Product price or currency is missing from the index. Update metadata and reindex before checkout.';
      showMessage(block, shippingMessage.textContent, true);
      return;
    }

    const [{ product: { currency } }] = activeItems;
    const subtotal = activeItems.reduce(({ total }, { item, product }) => (
      { total: total + product.price * item.quantity }
    ), { total: 0 }).total;
    const shipping = subtotal >= freeShippingThreshold ? 0 : shippingFee;
    subtotalRow.querySelector('strong').textContent = formatPrice(subtotal, currency);
    shippingRow.querySelector('strong').textContent = shipping === 0
      ? config['free shipping label'] || 'Free'
      : formatPrice(shipping, currency);
    totalRow.querySelector('strong').textContent = formatPrice(subtotal + shipping, currency);
    shippingMessage.textContent = shipping === 0
      ? 'You qualify for free shipping.'
      : `Free shipping on orders of ${formatPrice(freeShippingThreshold, currency)} or more.`;
    showMessage(block, '');
  };

  try {
    const cartItems = getCart();
    const productEntries = await Promise.all(cartItems.map(async (item) => {
      const product = await getProductByPath(item.id);
      return [item.id, product || item.product];
    }));
    latestProducts = new Map(productEntries);
    render();
  } catch (error) {
    showMessage(block, error.message || 'Cart product details could not be loaded.', true);
    render();
  }

  block.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button || !block.contains(button)) return;
    const row = button.closest('.cart-item');
    const id = row?.dataset.productId;
    if (button.dataset.action === 'checkout') {
      const checkoutUrl = new URL('/check-out', window.location.origin);
      checkoutUrl.searchParams.set('freeShippingThreshold', String(freeShippingThreshold));
      checkoutUrl.searchParams.set('shippingFee', String(shippingFee));
      window.location.assign(checkoutUrl.href);
      return;
    }
    if (!id) return;
    const current = savedItems.find((item) => item.id === id);
    if (!current) return;
    try {
      if (button.dataset.action === 'remove') {
        removeFromCart(id);
        showMessage(block, 'Item removed from your cart.');
      } else if (button.dataset.action === 'increment') {
        updateCartQuantity(id, current.quantity + 1);
      } else if (button.dataset.action === 'decrement') {
        updateCartQuantity(id, Math.max(1, current.quantity - 1));
      }
    } catch (error) {
      showMessage(block, error.message || 'Your cart could not be updated.', true);
    }
  });

  block.addEventListener('change', (event) => {
    if (!event.target.matches('.cart-quantity')) return;
    const id = event.target.closest('.cart-item')?.dataset.productId;
    const quantity = Math.floor(Number(event.target.value));
    if (!id || !Number.isFinite(quantity) || quantity < 1) {
      render();
      showMessage(block, 'Quantity must be at least one.', true);
      return;
    }
    try {
      updateCartQuantity(id, quantity);
    } catch (error) {
      showMessage(block, error.message || 'Your cart could not be updated.', true);
    }
  });

  window.addEventListener('techstore:cart-updated', render);
  window.addEventListener('storage', (event) => {
    if (event.key === 'techstore-cart') render();
  });
  render();
}
