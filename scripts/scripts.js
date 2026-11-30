import {
  loadHeader,
  loadFooter,
  decorateIcons,
  decorateSections,
  decorateBlocks,
  decorateTemplateAndTheme,
  waitForFirstImage,
  loadSection,
  loadSections,
  loadCSS,
  buildBlock,
} from './aem.js';

if (window.trustedTypes && window.trustedTypes.createPolicy) {
  const innerTT = window.trustedTypes.createPolicy('tt-inner', {
    createHTML: (s) => s, // avoid stack overflow
  });

  window.trustedTypes.createPolicy('default', {
    createHTML: (input, type, sink) => {
      let processedInput = input;
      if (/srcdoc\s*=/i.test(processedInput)) {
        const doc = new DOMParser().parseFromString(innerTT.createHTML(processedInput), 'text/html');
        doc.querySelectorAll('iframe[srcdoc]').forEach((el) => el.removeAttribute('srcdoc'));
        processedInput = doc.body.innerHTML;
      }
      if (sink.includes('createContextualFragment') || sink.includes('Document write')) {
        const doc = new DOMParser().parseFromString(innerTT.createHTML(processedInput), 'text/html');
        doc.querySelectorAll('script').forEach((el) => el.remove());
        processedInput = doc.body.innerHTML;
      }
      return processedInput;
    },
    createScriptURL: (input) => input,
    createScript: (input) => input,
  });
}

/**
 * load fonts.css and set a session storage flag
 */
async function loadFonts() {
  await loadCSS(`${window.hlx.codeBasePath}/styles/fonts.css`);
  try {
    if (!window.location.hostname.includes('localhost')) sessionStorage.setItem('fonts-loaded', 'true');
  } catch (e) {
    // do nothing
  }
}

/**
 * Turns `/widgets/...` links into widget blocks.
 * @param {Element} main The container element
 */
function buildWidgetAutoBlocks(main) {
  const widgetLinks = [...main.querySelectorAll('a[href*="/widgets/"]')];
  widgetLinks.forEach((link) => {
    if (link.closest('.widget')) return;
    const newLink = link.cloneNode(true);
    const widgetBlock = buildBlock('widget', { elems: [newLink] });
    const p = link.closest('p');
    if (
      p
      && p.querySelectorAll('a').length === 1
      && p.querySelector('a') === link
      && p.textContent.trim() === link.textContent.trim()
    ) {
      p.replaceWith(widgetBlock);
    } else {
      link.replaceWith(widgetBlock);
    }
  });
}

function buildCommerceAutoBlocks(main) {
  main.querySelectorAll('.featured-offers').forEach((block) => {
    block.classList.replace('featured-offers', 'offers');
  });

  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/') {
    const trendingProductsBlock = [...main.querySelectorAll('.product-card')].find((block) => (
      [...block.querySelectorAll('h1, h2, h3, h4, h5, h6')]
        .some((heading) => heading.textContent.trim().toLowerCase() === 'trending products')
    ));
    if (trendingProductsBlock) {
      trendingProductsBlock.classList.replace('product-card', 'trending-products');
    }
  }

  const cartConfigBlock = [...main.querySelectorAll('.columns')].find((block) => {
    const labels = [...block.children].map((row) => (
      row.firstElementChild?.textContent.trim().toLowerCase()
    ));
    return labels.includes('data source')
      && labels.includes('cart items heading')
      && labels.includes('order summary heading')
      && labels.includes('checkout button');
  });
  if (cartConfigBlock) cartConfigBlock.classList.replace('columns', 'cart');

  const checkoutBlock = main.querySelector('.check-out');
  if (checkoutBlock) {
    ['shipping-method', 'payment', 'review-and-place-order'].forEach((className) => {
      main.querySelectorAll(`.${className}`).forEach((stage) => {
        if (!checkoutBlock.contains(stage)) checkoutBlock.append(stage);
      });
    });
  }

  const productConfigBlock = [...main.querySelectorAll('.columns')].find((block) => {
    const labels = [...block.children].map((row) => (
      row.firstElementChild?.textContent.trim().toLowerCase()
    ));
    return labels.includes('data source')
      && labels.includes('products per page')
      && labels.includes('filter heading');
  });
  if (productConfigBlock) productConfigBlock.classList.replace('columns', 'product-list');

  const hasPageContent = main.textContent.trim() || main.querySelector('img, picture, a, .block');
  if (path === '/product' && !hasPageContent && !main.querySelector('.product-details')) {
    let section = main.firstElementChild;
    if (!section) {
      section = document.createElement('div');
      main.append(section);
    }
    section.append(buildBlock('product-details', ''));
  }
}

/**
 * Builds all synthetic blocks in a container element.
 * @param {Element} main The container element
 */
function buildAutoBlocks(main) {
  try {
    // auto load `*/fragments/*` references
    const fragments = [...main.querySelectorAll('a[href*="/fragments/"]')].filter((f) => !f.closest('.fragment'));
    if (fragments.length > 0) {
      // eslint-disable-next-line import/no-cycle
      import('../blocks/fragment/fragment.js').then(({ loadFragment }) => {
        fragments.forEach(async (fragment) => {
          try {
            const { pathname } = new URL(fragment.href);
            const frag = await loadFragment(pathname);
            fragment.parentElement.replaceWith(...frag.children);
          } catch (error) {
            // eslint-disable-next-line no-console
            console.error('Fragment loading failed', error);
          }
        });
      });
    }
    buildCommerceAutoBlocks(main);
    buildWidgetAutoBlocks(main);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Auto Blocking failed', error);
  }
}

/**
 * Decorates formatted links to style them as buttons.
 * @param {HTMLElement} main The main container element
 */
function decorateButtons(main) {
  main.querySelectorAll('p a[href]').forEach((a) => {
    a.title = a.title || a.textContent;
    const p = a.closest('p');
    const text = a.textContent.trim();

    // quick structural checks
    if (a.querySelector('img') || p.textContent.trim() !== text) return;

    // skip URL display links
    try {
      if (new URL(a.href).href === new URL(text, window.location).href) return;
    } catch { /* continue */ }

    // require authored formatting for buttonization
    const strong = a.closest('strong');
    const em = a.closest('em');
    if (!strong && !em) return;

    p.className = 'button-wrapper';
    a.className = 'button';
    if (strong && em) { // high-impact call-to-action
      a.classList.add('accent');
      const outer = strong.contains(em) ? strong : em;
      outer.replaceWith(a);
    } else if (strong) {
      a.classList.add('primary');
      strong.replaceWith(a);
    } else {
      a.classList.add('secondary');
      em.replaceWith(a);
    }
  });
}

function updatePageMetadata(main) {
  const { pathname, search, origin } = window.location;
  const path = pathname.replace(/\/+$/, '') || '/';
  const headings = [...main.querySelectorAll('h1')];
  const heading = headings[0]?.textContent.trim();
  const descriptions = {
    '/': 'Discover laptops, smartphones, audio and accessories at TechStore. Shop trusted technology, exclusive deals and fast delivery.',
    '/products': 'Explore laptops, smartphones, audio and accessories at TechStore. Compare features and find your next device.',
    '/offers': 'Save on laptops, smartphones, audio and accessories with the latest TechStore offers.',
    '/cart': 'Review items, adjust quantities and see your order total in your TechStore shopping cart.',
    '/my-account': 'Review your profile and recent TechStore orders.',
    '/check-out': 'Enter delivery details and review your TechStore order.',
  };
  const placeholderTitles = ['columns', 'product details'];

  headings.slice(1).forEach((original) => {
    const headingElement = document.createElement('h2');
    [...original.attributes].forEach(({ name, value }) => {
      headingElement.setAttribute(name, value);
    });
    while (original.firstChild) headingElement.append(original.firstChild);
    original.replaceWith(headingElement);
  });

  if (path === '/product' && heading) {
    document.title = `${heading} | TechStore`;
  } else if (path === '/cart') {
    document.title = 'Shopping Cart | TechStore';
  } else if (path === '/my-account') {
    document.title = 'My Account | TechStore';
  } else if (path === '/check-out') {
    document.title = 'Checkout | TechStore';
  } else if (!document.title.trim()
    || placeholderTitles.includes(document.title.trim().toLowerCase())) {
    document.title = {
      '/': 'Upgrade Your Tech Life | TechStore',
      '/products': 'Shop Technology | TechStore',
      '/offers': 'Tech Deals & Offers | TechStore',
    }[path] || (heading ? `${heading} | TechStore` : 'TechStore');
  }

  const descriptionMeta = document.head.querySelector('meta[name="description"]')
    || document.head.appendChild(document.createElement('meta'));
  descriptionMeta.name = 'description';
  if (!descriptionMeta.content.trim()) {
    if (path === '/product' && heading) {
      const productDescription = main.querySelector(
        '.product-details-panel[aria-labelledby="product-details-tab-description"] p',
      )?.textContent.trim();
      const description = productDescription
        ? `${heading}. ${productDescription} Shop at TechStore.`
        : `Explore ${heading} at TechStore. Compare features, check availability and shop online.`;
      const cutoff = description.lastIndexOf(' ', 157);
      descriptionMeta.content = description.length > 160
        ? `${description.slice(0, cutoff > 0 ? cutoff : 157).trimEnd()}...`
        : description;
    } else {
      descriptionMeta.content = descriptions[path] || (
        heading ? `Explore ${heading} at TechStore. Shop technology, compare products and find current offers.` : ''
      );
    }
  }

  if (path === '/product') {
    const canonical = document.head.querySelector('link[rel="canonical"]');
    const productId = new URLSearchParams(search).get('id');
    if (canonical && productId) {
      const canonicalUrl = new URL(canonical.href || `${origin}${path}`);
      canonicalUrl.search = '';
      canonicalUrl.searchParams.set('id', productId);
      canonical.href = canonicalUrl.href;
    }
  }
}

/**
 * Decorates the main element.
 * @param {Element} main The main element
 */
// eslint-disable-next-line import/prefer-default-export
export function decorateMain(main) {
  decorateIcons(main);
  buildAutoBlocks(main);
  decorateSections(main);
  decorateBlocks(main);
  decorateButtons(main);
}

/**
 * Loads everything needed to get to LCP.
 * @param {Element} doc The container element
 */
async function loadEager(doc) {
  document.documentElement.lang = 'en';
  decorateTemplateAndTheme();
  const main = doc.querySelector('main');
  if (main) {
    decorateMain(main);
    document.body.classList.add('appear');
    await loadSection(main.querySelector('.section'), waitForFirstImage);
  }

  try {
    /* if desktop (proxy for fast connection) or fonts already loaded, load fonts.css */
    if (window.innerWidth >= 900 || sessionStorage.getItem('fonts-loaded')) {
      loadFonts();
    }
  } catch (e) {
    // do nothing
  }
}

/**
 * Loads everything that doesn't need to be delayed.
 * @param {Element} doc The container element
 */
async function loadLazy(doc) {
  loadHeader(doc.querySelector('body > header'));

  const main = doc.querySelector('main');
  await loadSections(main);
  if (main) updatePageMetadata(main);

  const { hash } = window.location;
  const element = hash ? doc.getElementById(hash.substring(1)) : false;
  if (hash && element) element.scrollIntoView();

  loadFooter(doc.querySelector('body > footer'));

  loadCSS(`${window.hlx.codeBasePath}/styles/lazy-styles.css`);
  loadFonts();
}

/**
 * Loads everything that happens a lot later,
 * without impacting the user experience.
 */
function loadDelayed() {
  import('./consent-check.js');
  // load anything that can be postponed to the latest here
}

async function loadPage() {
  await loadEager(document);
  await loadLazy(document);
  loadDelayed();
}

loadPage();
