const pricePattern = /₹|Rs\.?\s*\d/i;
const ratingPattern = /[⭐★☆]\s*\d/;

export default function decorate(block) {
  const image = block.querySelector('picture, img');
  const imageWrapper = image?.closest('p') || image?.parentElement;
  if (image) image.classList.add('product-card-image');
  if (imageWrapper) imageWrapper.classList.add('product-card-image-wrapper');

  if (imageWrapper) {
    const nameNodes = [...imageWrapper.childNodes].filter((node) => (
      node.nodeType === Node.TEXT_NODE && node.textContent.trim()
    ));
    if (nameNodes.length) {
      const name = document.createElement('span');
      name.className = 'product-card-name';
      name.textContent = nameNodes.map((node) => node.textContent.trim()).join(' ');
      nameNodes.forEach((node) => node.remove());
      imageWrapper.append(name);
    }
  }

  block.querySelectorAll('p, h1, h2, h3, h4, h5, h6').forEach((field) => {
    const text = field.textContent.trim();
    if (pricePattern.test(text)) field.classList.add('product-card-price');
    if (ratingPattern.test(text)) field.classList.add('product-card-rating');
    if (!field.querySelector('picture, img, a')
      && text && !pricePattern.test(text) && !ratingPattern.test(text)) {
      field.classList.add('product-card-name');
    }
  });

  block.querySelectorAll('a[href]').forEach((link) => {
    if (/add to cart/i.test(link.textContent)) {
      link.classList.add('product-card-add');
      link.closest('p')?.classList.add('product-card-action');
    }
  });
}
