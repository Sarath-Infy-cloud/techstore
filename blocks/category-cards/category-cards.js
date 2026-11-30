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

    item.querySelectorAll('picture, img').forEach((image) => {
      image.classList.add('category-cards-image');
    });
    item.querySelectorAll('h1, h2, h3, h4, h5, h6, p').forEach((label) => {
      if (!label.querySelector('picture, img, a')) {
        label.classList.add('category-cards-name');
      }
    });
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
