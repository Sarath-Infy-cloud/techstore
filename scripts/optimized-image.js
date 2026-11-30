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
    image.src = url.href;
  }

  picture.append(image);
  return picture;
}
