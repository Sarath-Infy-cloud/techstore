const INDEXES = {
  headphones: '/headphones-index.json',
  accessories: '/accessories-index.json',
  laptops: '/laptops-index.json',
  smartphones: '/smartphones-index.json',
  wearables: '/wearables-index.json',
};

const CATEGORY_LABELS = {
  headphones: 'Headphones',
  accessories: 'Accessories',
  laptops: 'Laptops',
  smartphones: 'Smartphones',
  wearables: 'Wearables',
};

const indexCache = new Map();
const productMetadataCache = new Map();

function asText(value) {
  return Array.isArray(value) ? value.join(', ').trim() : String(value ?? '').trim();
}

function normalizePath(value) {
  const path = asText(value);
  if (!path) return '';

  try {
    const url = new URL(path, window.location.origin);
    const normalized = url.pathname.replace(/\/+$/, '');
    return normalized.startsWith('/products/') ? normalized : '';
  } catch (error) {
    return '';
  }
}

function parsePrice(value) {
  const text = asText(value).replace(/,/g, '').replace(/[^\d.-]/g, '');
  if (!text) return null;
  const amount = Number(text);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function imageUrl(value) {
  const image = asText(value);
  if (!image) return '';

  try {
    const url = new URL(image, window.location.origin);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch (error) {
    return '';
  }
}

function getMetaContent(document, selectors) {
  return selectors
    .map((selector) => document.querySelector(selector)?.getAttribute('content')?.trim())
    .find(Boolean) || '';
}

async function fetchProductMetadata(path) {
  const url = new URL(path, window.location.origin);
  if (url.origin !== window.location.origin) {
    throw new Error('Product metadata must be loaded from this site.');
  }
  if (!productMetadataCache.has(url.href)) {
    const request = fetch(url.href, { cache: 'force-cache' })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Product page request failed (${response.status}): ${url.pathname}`);
        }
        const html = await response.text();
        const document = new DOMParser().parseFromString(html, 'text/html');
        const price = getMetaContent(document, [
          'meta[property="product:price:amount"]',
          'meta[name="price"]',
        ]);
        const currency = getMetaContent(document, [
          'meta[property="product:price:currency"]',
          'meta[name="currency"]',
        ]).toUpperCase();
        return {
          price: parsePrice(price),
          currency: /^[A-Z]{3}$/.test(currency) ? currency : '',
          brand: getMetaContent(document, [
            'meta[property="product:brand"]',
            'meta[name="brand"]',
          ]),
          category: getMetaContent(document, [
            'meta[property="product:category"]',
            'meta[name="category"]',
          ]),
          image: imageUrl(getMetaContent(document, [
            'meta[property="product:image"]',
            'meta[property="og:image"]',
            'meta[name="twitter:image"]',
          ])),
          description: getMetaContent(document, [
            'meta[property="og:description"]',
            'meta[name="description"]',
          ]),
        };
      })
      .catch((error) => {
        productMetadataCache.delete(url.href);
        throw error;
      });
    productMetadataCache.set(url.href, request);
  }
  return productMetadataCache.get(url.href);
}

async function resolveProductMetadata(product) {
  const needsMetadata = product.price === null
    || !product.currency
    || !product.brand
    || !product.category
    || !product.image;
  if (!needsMetadata) return product;

  try {
    const metadata = await fetchProductMetadata(product.path);
    const price = product.price ?? metadata.price;
    const image = product.image || metadata.image;
    const resolved = {
      ...product,
      description: product.description || metadata.description,
      image,
      images: image ? [image] : [],
      price,
      originalPrice: product.originalPrice ?? price,
      discountedPrice: product.discountedPrice ?? price,
      currency: product.currency || metadata.currency,
      brand: product.brand || metadata.brand,
      category: product.category || metadata.category,
    };
    return {
      ...resolved,
      metadataUnavailable: resolved.price === null || !resolved.currency
        || !resolved.brand || !resolved.image,
    };
  } catch (error) {
    return {
      ...product,
      metadataUnavailable: true,
      metadataError: error.message,
    };
  }
}

async function resolveProductsMetadata(products) {
  return Promise.all(products.map(resolveProductMetadata));
}

function productName(value) {
  return asText(value).replace(/\s*\|\s*TechStore\s*$/i, '').trim();
}

function normalizeProduct(record, category) {
  const item = record && typeof record === 'object' ? record : {};
  const path = normalizePath(item.path);
  const name = productName(item.title || item.name);
  if (!path || !name) {
    throw new Error(`The ${category} index contains a product without a valid path or title.`);
  }

  const safeImage = imageUrl(item.image);
  const price = parsePrice(item.price);
  const currency = asText(item.currency).toUpperCase();
  return {
    id: path,
    path,
    name,
    title: name,
    description: asText(item.description),
    image: safeImage,
    images: safeImage ? [safeImage] : [],
    price,
    currency: /^[A-Z]{3}$/.test(currency) ? currency : '',
    brand: asText(item.brand),
    category: asText(item.category) || CATEGORY_LABELS[category],
    originalPrice: price,
    discountedPrice: price,
    rating: 0,
    reviews: [],
    specifications: [],
    highlights: [],
    lastModified: Number(item.lastModified) || 0,
  };
}

function getCategorySlug(category) {
  const slug = asText(category).toLowerCase().replace(/[\s_]+/g, '-');
  const aliases = { audio: 'headphones', 'smart-phone': 'smartphones', accessory: 'accessories' };
  const normalized = aliases[slug] || slug;
  if (!Object.prototype.hasOwnProperty.call(INDEXES, normalized)) {
    throw new Error(`Unknown product category "${category}".`);
  }
  return normalized;
}

async function fetchCategoryIndex(category) {
  const url = new URL(INDEXES[category], window.location.origin).href;
  if (!indexCache.has(url)) {
    const request = fetch(url, { cache: 'no-cache' })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Product index request failed (${response.status}): ${url}`);
        }
        const payload = await response.json();
        const records = Array.isArray(payload) ? payload : payload.data;
        if (!Array.isArray(records)) {
          throw new Error(`Product index response has no product list: ${url}`);
        }
        let ignoredRecords = 0;
        const products = [];
        records.forEach((record) => {
          const path = normalizePath(record?.path);
          const pathParts = path.split('/').filter(Boolean);
          if (pathParts.length !== 3 || pathParts[1] !== category) {
            ignoredRecords += 1;
            return;
          }
          products.push(normalizeProduct(record, category));
        });
        if (ignoredRecords) {
          // eslint-disable-next-line no-console
          console.warn(`${category} index contained ${ignoredRecords} non-category record(s); skipped them.`);
        }
        return products;
      })
      .catch((error) => {
        indexCache.delete(url);
        throw error;
      });
    indexCache.set(url, request);
  }
  return indexCache.get(url);
}

export async function getProductCategory(category) {
  const products = await fetchCategoryIndex(getCategorySlug(category));
  return resolveProductsMetadata(products);
}

export async function getAllProducts({ resolveMetadata = false } = {}) {
  const categories = Object.keys(INDEXES);
  const productsByCategory = await Promise.all(categories.map(fetchCategoryIndex));
  const productsByPath = new Map();
  productsByCategory.flat().forEach((product) => {
    if (!productsByPath.has(product.path)) productsByPath.set(product.path, product);
  });
  const products = [...productsByPath.values()];
  return resolveMetadata ? resolveProductsMetadata(products) : products;
}

export async function getProductByPath(path) {
  const target = normalizePath(path);
  if (!target) return null;
  const category = target.split('/')[2];
  if (!Object.prototype.hasOwnProperty.call(INDEXES, category)) return null;
  const products = await fetchCategoryIndex(category);
  const product = products.find((item) => item.path === target);
  return product ? resolveProductMetadata(product) : null;
}

export async function searchProducts(keyword, products) {
  const source = Array.isArray(products)
    ? products
    : await getAllProducts({ resolveMetadata: true });
  const query = asText(keyword).toLocaleLowerCase();
  if (!query) return [...source];
  return source.filter((product) => [
    product.name,
    product.description,
    product.brand,
    product.category,
  ].join(' ').toLocaleLowerCase().includes(query));
}

function applyProductFilters(products, filters) {
  const categories = filters.categories || filters.category || [];
  const selectedCategories = new Set(
    (Array.isArray(categories) ? categories : [categories])
      .map((category) => asText(category).toLocaleLowerCase())
      .filter(Boolean),
  );
  const keyword = asText(filters.keyword).toLocaleLowerCase();
  const minimum = filters.minPrice !== undefined && filters.minPrice !== null
    && filters.minPrice !== '' && Number.isFinite(Number(filters.minPrice))
    ? Number(filters.minPrice)
    : null;
  const maximum = filters.maxPrice !== undefined && filters.maxPrice !== null
    && filters.maxPrice !== '' && Number.isFinite(Number(filters.maxPrice))
    ? Number(filters.maxPrice)
    : null;

  return products.filter((product) => {
    const searchableText = [
      product.name,
      product.description,
      product.brand,
      product.category,
    ].join(' ').toLocaleLowerCase();
    const { price } = product;
    return (!keyword || searchableText.includes(keyword))
      && (!selectedCategories.size
        || selectedCategories.has(asText(product.category).toLocaleLowerCase()))
      && (minimum === null || (price !== null && price >= minimum))
      && (maximum === null || (price !== null && price <= maximum));
  });
}

export function filterProducts(filters, products) {
  const criteria = filters || {};
  if (Array.isArray(products)) return applyProductFilters(products, criteria);
  return getAllProducts({ resolveMetadata: true })
    .then((allProducts) => applyProductFilters(allProducts, criteria));
}

function applyProductSort(products, sortBy) {
  const sorted = [...products];
  let priceSort = 0;
  if (sortBy === 'price-low' || sortBy === 'price-asc') priceSort = 1;
  if (sortBy === 'price-high' || sortBy === 'price-desc') priceSort = -1;

  if (priceSort) {
    sorted.sort((first, second) => {
      if (first.price === null) return second.price === null ? 0 : 1;
      if (second.price === null) return -1;
      return (first.price - second.price) * priceSort;
    });
  } else if (sortBy === 'name' || sortBy === 'title') {
    sorted.sort((first, second) => first.name.localeCompare(second.name));
  } else if (sortBy === 'featured') {
    sorted.sort((first, second) => second.lastModified - first.lastModified);
  } else {
    throw new Error(`Unknown product sort order "${sortBy}".`);
  }
  return sorted;
}

export function sortProducts(sortBy, products) {
  const order = sortBy || 'featured';
  if (Array.isArray(products)) return applyProductSort(products, order);
  return getAllProducts({ resolveMetadata: true })
    .then((allProducts) => applyProductSort(allProducts, order));
}

export function paginateProducts(products, page = 1, limit = 8) {
  if (!Array.isArray(products)) throw new Error('Products must be provided as a list.');
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1) {
    throw new Error('Page and limit must be positive integers.');
  }
  const totalItems = products.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * limit;
  return {
    products: products.slice(start, start + limit),
    page: currentPage,
    limit,
    totalItems,
    totalPages,
  };
}

export function formatProductPrice(value, currency) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return 'Price unavailable';
  }
  const code = asText(currency).toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) return 'Currency unavailable';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: code,
    maximumFractionDigits: 2,
  }).format(Number(value));
}
