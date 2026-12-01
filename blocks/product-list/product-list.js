import createProductCard from '../../scripts/product-card.js';
import {
  filterProducts,
  getAllProducts,
  getProductCategory,
  paginateProducts,
  sortProducts,
} from '../../scripts/product-service.js';
import { readBlockConfig } from '../../scripts/product-data.js';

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

function getSelectedCategory(config) {
  const routeCategory = window.location.pathname.match(/^\/products\/([^/]+)\/?$/)?.[1];
  return config.category
    || routeCategory
    || new URLSearchParams(window.location.search).get('category')
    || '';
}

function positivePageSize(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 8;
}

function formatCategory(category) {
  return category
    .replace(/[-_]/g, ' ')
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function optionalNumber(input) {
  if (!input.value.trim()) return null;
  const parsed = Number(input.value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function updateSearchUrl(value) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set('search', value);
  else url.searchParams.delete('search');
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

function showNotice(notice, text, isError = false) {
  notice.textContent = text;
  notice.hidden = !text;
  notice.setAttribute('role', isError ? 'alert' : 'status');
}

export default async function decorate(block) {
  const config = readBlockConfig(block);
  const selectedCategory = getSelectedCategory(config).trim();
  const pageSize = positivePageSize(config['products per page']);
  const requestedSearch = (new URLSearchParams(window.location.search).get('search') || '').trim();
  const categoryHeading = config['category heading']
    || formatCategory(selectedCategory);
  const title = selectedCategory
    ? categoryHeading
    : config.heading || 'All Products';
  const description = config.description || '';

  const layout = createElement('section', 'product-list-layout');
  const heading = createElement('h1', 'product-list-heading', title);
  const intro = createElement('p', 'product-list-description', description);
  intro.hidden = !description;

  const sidebar = createElement('aside', 'product-list-sidebar');
  const filtersHeading = createElement(
    'h2',
    'product-list-sidebar-heading',
    config['filter heading'] || 'Filters',
  );
  const categoryLabel = config['category label'] || 'Category';
  const categoryTitle = createElement('h3', 'product-list-filter-title', categoryLabel);
  const categories = createElement('fieldset', 'product-list-categories');
  categories.append(createElement('legend', 'visually-hidden', categoryLabel));

  const priceTitle = createElement(
    'h3',
    'product-list-filter-title',
    config['price label'] || 'Price range',
  );
  const minimumInput = createElement('input', 'product-list-price-input');
  minimumInput.type = 'number';
  minimumInput.min = '0';
  minimumInput.placeholder = 'Min';
  minimumInput.setAttribute('aria-label', 'Minimum price');
  const maximumInput = createElement('input', 'product-list-price-input');
  maximumInput.type = 'number';
  maximumInput.min = '0';
  maximumInput.placeholder = 'Max';
  maximumInput.setAttribute('aria-label', 'Maximum price');
  const priceInputs = createElement('div', 'product-list-price-inputs');
  priceInputs.append(minimumInput, maximumInput);

  const applyButton = createButton('Apply filters', 'apply-filters', 'product-list-filter-button');
  const resetButton = createButton('Reset', 'reset-filters', 'product-list-reset-button');
  const filterActions = createElement('div', 'product-list-filter-actions');
  filterActions.append(applyButton, resetButton);
  sidebar.append(
    filtersHeading,
    categoryTitle,
    categories,
    priceTitle,
    priceInputs,
    filterActions,
  );

  const results = createElement('div', 'product-list-results');
  const toolbar = createElement('div', 'product-list-toolbar');
  const resultCount = createElement('p', 'product-list-result-count');
  const searchForm = createElement('form', 'product-list-search');
  searchForm.setAttribute('role', 'search');
  const searchInput = createElement('input', 'product-list-search-input');
  searchInput.type = 'search';
  searchInput.name = 'search';
  searchInput.placeholder = 'Search products';
  searchInput.setAttribute('aria-label', 'Search products');
  searchInput.value = requestedSearch;
  const searchButton = createElement('button', 'product-list-search-button', 'Search');
  searchButton.type = 'submit';
  searchForm.append(searchInput, searchButton);

  const sortControl = createElement('label', 'product-list-sort');
  const sortText = createElement('span', '', config['sort label'] || 'Sort by');
  const sort = createElement('select', 'product-list-sort-select');
  sort.setAttribute('aria-label', config['sort label'] || 'Sort by');
  [
    ['featured', 'Featured'],
    ['price-low', 'Price: Low to High'],
    ['price-high', 'Price: High to Low'],
    ['name', 'Name'],
  ].forEach(([value, label]) => {
    const option = createElement('option', '', label);
    option.value = value;
    sort.append(option);
  });
  sortControl.append(sortText, sort);
  toolbar.append(resultCount, searchForm, sortControl);

  const notice = createElement('p', 'product-list-notice');
  notice.hidden = true;
  const grid = createElement('ul', 'product-list-grid');
  const emptyState = createElement(
    'p',
    'product-list-empty',
    config['empty message'] || 'No products found',
  );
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
  let appliedMinimum = null;
  let appliedMaximum = null;

  const render = () => {
    const filtered = filterProducts({
      categories: [...activeCategories],
      minPrice: appliedMinimum,
      maxPrice: appliedMaximum,
      keyword: searchInput.value,
    }, allProducts);
    const ordered = sortProducts(sort.value, filtered);
    const page = paginateProducts(ordered, currentPage, pageSize);
    currentPage = page.page;

    grid.replaceChildren(...page.products.map((product) => {
      const item = createElement('li', 'product-list-item');
      item.append(createProductCard(product, 'product-list'));
      return item;
    }));
    resultCount.textContent = `${page.totalItems} ${
      page.totalItems === 1 ? 'product' : 'products'
    }`;
    emptyState.hidden = page.totalItems > 0;
    pagination.hidden = page.totalItems <= pageSize;
    paginationStatus.textContent = `Page ${page.page} of ${page.totalPages}`;
    previous.disabled = page.page === 1;
    next.disabled = page.page === page.totalPages;
  };

  try {
    allProducts = selectedCategory
      ? await getProductCategory(selectedCategory)
      : await getAllProducts({ resolveMetadata: true });
    const categoryNames = [...new Set(
      allProducts.map((product) => product.category).filter(Boolean),
    )].sort((first, second) => first.localeCompare(second));
    const normalizedCategory = selectedCategory.toLocaleLowerCase();
    categoryNames.forEach((category, index) => {
      const label = createElement('label', 'product-list-category-option');
      const checkbox = createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = category;
      checkbox.id = `product-list-category-${index}`;
      checkbox.checked = Boolean(normalizedCategory)
        && category.toLocaleLowerCase() === normalizedCategory;
      const text = createElement('span', '', category);
      label.append(checkbox, text);
      categories.append(label);
    });
    activeCategories = new Set(
      [...categories.querySelectorAll('input:checked')].map((input) => input.value),
    );
    pendingCategories = new Set(activeCategories);
    render();
    if (allProducts.some((product) => product.metadataUnavailable)) {
      showNotice(
        notice,
        'Some product details are unavailable. Check product metadata and reindex the affected category.',
        true,
      );
    }
  } catch (error) {
    showNotice(notice, error.message || 'Products could not be loaded.', true);
    return;
  }

  searchInput.addEventListener('input', () => {
    currentPage = 1;
    updateSearchUrl(searchInput.value.trim());
    render();
  });
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    updateSearchUrl(searchInput.value.trim());
    currentPage = 1;
    render();
  });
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
      const minimum = optionalNumber(minimumInput);
      const maximum = optionalNumber(maximumInput);
      if (minimumInput.value.trim() && minimum === null) {
        showNotice(notice, 'Enter a valid minimum price.', true);
        minimumInput.focus();
        return;
      }
      if (maximumInput.value.trim() && maximum === null) {
        showNotice(notice, 'Enter a valid maximum price.', true);
        maximumInput.focus();
        return;
      }
      if (minimum !== null && maximum !== null && minimum > maximum) {
        showNotice(notice, 'Minimum price must not exceed maximum price.', true);
        minimumInput.focus();
        return;
      }
      activeCategories = new Set(pendingCategories);
      appliedMinimum = minimum;
      appliedMaximum = maximum;
      currentPage = 1;
      showNotice(notice, '');
      render();
    } else if (button.dataset.action === 'reset-filters') {
      categories.querySelectorAll('input').forEach((input) => { input.checked = false; });
      activeCategories.clear();
      pendingCategories.clear();
      minimumInput.value = '';
      maximumInput.value = '';
      appliedMinimum = null;
      appliedMaximum = null;
      sort.value = 'featured';
      currentPage = 1;
      showNotice(notice, '');
      render();
    } else if (button.dataset.action === 'previous-page') {
      currentPage = Math.max(1, currentPage - 1);
      render();
    } else if (button.dataset.action === 'next-page') {
      currentPage += 1;
      render();
    }
  });
}
