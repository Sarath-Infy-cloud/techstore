import { addToCart, formatPrice, getProducts } from '../../scripts/product-data.js';
import createResponsivePicture from '../../scripts/optimized-image.js';

function decorateFeatureColumns(block) {
  if (block.children.length !== 1) return;

  const row = block.firstElementChild;
  const cards = [...row.children];
  if (cards.length !== 4 || !cards.every((card) => card.querySelector('picture img, img')
    && card.querySelector('h1, h2, h3, h4, h5, h6')
    && card.querySelector('p'))) return;

  row.classList.add('columns-feature-list');

  cards.forEach((card) => {
    card.classList.add('columns-feature-item');

    const heading = card.querySelector('h1, h2, h3, h4, h5, h6');
    const icon = card.querySelector('.icon, picture, svg, img');

    if (icon) {
      icon.classList.add('columns-feature-icon');
      const iconParagraph = icon.closest('p');
      if (iconParagraph && card.contains(iconParagraph)) {
        iconParagraph.classList.add('columns-feature-icon-wrapper');
      } else {
        const iconWrapper = document.createElement('span');
        iconWrapper.className = 'columns-feature-icon-wrapper';
        const iconHeading = icon.closest('h1, h2, h3, h4, h5, h6');
        if (iconHeading) iconHeading.before(iconWrapper);
        else icon.before(iconWrapper);
        iconWrapper.append(icon);
      }
      const iconImage = icon.matches('img') ? icon : icon.querySelector('img');
      if (iconImage) {
        const source = iconImage.getAttribute('src') || iconImage.src;
        const picture = createResponsivePicture(source, iconImage.alt, {
          widths: [64, 96],
          sizes: '40px',
          width: 96,
          height: 96,
        });
        picture.classList.add('columns-feature-icon');
        icon.replaceWith(picture);
      }
    }

    if (heading) heading.classList.add('columns-feature-title');

    card.querySelectorAll('p').forEach((description) => {
      if (!description.classList.contains('columns-feature-icon-wrapper')) {
        description.classList.add('columns-feature-description');
      }
    });
  });
}

function addSectionHeader(row) {
  const content = row.firstElementChild;
  if (!content) return;

  const existingHeading = content.querySelector('h1, h2, h3, h4, h5, h6');
  const existingLink = content.querySelector('a[href]');
  const headingText = existingHeading
    ? existingHeading.textContent.trim()
    : content.textContent.trim().replace(/\s*view\s*all\s*$/i, '').trim();
  if (!headingText) return;

  const heading = existingHeading || document.createElement('h2');
  if (!existingHeading) heading.textContent = headingText;
  heading.classList.add('columns-section-title');

  const link = existingLink || document.createElement('a');
  if (!existingLink) {
    link.href = '/products';
    link.textContent = 'View All';
  }
  link.classList.add('columns-section-view-all');
  content.replaceChildren(heading, link);
}

function decorateCategoryColumns(block) {
  const rows = [...block.children];
  if (rows.length !== 2 || rows[0].children.length !== 1) return;

  const cards = [...rows[1].children];
  const isCategoryGrid = cards.length === 5 && cards.every((card) => (
    card.querySelector('picture img, img')
    && !card.querySelector('a, h1, h2, h3, h4, h5, h6')
  ));
  if (!isCategoryGrid) return;

  block.classList.add('columns-category-cards');
  rows[0].classList.add('columns-category-header');
  rows[1].classList.add('columns-category-list');
  rows[1].setAttribute('role', 'list');
  addSectionHeader(rows[0]);

  cards.forEach((card) => {
    card.classList.add('columns-category-card');
    card.setAttribute('role', 'listitem');
    const category = card.textContent.trim();
    const link = document.createElement('a');
    link.className = 'columns-category-link';
    link.href = `/products?category=${encodeURIComponent(category.toLowerCase())}`;
    link.setAttribute('aria-label', `Shop ${category}`);
    while (card.firstChild) link.append(card.firstChild);
    card.append(link);
    card.querySelectorAll('img').forEach((image) => {
      const imageElement = image.closest('picture') || image;
      const picture = createResponsivePicture(
        image.getAttribute('src') || image.src,
        image.alt,
        {
          widths: [160, 240],
          sizes: '80px',
          width: 160,
          height: 160,
        },
      );
      picture.className = imageElement.className;
      picture.classList.add('columns-category-image');
      imageElement.replaceWith(picture);
    });
  });
}

function createTrendingCard(product) {
  const card = document.createElement('article');
  card.className = 'columns-trending-card';
  card.setAttribute('role', 'listitem');

  const productUrl = `/product?id=${encodeURIComponent(product.id)}`;
  const imageWrapper = document.createElement('div');
  imageWrapper.className = 'columns-trending-image-wrapper';
  const imageLink = document.createElement('a');
  imageLink.href = productUrl;
  imageLink.setAttribute('aria-label', `View ${product.name}`);
  const picture = createResponsivePicture(product.image, product.name, {
    widths: [320, 480, 640],
    sizes: '(min-width: 1200px) 25vw, 50vw',
    width: 640,
    height: 640,
  });
  picture.classList.add('columns-trending-image');
  picture.querySelector('img').classList.add('columns-trending-image');
  imageLink.append(picture);
  imageWrapper.append(imageLink);

  const name = document.createElement('a');
  name.className = 'columns-trending-name';
  name.href = productUrl;
  name.textContent = product.name;
  const price = document.createElement('p');
  price.className = 'columns-trending-price';
  price.append(document.createTextNode(formatPrice(product.discountedPrice)));
  if (product.originalPrice > product.discountedPrice) {
    const originalPrice = document.createElement('del');
    originalPrice.className = 'columns-trending-original-price';
    originalPrice.textContent = formatPrice(product.originalPrice);
    price.append(' ', originalPrice);
  }
  const rating = document.createElement('p');
  rating.className = 'columns-trending-rating';
  rating.textContent = `★ ${product.rating.toFixed(1)} / 5`;
  rating.setAttribute('aria-label', `Rated ${product.rating.toFixed(1)} out of 5`);
  const addButton = document.createElement('button');
  addButton.className = 'columns-trending-add';
  addButton.type = 'button';
  addButton.dataset.productId = product.id;
  addButton.textContent = 'Add to Cart';

  card.append(imageWrapper, name, price, rating, addButton);
  return card;
}

async function decorateTrendingColumns(block) {
  const rows = [...block.children];
  if (rows.length !== 2 || rows[0].children.length !== 1) return;

  const cards = [...rows[1].children];
  const isTrendingGrid = cards.length === 4 && cards.every((card) => (
    card.querySelector('picture img, img')
    && card.querySelector('a[href]')
    && /₹|Rs\.?\s*\d/i.test(card.textContent)
    && /[⭐★☆]\s*\d/.test(card.textContent)
  ));
  if (!isTrendingGrid) return;

  block.classList.add('columns-trending-products');
  rows[0].classList.add('columns-trending-header');
  rows[1].classList.add('columns-trending-list');
  rows[1].setAttribute('role', 'list');
  addSectionHeader(rows[0]);
  const status = document.createElement('p');
  status.className = 'columns-trending-status';
  status.hidden = true;
  block.append(status);

  let products;
  try {
    products = await getProducts();
  } catch (error) {
    status.textContent = error.message || 'Featured products could not be loaded.';
    status.hidden = false;
    status.setAttribute('role', 'alert');
    rows[1].replaceChildren();
    return;
  }

  const featuredProducts = [...products]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 4);
  rows[1].replaceChildren(...featuredProducts.map(createTrendingCard));
  if (!featuredProducts.length) {
    status.textContent = 'No featured products are available.';
    status.hidden = false;
    status.setAttribute('role', 'status');
  }

  block.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-product-id]');
    if (!button || !block.contains(button)) return;
    const product = featuredProducts.find((item) => item.id === button.dataset.productId);
    if (!product) return;
    try {
      addToCart(product);
      status.textContent = `${product.name} added to cart.`;
      status.hidden = false;
      status.setAttribute('role', 'status');
    } catch (error) {
      status.textContent = error.message || 'This product could not be added to your cart.';
      status.hidden = false;
      status.setAttribute('role', 'alert');
    }
  });
}

export default async function decorate(block) {
  const cols = [...block.firstElementChild.children];
  block.classList.add(`columns-${cols.length}-cols`);
  decorateFeatureColumns(block);
  decorateCategoryColumns(block);
  await decorateTrendingColumns(block);

  // setup image columns
  [...block.children].forEach((row) => {
    [...row.children].forEach((col) => {
      const pic = col.querySelector('picture');
      if (pic) {
        const picWrapper = pic.closest('div');
        if (picWrapper && picWrapper.children.length === 1) {
          // picture is only content in column
          picWrapper.classList.add('columns-img-col');
        }
      }
    });
  });
}
