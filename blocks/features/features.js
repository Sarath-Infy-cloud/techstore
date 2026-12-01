import createResponsivePicture from '../../scripts/optimized-image.js';

export default function decorate(block) {
  const rows = [...block.children];
  const columns = rows.length === 1 && rows[0].children.length === 4
    ? [...rows[0].children]
    : rows;
  const list = document.createElement('ul');
  list.className = 'features-list';

  columns.forEach((column) => {
    const item = document.createElement('li');
    item.className = 'features-item';
    while (column.firstChild) item.append(column.firstChild);

    const icon = item.querySelector('.icon, picture, svg, img');
    if (icon) {
      const sourcePicture = icon.matches('picture') ? icon : icon.closest('picture');
      const sourceImage = sourcePicture?.querySelector('img')
        || (icon.matches('img') ? icon : null);
      if (sourceImage) {
        const picture = createResponsivePicture(
          sourceImage.getAttribute('src') || sourceImage.src,
          sourceImage.alt,
          {
            widths: [32, 48, 64],
            sizes: '24px',
            width: 64,
            height: 64,
          },
        );
        picture.className = sourcePicture?.className || sourceImage.className;
        sourceImage.classList.forEach((className) => picture.querySelector('img').classList.add(className));
        if (sourcePicture) sourcePicture.replaceWith(picture);
        else sourceImage.replaceWith(picture);
        picture.classList.add('features-icon');
      } else {
        icon.classList.add('features-icon');
      }
    }

    item.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((heading) => {
      heading.classList.add('features-title');
    });
    item.querySelectorAll('p').forEach((description) => {
      description.classList.add('features-description');
    });

    if (item.children.length === 3) {
      const title = item.children[1];
      const description = item.children[2];
      if (!item.querySelector('.features-title')) {
        title.classList.add('features-title');
        title.setAttribute('role', 'heading');
        title.setAttribute('aria-level', '3');
      }
      if (!item.querySelector('.features-description')) {
        description.classList.add('features-description');
      }
    }

    list.append(item);
  });

  block.replaceChildren(list);
}
