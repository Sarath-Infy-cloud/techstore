function getImageUrl(url, width, format) {
  const optimized = new URL(url.href);
  optimized.searchParams.set('width', width);
  optimized.searchParams.set('format', format);
  optimized.searchParams.set('optimize', 'medium');
  return optimized.href;
}

function createSrcset(url, widths, format) {
  return widths.map((width) => `${getImageUrl(url, width, format)} ${width}w`).join(', ');
}

function getExternalSizedUrl(url, width) {
  const widthParameter = ['wid', 'width', 'imwidth']
    .find((parameter) => url.searchParams.has(parameter));
  if (!widthParameter) return null;

  const sizedUrl = new URL(url.href);
  const originalWidth = Number(url.searchParams.get(widthParameter));
  const originalHeight = Number(url.searchParams.get('hei')) || originalWidth;
  sizedUrl.searchParams.set(widthParameter, width);
  if (url.searchParams.has('hei') && originalWidth > 0) {
    sizedUrl.searchParams.set('hei', Math.round(width * (originalHeight / originalWidth)));
  }
  return sizedUrl.href;
}

export default function createResponsivePicture(src, alt, options = {}) {
  const {
    widths = [320, 480, 800],
    sizes = '100vw',
    width = 800,
    height = 800,
    loading = 'lazy',
    priority = false,
  } = options;
  const picture = document.createElement('picture');
  const image = document.createElement('img');
  const url = new URL(src, window.location.href);
  const extension = url.pathname.split('.').pop().toLowerCase();
  const candidates = [...new Set(widths)].sort((a, b) => a - b);

  image.alt = alt;
  image.width = width;
  image.height = height;
  image.loading = loading;
  image.decoding = 'async';
  image.sizes = sizes;
  if (priority) image.fetchPriority = 'high';
  image.addEventListener('error', () => {
    picture.replaceChildren(image);
    image.removeAttribute('srcset');
    image.src = '/icons/product-placeholder.svg';
  }, { once: true });

  if (url.origin === window.location.origin && !['avif', 'gif', 'svg'].includes(extension)) {
    const avif = document.createElement('source');
    avif.type = 'image/avif';
    avif.sizes = sizes;
    avif.srcset = createSrcset(url, candidates, 'avif');
    picture.append(avif);

    const webp = document.createElement('source');
    webp.type = 'image/webp';
    webp.sizes = sizes;
    webp.srcset = createSrcset(url, candidates, 'webply');
    picture.append(webp);

    image.src = getImageUrl(url, candidates[candidates.length - 1], extension);
    image.srcset = createSrcset(url, candidates, extension);
  } else {
    const externalSrcset = candidates
      .map((candidateWidth) => {
        const sizedUrl = getExternalSizedUrl(url, candidateWidth);
        return sizedUrl ? `${sizedUrl} ${candidateWidth}w` : null;
      })
      .filter(Boolean)
      .join(', ');
    if (externalSrcset) {
      image.src = getExternalSizedUrl(url, candidates[candidates.length - 1]);
      image.srcset = externalSrcset;
    } else {
      image.src = url.href;
    }
  }

  picture.append(image);
  return picture;
}
