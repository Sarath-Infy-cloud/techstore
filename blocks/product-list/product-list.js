import {
  addToCart,
  formatPrice,
  getDataSource,
  getProducts,
  readBlockConfig,
} from '../../scripts/product-data.js';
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

function productCard(product, addLabel) {
  const item = createElement('li', 'product-list-item');
  const card = createElement('article', 'product-list-card');
  const link = createElement('a', 'product-list-product-link');
  link.href = `/product?id=${encodeURIComponent(product.id)}`;

  const media = createElement('div', 'product-list-media');
  if (product.image) {
    const picture = createResponsivePicture(product.image, product.name, {
      widths: [320, 480, 640],
      sizes: '(min-width: 1200px) 23vw, (min-width: 700px) 30vw, 46vw',
      width: 800,
      height: 800,
    });
    picture.querySelector('img').classList.add('product-list-image');
    media.append(picture);
  }
  if (product.discount > 0) {
    media.append(createElement('span', 'product-list-discount', `${product.discount}% off`));
  }
  link.append(media);

  const content = createElement('div', 'product-list-card-content');
  const nameLink = createElement('a', 'product-list-name', product.name);
  nameLink.href = `/product?id=${encodeURIComponent(product.id)}`;
  const category = createElement('p', 'product-list-category', product.category);
  const rating = createElement('p', 'product-list-rating', `★ ${product.rating.toFixed(1)} / 5`);
  rating.setAttribute('aria-label', `Rated ${product.rating.toFixed(1)} out of 5`);
  const prices = createElement('div', 'product-list-prices');
  prices.append(createElement('span', 'product-list-sale-price', formatPrice(product.discountedPrice)));
  if (product.originalPrice > product.discountedPrice) {
    const original = createElement('del', 'product-list-original-price', formatPrice(product.originalPrice));
    prices.append(original);
  }
  const addButton = createButton(addLabel, 'add', 'product-list-add');
  addButton.dataset.productId = product.id;

  content.append(nameLink, category, rating, prices, addButton);
  card.append(link, content);
  item.append(card);
  return item;
}

function showNotice(root, text, isError = false) {
  const notice = root.querySelector('.product-list-notice');
  notice.textContent = text;
  notice.hidden = !text;
  notice.setAttribute('role', isError ? 'alert' : 'status');
}

function normalizePageSize(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 8;
}

function getQueryCategories(value, availableCategories) {
  const requested = value.trim().toLowerCase();
  if (!requested) return [];
  const matches = availableCategories.filter((category) => {
    const normalized = category.toLowerCase();
    if (requested === 'audio') return normalized === 'headphones' || normalized === 'audio';
    if (requested === 'accessories') return normalized.startsWith('accessories');
    return normalized === requested;
  });
  return matches.length ? matches : [requested];
}

export default async function decorate(block) {
  const config = readBlockConfig(block);
  const source = getDataSource(config);
  const pageSize = normalizePageSize(config['products per page']);
  const title = config.heading || 'All Products';
  const description = config.description || '';
  const filterHeading = config['filter heading'] || 'Filters';
  const categoryLabel = config['category label'] || 'Category';
  const priceLabel = config['price label'] || 'Price range';
  const sortLabel = config['sort label'] || 'Sort by';
  const addLabel = config['button label'] || 'Add to Cart';
  const emptyMessage = config['empty message'] || 'No products found';
  const searchTerm = (new URLSearchParams(window.location.search).get('search') || '')
    .trim()
    .toLowerCase();

  const layout = createElement('section', 'product-list-layout');
  const heading = createElement('h1', 'product-list-heading', title);
  const intro = createElement('p', 'product-list-description', description);
  intro.hidden = !description;

  const sidebar = createElement('aside', 'product-list-sidebar');
  const filtersHeading = createElement('h2', 'product-list-sidebar-heading', filterHeading);
  const categoryTitle = createElement('h3', 'product-list-filter-title', categoryLabel);
  const categories = createElement('fieldset', 'product-list-categories');
  const categoriesLegend = createElement('legend', 'visually-hidden', categoryLabel);
  categories.append(categoriesLegend);

  const priceTitle = createElement('h3', 'product-list-filter-title', priceLabel);
  const priceFilters = createElement('div', 'product-list-price-filter');
  const minimumInput = createElement('input', 'product-list-price-input');
  minimumInput.type = 'number';
  minimumInput.min = '0';
  minimumInput.setAttribute('aria-label', 'Minimum price');
  const maximumInput = createElement('input', 'product-list-price-input');
  maximumInput.type = 'number';
  maximumInput.min = '0';
  maximumInput.setAttribute('aria-label', 'Maximum price');
  const priceInputs = createElement('div', 'product-list-price-inputs');
  priceInputs.append(minimumInput, maximumInput);

  const applyButton = createButton('Apply filters', 'apply-filters', 'product-list-filter-button');
  const resetButton = createButton(
    'Reset',
    'reset-filters',
    'product-list-reset-button',
  );
  const filterActions = createElement('div', 'product-list-filter-actions');
  filterActions.append(applyButton, resetButton);
  priceFilters.append(priceInputs);
  sidebar.append(
    filtersHeading,
    categoryTitle,
    categories,
    priceTitle,
    priceFilters,
    filterActions,
  );

  const results = createElement('div', 'product-list-results');
  const toolbar = createElement('div', 'product-list-toolbar');
  const resultCount = createElement('p', 'product-list-result-count');
  const sortControl = createElement('label', 'product-list-sort');
  const sortText = createElement('span', '', sortLabel);
  const sort = createElement('select', 'product-list-sort-select');
  sort.setAttribute('aria-label', sortLabel);
  [
    ['featured', 'Featured'],
    ['price-low', 'Price: Low to High'],
    ['price-high', 'Price: High to Low'],
    ['rating', 'Customer Rating'],
  ].forEach(([value, label]) => {
    const option = createElement('option', '', label);
    option.value = value;
    sort.append(option);
  });
  sortControl.append(sortText, sort);
  toolbar.append(resultCount, sortControl);

  const notice = createElement('p', 'product-list-notice');
  notice.hidden = true;
  const grid = createElement('ul', 'product-list-grid');
  const emptyState = createElement('p', 'product-list-empty', emptyMessage);
  emptyState.hidden = true;
  const pagination = createElement('nav', 'product-list-pagination');
  pagination.setAttribute('aria-label', 'Product pages');
  const paginationStatus = createElement('span', 'product-list-page-status');
  const previous = createButton('Previous', 'previous-page', 'product-list-page-button');
  const next = createButton('Next', 'next-page', 'product-list-page-button');
  pagination.append(previous, paginationStatus, next);
  results.append(toolbar, notice, grid, emptyState, pagination);
  layout.append(heading, intro, sidebar, results);
  block.replaceChildren(layout);

  let allProducts;
  let currentPage = 1;
  let activeCategories = new Set();
  let pendingCategories = new Set();
  let appliedMinimum = 0;
  let appliedMaximum = Infinity;

  const render = () => {
    const filtered = allProducts.filter((product) => (
      (!searchTerm || [
        product.name,
        product.category,
        product.description,
        ...product.specifications,
      ].join(' ').toLowerCase().includes(searchTerm))
      && (!activeCategories.size || activeCategories.has(product.category))
      && product.discountedPrice >= appliedMinimum
      && product.discountedPrice <= appliedMaximum
    ));
    const ordered = [...filtered];
    if (sort.value === 'price-low') ordered.sort((a, b) => a.discountedPrice - b.discountedPrice);
    if (sort.value === 'price-high') ordered.sort((a, b) => b.discountedPrice - a.discountedPrice);
    if (sort.value === 'rating') ordered.sort((a, b) => b.rating - a.rating);

    const pageCount = Math.max(1, Math.ceil(ordered.length / pageSize));
    currentPage = Math.min(currentPage, pageCount);
    const start = (currentPage - 1) * pageSize;
    grid.replaceChildren(...ordered.slice(start, start + pageSize)
      .map((product) => productCard(product, addLabel)));
    const countLabel = `${ordered.length} ${ordered.length === 1 ? 'product' : 'products'}`;
    resultCount.textContent = searchTerm ? `${countLabel} for "${searchTerm}"` : countLabel;
    emptyState.hidden = ordered.length > 0;
    pagination.hidden = ordered.length <= pageSize;
    paginationStatus.textContent = `Page ${currentPage} of ${pageCount}`;
    previous.disabled = currentPage === 1;
    next.disabled = currentPage === pageCount;
  };

  try {
    allProducts = await getProducts(source);
    const categoryNames = [
      ...new Set(allProducts.map((product) => product.category).filter(Boolean)),
    ]
      .sort((a, b) => a.localeCompare(b));
    const queryCategory = new URLSearchParams(window.location.search).get('category') || '';
    activeCategories = new Set(getQueryCategories(queryCategory, categoryNames));
    pendingCategories = new Set(activeCategories);
    categoryNames.forEach((category, index) => {
      const label = createElement('label', 'product-list-category-option');
      const checkbox = createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = category;
      checkbox.id = `product-list-category-${index}`;
      checkbox.checked = activeCategories.has(category);
      const text = createElement('span', '', category);
      label.append(checkbox, text);
      categories.append(label);
    });

    const prices = allProducts
      .map((product) => product.discountedPrice)
      .filter((price) => price > 0);
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const maxPrice = prices.length ? Math.max(...prices) : 0;
    minimumInput.value = String(minPrice);
    maximumInput.value = String(maxPrice);
    minimumInput.dataset.default = String(minPrice);
    maximumInput.dataset.default = String(maxPrice);
    render();
  } catch (error) {
    showNotice(block, error.message || 'Products could not be loaded.', true);
    return;
  }

  block.addEventListener('change', (event) => {
    if (event.target === sort) {
      currentPage = 1;
      render();
    }
    if (event.target.matches('.product-list-categories input')) {
      pendingCategories = new Set(
        [...categories.querySelectorAll('input:checked')].map((input) => input.value),
      );
    }
  });

  block.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button || !block.contains(button)) return;
    if (button.dataset.action === 'apply-filters') {
      const min = Number(minimumInput.value);
      const max = Number(maximumInput.value);
      if (minimumInput.value && maximumInput.value && min > max) {
        showNotice(block, 'Minimum price must not exceed maximum price.', true);
        minimumInput.focus();
        return;
      }
      activeCategories = new Set(pendingCategories);
      appliedMinimum = minimumInput.value ? min : 0;
      appliedMaximum = maximumInput.value ? max : Infinity;
      currentPage = 1;
      showNotice(block, '');
      render();
    } else if (button.dataset.action === 'reset-filters') {
      categories.querySelectorAll('input').forEach((input) => { input.checked = false; });
      activeCategories.clear();
      pendingCategories.clear();
      minimumInput.value = minimumInput.dataset.default;
      maximumInput.value = maximumInput.dataset.default;
      appliedMinimum = Number(minimumInput.dataset.default) || 0;
      appliedMaximum = Number(maximumInput.dataset.default) || Infinity;
      sort.value = 'featured';
      currentPage = 1;
      showNotice(block, '');
      render();
    } else if (button.dataset.action === 'previous-page') {
      currentPage -= 1;
      render();
    } else if (button.dataset.action === 'next-page') {
      currentPage += 1;
      render();
    } else if (button.dataset.action === 'add') {
      const product = allProducts.find((item) => item.id === button.dataset.productId);
      if (!product) return;
      try {
        addToCart(product);
        showNotice(block, `${product.name} added to cart.`);
      } catch (error) {
        showNotice(block, error.message || 'This product could not be added to your cart.', true);
      }
    }
  });
}
