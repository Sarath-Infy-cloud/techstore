const CATEGORY_CARDS = {
  accessories: { slug: 'accessories', label: 'Accessories' },
  audio: { slug: 'headphones', label: 'Headphones' },
  headphones: { slug: 'headphones', label: 'Headphones' },
  laptop: { slug: 'laptops', label: 'Laptops' },
  laptops: { slug: 'laptops', label: 'Laptops' },
  'mobile-phones': { slug: 'smartphones', label: 'Smartphones' },
  smartphone: { slug: 'smartphones', label: 'Smartphones' },
  smartphones: { slug: 'smartphones', label: 'Smartphones' },
  wearable: { slug: 'wearables', label: 'Wearables' },
  wearables: { slug: 'wearables', label: 'Wearables' },
};

function decorateHeader(row) {
  const content = row.firstElementChild;
  if (!content) return;

  const existingHeading = content.querySelector('h1, h2, h3, h4, h5, h6');
  const existingLink = content.querySelector('a[href]');
  const titleText = existingHeading
    ? existingHeading.textContent.trim()
    : content.textContent.trim().replace(/\s*view\s*all\s*$/i, '').trim();
  if (!titleText) return;

  const heading = document.createElement('h2');
  if (existingHeading) {
    [...existingHeading.attributes].forEach(({ name, value }) => {
      heading.setAttribute(name, value);
    });
    while (existingHeading.firstChild) heading.append(existingHeading.firstChild);
  } else {
    heading.textContent = titleText;
  }
  heading.classList.add('category-cards-title');

  const link = existingLink || document.createElement('a');
  if (!existingLink) {
    link.href = '/products';
    link.textContent = 'View All';
  }
  link.classList.add('category-cards-view-all');
  content.replaceChildren(heading, link);
}

function getCategoryLabel(card) {
  const label = card.querySelector('.category-cards-name')
    || card.querySelector('h1, h2, h3, h4, h5, h6, p');
  if (label && !label.querySelector('picture, img, a')) return label;

  const walker = card.ownerDocument.createTreeWalker(card, 4);
  let textNode = walker.nextNode();
  while (textNode && !textNode.textContent.trim()) textNode = walker.nextNode();
  if (!textNode) return null;

  const name = document.createElement('span');
  name.className = 'category-cards-name';
  name.textContent = textNode.textContent.trim();
  textNode.replaceWith(name);
  return name;
}

function decorateCategoryCard(item) {
  const label = getCategoryLabel(item);
  const authoredName = label?.textContent.trim() || '';
  const categoryKey = authoredName.toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const category = CATEGORY_CARDS[categoryKey];

  item.querySelectorAll('picture, img').forEach((image) => {
    image.classList.add('category-cards-image');
  });
  if (label) label.classList.add('category-cards-name');
  if (!category) return;

  if (label) label.textContent = category.label;
  const link = item.querySelector('a[href]');
  if (link) {
    link.href = `/products?category=${category.slug}`;
    link.classList.add('category-cards-link');
    return;
  }

  const categoryLink = document.createElement('a');
  categoryLink.className = 'category-cards-link';
  categoryLink.href = `/products?category=${category.slug}`;
  categoryLink.setAttribute('aria-label', `Shop ${category.label}`);
  while (item.firstChild) categoryLink.append(item.firstChild);
  item.append(categoryLink);
}

export default function decorate(block) {
  const rows = [...block.children];
  const header = rows.length > 1 && rows[0].children.length === 1
    && !rows[0].querySelector('picture, img')
    ? rows.shift()
    : null;
  const cards = rows.flatMap((row) => [...row.children]);
  const list = document.createElement('ul');
  list.className = 'category-cards-list';

  cards.forEach((card) => {
    const item = document.createElement('li');
    item.className = 'category-cards-item';
    while (card.firstChild) item.append(card.firstChild);
    decorateCategoryCard(item);
    list.append(item);
  });

  if (header) {
    header.classList.add('category-cards-header');
    decorateHeader(header);
    block.replaceChildren(header, list);
  } else {
    block.replaceChildren(list);
  }
}
