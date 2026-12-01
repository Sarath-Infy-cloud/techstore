import { getMetadata } from '../../scripts/aem.js';
import createResponsivePicture from '../../scripts/optimized-image.js';
import { getCartCount } from '../../scripts/product-data.js';
import { loadFragment } from '../fragment/fragment.js';

const desktopQuery = '(min-width: 1024px)';

function createIcon(name) {
  const paths = {
    bag: 'M5 8h14l1 13H4L5 8Zm4 0V6a3 3 0 0 1 6 0v2',
    chevron: 'm7 10 5 5 5-5',
    search: 'M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm6-2 4 4',
    user: 'M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  };
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  const path = document.createElementNS(namespace, 'path');

  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.classList.add('nav-icon', `nav-icon-${name}`);
  path.setAttribute('d', paths[name]);
  svg.append(path);

  return svg;
}

function decorateBrand(brand) {
  if (!brand) return;

  const brandLink = brand.querySelector('a[href]');
  const image = brand.querySelector('img');
  let logo = image ? image.closest('picture') || image : null;
  if (image && logo) {
    const responsiveLogo = createResponsivePicture(
      image.getAttribute('src') || image.src,
      image.alt,
      {
        widths: [32, 48, 64],
        sizes: '36px',
        width: 64,
        height: 64,
      },
    );
    responsiveLogo.className = logo.className;
    image.classList.forEach((className) => responsiveLogo.querySelector('img').classList.add(className));
    logo.replaceWith(responsiveLogo);
    logo = responsiveLogo;
  }

  if (brandLink) {
    brand.querySelectorAll('img').forEach((otherImage) => {
      if (otherImage !== image) (otherImage.closest('picture') || otherImage).remove();
    });

    if (logo && !brandLink.contains(logo)) {
      const wrapper = logo.parentElement;
      brandLink.prepend(logo);
      if (wrapper?.tagName === 'P' && !wrapper.textContent.trim()) wrapper.remove();
    }

    if (!brandLink.querySelector('img, svg')) brandLink.prepend(createIcon('bag'));
    const label = brandLink.textContent.trim()
      || (image ? image.alt.replace(/\s+logo$/i, '').trim() : '');
    if (label) brandLink.setAttribute('aria-label', label);
    brandLink.classList.add('nav-brand-link');
  }

  brand.querySelector('.default-content-wrapper')?.classList.add('nav-brand-content');
}

function createSearchForm(input) {
  const form = document.createElement('form');
  const searchInput = input || document.createElement('input');
  const button = document.createElement('button');

  form.className = 'nav-search';
  form.setAttribute('role', 'search');
  form.method = 'get';
  form.action = '/products';
  searchInput.type = 'search';
  searchInput.name = 'search';
  searchInput.placeholder = searchInput.placeholder || 'Search products';
  searchInput.setAttribute('aria-label', 'Search products');
  button.type = 'submit';
  button.setAttribute('aria-label', 'Search');
  button.append(createIcon('search'));
  form.append(searchInput, button);

  return form;
}

function decorateSearch(tools) {
  if (!tools) return;

  const inputs = [...tools.querySelectorAll('input')];
  const authoredInput = inputs.find((input) => input.type === 'search'
    || (input.placeholder || '').toLowerCase().includes('search'));

  if (authoredInput) {
    const form = authoredInput.closest('form');
    if (form) {
      form.classList.add('nav-search');
      form.setAttribute('role', 'search');
      form.method = 'get';
      form.action = '/products';
      authoredInput.type = 'search';
      authoredInput.name = 'search';
      authoredInput.placeholder = authoredInput.placeholder || 'Search products';
      authoredInput.setAttribute('aria-label', 'Search products');
      if (!form.querySelector('button[type="submit"], input[type="submit"]')) {
        const button = document.createElement('button');
        button.type = 'submit';
        button.setAttribute('aria-label', 'Search');
        button.append(createIcon('search'));
        form.append(button);
      }
    } else {
      const formElement = createSearchForm(authoredInput);
      const container = authoredInput.closest('p') || authoredInput;
      container.replaceWith(formElement);
    }
    return;
  }

  const placeholder = [...tools.querySelectorAll('p, a, span, div')].find((element) => (
    /^search(?:\s+products)?$/i.test(element.textContent.trim())
      && !element.querySelector('a, p, span, input')
  ));
  if (placeholder) {
    const container = placeholder.closest('p') || placeholder;
    container.replaceWith(createSearchForm());
  }
}

function decorateCart(tools) {
  if (!tools) return;

  const cartLink = [...tools.querySelectorAll('a[href]')].find((link) => (
    /^cart(?:\s*\(\d+\))?$/i.test(link.textContent.trim())
  ));
  if (!cartLink) return;

  const count = String(getCartCount());
  const cartLabel = cartLink.textContent.replace(/\s*\(\d+\)\s*/, '').trim();
  const badge = document.createElement('span');

  badge.className = 'nav-cart-count';
  badge.textContent = count;
  badge.setAttribute('aria-hidden', 'true');
  cartLink.replaceChildren(createIcon('bag'), badge);
  cartLink.classList.add('nav-cart-link');
  cartLink.setAttribute('aria-label', `${cartLabel}, ${count} ${count === '1' ? 'item' : 'items'}`);
}

function decorateAccount(tools) {
  if (!tools) return;

  const account = [...tools.querySelectorAll('p, a')].find((element) => (
    /^my account$/i.test(element.textContent.trim()) && !element.querySelector('a')
  ));
  if (!account) return;

  const link = account.matches('a') ? account : document.createElement('a');
  const label = document.createElement('span');

  label.className = 'nav-account-label';
  label.textContent = 'My Account';
  link.href = '/my-account';
  link.classList.add('nav-account-link');
  link.setAttribute('aria-label', 'My Account');
  link.replaceChildren(createIcon('user'), label);
  if (link !== account) account.replaceWith(link);
}

function markCurrentPage(nav) {
  const currentUrl = new URL(window.location.href);
  const currentPath = currentUrl.pathname.replace(/\/+$/, '') || '/';
  const currentCategory = currentPath === '/products'
    ? currentUrl.searchParams.get('category')?.toLowerCase()
    : null;
  nav.querySelectorAll(
    '.nav-sections a[href], .nav-tools .nav-cart-link[href], .nav-tools .nav-account-link[href]',
  ).forEach((link) => {
    const target = new URL(link.href, window.location);
    const linkPath = target.pathname.replace(/\/+$/, '') || '/';
    let isCurrent = linkPath === currentPath;
    if (linkPath === '/products'
      && (currentPath === '/products' || currentPath === '/product'
        || currentPath.startsWith('/products/'))) {
      const linkCategory = target.searchParams.get('category')?.toLowerCase();
      if (currentPath === '/product' || currentPath.startsWith('/products/')) {
        isCurrent = !linkCategory;
      } else if (linkCategory) {
        isCurrent = linkCategory === currentCategory;
      } else {
        isCurrent = !currentCategory;
      }
    }
    if (isCurrent) link.setAttribute('aria-current', 'page');
  });
}

function getNavLink(item) {
  return item.querySelector(':scope > a[href], :scope > p > a[href]');
}

function decorateDropdowns(sections) {
  if (!sections) return [];

  const list = sections.querySelector('.default-content-wrapper > ul') || sections.querySelector('ul');
  if (!list) return [];

  return [...list.children]
    .filter((item) => item.tagName === 'LI' && item.querySelector(':scope > ul'))
    .map((item, index) => {
      const menu = item.querySelector(':scope > ul');
      const link = getNavLink(item);
      const label = link ? link.textContent.trim() : menu.getAttribute('aria-label') || 'submenu';
      const toggle = document.createElement('button');

      item.classList.add('nav-drop');
      menu.classList.add('nav-drop-menu');
      menu.id = menu.id || `nav-submenu-${index + 1}`;
      menu.hidden = true;
      toggle.type = 'button';
      toggle.className = 'nav-drop-toggle';
      toggle.setAttribute('aria-label', `Show ${label} categories`);
      toggle.setAttribute('aria-controls', menu.id);
      toggle.setAttribute('aria-expanded', 'false');
      toggle.append(createIcon('chevron'));
      if (link) link.after(toggle);
      else item.prepend(toggle);

      const setExpanded = (expanded) => {
        menu.hidden = !expanded;
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.setAttribute('aria-label', `${expanded ? 'Hide' : 'Show'} ${label} categories`);
        item.classList.toggle('is-open', expanded);
      };

      const openDropdown = () => {
        sections.querySelectorAll('.nav-drop-toggle[aria-expanded="true"]').forEach((openToggle) => {
          if (openToggle !== toggle) openToggle.click();
        });
        setExpanded(true);
      };

      toggle.addEventListener('click', () => {
        const expanded = toggle.getAttribute('aria-expanded') !== 'true';
        if (expanded) openDropdown();
        setExpanded(expanded);
      });

      toggle.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          openDropdown();
          const menuLinks = [...menu.querySelectorAll('a[href]')];
          const target = event.key === 'ArrowDown' ? menuLinks[0] : menuLinks[menuLinks.length - 1];
          target?.focus();
        }
      });

      menu.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          setExpanded(false);
          toggle.focus();
          return;
        }

        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          const menuLinks = [...menu.querySelectorAll('a[href]')];
          const currentIndex = menuLinks.indexOf(document.activeElement);
          if (!menuLinks.length || currentIndex < 0) return;
          event.preventDefault();
          const direction = event.key === 'ArrowDown' ? 1 : -1;
          menuLinks[(currentIndex + direction + menuLinks.length) % menuLinks.length].focus();
        }
      });

      item.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'mouse') openDropdown();
      });

      item.addEventListener('pointerleave', (event) => {
        if (event.pointerType === 'mouse' && !item.contains(document.activeElement)) {
          setExpanded(false);
        }
      });

      return { setExpanded, toggle };
    });
}

/**
 * Loads and decorates the authored navigation fragment.
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  const navMeta = getMetadata('nav');
  const navPath = navMeta ? new URL(navMeta, window.location).pathname : '/nav';
  const fragment = await loadFragment(navPath);
  if (!fragment) {
    block.replaceChildren();
    return;
  }

  const nav = document.createElement('nav');
  const sections = ['brand', 'sections', 'tools'];
  nav.id = 'nav';
  nav.setAttribute('aria-label', 'Main navigation');

  [...fragment.children].forEach((section, index) => {
    if (sections[index]) section.classList.add(`nav-${sections[index]}`);
    nav.append(section);
  });

  const brand = nav.querySelector('.nav-brand');
  const navSections = nav.querySelector('.nav-sections');
  const tools = nav.querySelector('.nav-tools');
  const dropdowns = decorateDropdowns(navSections);
  decorateBrand(brand);
  decorateSearch(tools);
  decorateAccount(tools);
  decorateCart(tools);
  markCurrentPage(nav);

  const hamburger = document.createElement('button');
  hamburger.className = 'nav-hamburger';
  hamburger.type = 'button';
  hamburger.setAttribute('aria-label', 'Open navigation');
  hamburger.setAttribute('aria-controls', nav.id);
  hamburger.setAttribute('aria-expanded', 'false');
  hamburger.append(document.createElement('span'));
  hamburger.firstElementChild.className = 'nav-hamburger-icon';
  nav.prepend(hamburger);

  const isDesktop = window.matchMedia(desktopQuery);
  const setMenuExpanded = (expanded) => {
    nav.setAttribute('aria-expanded', String(expanded));
    hamburger.setAttribute('aria-expanded', String(expanded));
    hamburger.setAttribute('aria-label', expanded ? 'Close navigation' : 'Open navigation');
  };
  const closeDropdowns = () => {
    dropdowns.forEach(({ setExpanded }) => setExpanded(false));
  };

  setMenuExpanded(false);
  hamburger.addEventListener('click', () => {
    const expanded = hamburger.getAttribute('aria-expanded') !== 'true';
    if (!expanded) closeDropdowns();
    setMenuExpanded(expanded);
  });

  nav.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const openDropdown = dropdowns.find(({ toggle }) => toggle.getAttribute('aria-expanded') === 'true');
    if (openDropdown) {
      openDropdown.setExpanded(false);
      openDropdown.toggle.focus();
    } else if (!isDesktop.matches && hamburger.getAttribute('aria-expanded') === 'true') {
      setMenuExpanded(false);
      hamburger.focus();
    }
  });

  nav.addEventListener('focusout', (event) => {
    if (nav.contains(event.relatedTarget)) return;
    closeDropdowns();
    if (!isDesktop.matches) setMenuExpanded(false);
  });

  isDesktop.addEventListener('change', () => {
    setMenuExpanded(false);
    closeDropdowns();
  });

  const navWrapper = document.createElement('div');
  navWrapper.className = 'nav-wrapper';
  navWrapper.append(nav);
  block.replaceChildren(navWrapper);
}
