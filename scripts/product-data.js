const CART_STORAGE_KEY = 'techstore-cart';
const WISHLIST_STORAGE_KEY = 'techstore-wishlist';
const ORDERS_STORAGE_KEY = 'techstore-orders';
const PROFILE_STORAGE_KEY = 'techstore-profile';
export const DEFAULT_FREE_SHIPPING_THRESHOLD = 50000;
export const DEFAULT_SHIPPING_FEE = 499;
const productCache = new Map();

function firstValue(record, names) {
  const key = Object.keys(record).find((candidate) => names.includes(candidate.toLowerCase()));
  return key ? record[key] : '';
}

function asText(value) {
  return Array.isArray(value) ? value.join(', ') : String(value ?? '').trim();
}

function asPrice(value) {
  const parsed = Number(asText(value).replace(/[^\d.]/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

function imageUrl(value) {
  const source = asText(value);
  if (!source) return '';
  try {
    const url = new URL(source, window.location.origin);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch (error) {
    return '';
  }
}

function parseReviews(value) {
  if (Array.isArray(value)) {
    return value.map((review) => (typeof review === 'string'
      ? { text: review, rating: null }
      : { text: asText(review.text || review.review), rating: Number(review.rating) || null }))
      .filter((review) => review.text);
  }
  return asText(value).split(/\s*;\s*/).filter(Boolean).map((review) => {
    const ratingMatch = review.match(/\((\d(?:\.\d)?)\s*\/\s*5\)\s*$/);
    return {
      text: review.replace(/\s*\(\d(?:\.\d)?\s*\/\s*5\)\s*$/, '').trim(),
      rating: ratingMatch ? Number(ratingMatch[1]) : null,
    };
  });
}

export function normalizeProduct(record) {
  const item = record && typeof record === 'object' ? record : {};
  const fields = Object.fromEntries(
    Object.entries(item).map(([key, value]) => [key.toLowerCase(), value]),
  );
  const id = asText(firstValue(fields, ['product id', 'id', 'productid', 'sku']));
  const name = asText(firstValue(fields, ['product name', 'productname', 'name', 'title']));
  const category = asText(firstValue(fields, ['category', 'product category']));
  const originalPrice = asPrice(firstValue(fields, [
    'actual price - mrp (₹)', 'original price', 'originalprice', 'mrp', 'price',
  ]));
  const discountedPrice = asPrice(firstValue(fields, [
    'discounted price (₹)', 'discounted price', 'discountedprice', 'sale price', 'saleprice',
  ])) || originalPrice;
  const discountValue = asText(firstValue(fields, ['discount %', 'discount', 'discount percentage']));
  let discount = Number(discountValue.replace(/[^\d.]/g, ''));
  if (!discount && originalPrice > discountedPrice && originalPrice) {
    discount = Math.round(((originalPrice - discountedPrice) / originalPrice) * 100);
  }
  const rawImages = firstValue(fields, [
    'images', 'product images', 'image urls', 'image file (webp)', 'image', 'image url',
  ]);
  const images = (Array.isArray(rawImages) ? rawImages : asText(rawImages).split(/\s*[|,]\s*/))
    .map(imageUrl).filter(Boolean);
  const rawSpecifications = firstValue(fields, ['key specifications', 'specifications', 'specs']);
  const specifications = Array.isArray(rawSpecifications)
    ? rawSpecifications.map(asText).filter(Boolean)
    : asText(rawSpecifications).split(/\s*\|\s*/).filter(Boolean);
  const rawHighlights = firstValue(fields, ['product highlights', 'highlights']);
  const highlights = Array.isArray(rawHighlights)
    ? rawHighlights.map(asText).filter(Boolean)
    : asText(rawHighlights).split(/\s*[|;]\s*/).filter(Boolean);
  const rawStock = firstValue(fields, ['stock availability', 'availability', 'stock']);
  const numericStock = Number(asText(rawStock).replace(/[^\d.-]/g, ''));
  let availability = asText(rawStock);
  if (Number.isFinite(numericStock) && rawStock !== '') {
    availability = numericStock > 0 ? 'In stock' : 'Out of stock';
  }

  return {
    id,
    name,
    category,
    rating: Number(asText(firstValue(fields, ['rating (out of 5)', 'rating']))) || 0,
    originalPrice,
    discountedPrice,
    discount,
    description: asText(firstValue(fields, ['product description', 'description'])),
    specifications,
    highlights: highlights.length ? highlights : specifications.slice(0, 4),
    reviews: parseReviews(firstValue(fields, ['customer reviews', 'reviews'])),
    images,
    image: images[0] || '',
    stock: Number.isFinite(numericStock) && rawStock !== '' ? numericStock : null,
    availability,
  };
}

export function readBlockConfig(block, defaults = {}) {
  const config = { ...defaults };
  const rows = [...block.querySelectorAll('div')].filter((row) => row.children.length === 2);
  rows.forEach((row) => {
    const [labelCell, valueCell] = row.children;
    const label = labelCell.textContent.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!label) return;
    const link = valueCell.querySelector('a[href]');
    config[label] = link ? link.getAttribute('href') : valueCell.textContent.trim();
  });
  return config;
}

export function getDataSource(config = {}) {
  const source = config['data source'] || config.datasource || '/data/products.json';
  try {
    const url = new URL(source, window.location.href);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '/data/products.json';
  } catch (error) {
    return '/data/products.json';
  }
}

export async function getProducts(source = '/data/products.json') {
  const url = new URL(source, window.location.href).href;
  if (!productCache.has(url)) {
    const request = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error(`Product data request failed (${response.status}).`);
      const payload = await response.json();
      const records = Array.isArray(payload) ? payload : payload.data;
      if (!Array.isArray(records)) throw new Error('Product data response has no product list.');
      return records.map(normalizeProduct).filter((product) => product.id && product.name);
    }).catch((error) => {
      productCache.delete(url);
      throw error;
    });
    productCache.set(url, request);
  }
  return productCache.get(url);
}

export async function getProductById(id, source = '/data/products.json') {
  if (!id) return null;
  const products = await getProducts(source);
  return products.find((product) => product.id === id) || null;
}

function readStorage(key, fallback) {
  const value = window.localStorage.getItem(key);
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch (error) {
    throw new Error(`Saved ${key} data is invalid.`);
  }
}

export function getCart() {
  const cart = readStorage(CART_STORAGE_KEY, []);
  if (!Array.isArray(cart)) throw new Error('Saved cart data is invalid.');
  return cart.filter((item) => item && typeof item.id === 'string' && Number(item.quantity) > 0)
    .map((item) => ({
      id: item.id,
      quantity: Math.max(1, Math.floor(Number(item.quantity))),
      product: normalizeProduct(item.product || {}),
    }));
}

export function getCartCount() {
  return getCart().reduce((total, item) => total + item.quantity, 0);
}

export function getOrders() {
  const orders = readStorage(ORDERS_STORAGE_KEY, []);
  if (!Array.isArray(orders) || orders.some((order) => (
    !order
    || typeof order.id !== 'string'
    || !Array.isArray(order.items)
  ))) {
    throw new Error('Saved order history is invalid.');
  }
  return [...orders].sort((first, second) => (
    Date.parse(second.createdAt) - Date.parse(first.createdAt)
  ));
}

export function saveOrder(order) {
  if (!order || !Array.isArray(order.items) || !order.items.length) {
    throw new Error('An order must include at least one item.');
  }

  const orders = getOrders();
  const savedOrder = {
    ...order,
    id: `TS-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    createdAt: new Date().toISOString(),
  };
  window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify([savedOrder, ...orders]));
  window.dispatchEvent(new CustomEvent('techstore:orders-updated', {
    detail: { order: savedOrder },
  }));
  return savedOrder;
}

export function getCustomerProfile() {
  const profile = readStorage(PROFILE_STORAGE_KEY, null);
  if (profile === null) return null;
  if (typeof profile !== 'object' || Array.isArray(profile)) {
    throw new Error('Saved customer profile is invalid.');
  }
  return profile;
}

export function saveCustomerProfile(profile) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
    throw new Error('Customer details are invalid.');
  }
  const savedProfile = Object.fromEntries(
    [
      'firstName',
      'lastName',
      'email',
      'phone',
      'address1',
      'address2',
      'city',
      'state',
      'postalCode',
      'country',
    ].map((key) => [key, String(profile[key] || '').trim()]),
  );
  if ([
    savedProfile.firstName,
    savedProfile.lastName,
    savedProfile.email,
    savedProfile.phone,
    savedProfile.address1,
    savedProfile.city,
    savedProfile.state,
    savedProfile.postalCode,
  ].some((value) => !value)) {
    throw new Error('Complete the required customer and address details.');
  }
  window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(savedProfile));
  return savedProfile;
}

function updateHeaderCartCount(count) {
  const link = document.querySelector('.nav-cart-link');
  const badge = link?.querySelector('.nav-cart-count');
  if (badge) badge.textContent = String(count);
  if (link) link.setAttribute('aria-label', `Cart, ${count} ${count === 1 ? 'item' : 'items'}`);
}

function publishCartUpdate() {
  updateHeaderCartCount(getCartCount());
  window.dispatchEvent(new CustomEvent('techstore:cart-updated', { detail: { cart: getCart() } }));
}

function saveCart(cart) {
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  publishCartUpdate();
  return cart;
}

export function clearCart() {
  return saveCart([]);
}

export function addToCart(product, quantity = 1) {
  const normalized = normalizeProduct(product);
  if (!normalized.id) throw new Error('Cannot add a product without an ID to the cart.');
  const amount = Math.max(1, Math.floor(Number(quantity) || 1));
  const cart = getCart();
  const existing = cart.find((item) => item.id === normalized.id);
  if (existing) {
    existing.quantity += amount;
    existing.product = normalized;
  } else {
    cart.push({ id: normalized.id, quantity: amount, product: normalized });
  }
  saveCart(cart);
  return cart;
}

export function updateCartQuantity(id, quantity) {
  const amount = Math.floor(Number(quantity));
  if (!Number.isFinite(amount) || amount < 1) {
    throw new Error('Cart quantity must be at least one.');
  }
  const cart = getCart();
  const item = cart.find((entry) => entry.id === id);
  if (!item) return cart;
  item.quantity = amount;
  return saveCart(cart);
}

export function removeFromCart(id) {
  return saveCart(getCart().filter((item) => item.id !== id));
}

export function addToWishlist(product) {
  const { id } = normalizeProduct(product);
  if (!id) throw new Error('Cannot save a product without an ID to the wishlist.');
  const wishlist = readStorage(WISHLIST_STORAGE_KEY, []);
  if (!Array.isArray(wishlist)) throw new Error('Saved wishlist data is invalid.');
  if (!wishlist.includes(id)) wishlist.push(id);
  window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
  return wishlist;
}

export function getWishlistCount() {
  const wishlist = readStorage(WISHLIST_STORAGE_KEY, []);
  if (!Array.isArray(wishlist)) throw new Error('Saved wishlist data is invalid.');
  return wishlist.length;
}

export function isWishlisted(id) {
  const wishlist = readStorage(WISHLIST_STORAGE_KEY, []);
  if (!Array.isArray(wishlist)) throw new Error('Saved wishlist data is invalid.');
  return wishlist.includes(id);
}

export function formatPrice(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}
