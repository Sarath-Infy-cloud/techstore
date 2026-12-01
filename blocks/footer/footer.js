import { getMetadata } from '../../scripts/aem.js';
import createResponsivePicture from '../../scripts/optimized-image.js';
import { loadFragment } from '../fragment/fragment.js';

const columns = [
  { className: 'footer-brand', label: 'Brand' },
  { className: 'footer-quick-links', label: 'Quick links' },
  { className: 'footer-customer-care', label: 'Customer care' },
  { className: 'footer-follow-us', label: 'Follow us' },
];

function findFooterTable(fragment) {
  const tables = [...fragment.querySelectorAll('table')];
  return tables.find((table) => [...table.rows].some((row) => row.cells.length >= 4))
    || tables[0];
}

function findFooterColumns(fragment) {
  return [...fragment.querySelectorAll('.columns')].find((block) => (
    [...block.children].reduce((count, row) => count + row.children.length, 0) >= columns.length
  ));
}

function createFooterColumns() {
  const columnsContainer = document.createElement('div');
  const columnSections = columns.map(({ className, label }) => {
    const section = document.createElement('section');
    const content = document.createElement('div');

    section.className = `footer-column ${className}`;
    section.setAttribute('aria-label', label);
    content.className = 'footer-column-content';
    section.append(content);
    columnsContainer.append(section);

    return { content, label };
  });

  columnsContainer.className = 'footer-columns';
  return { columnsContainer, columnSections };
}

function markBrandLine(content) {
  const logo = content.querySelector('picture, img');
  const image = logo?.matches('img') ? logo : logo?.querySelector('img');
  const brandLine = logo?.closest('p');
  if (logo && image) {
    const responsiveLogo = createResponsivePicture(
      image.getAttribute('src') || image.src,
      image.alt,
      {
        widths: [32, 48, 64],
        sizes: '32px',
        width: 64,
        height: 64,
      },
    );
    responsiveLogo.className = logo.className;
    image.classList.forEach((className) => responsiveLogo.querySelector('img').classList.add(className));
    logo.replaceWith(responsiveLogo);
  }
  if (brandLine) brandLine.classList.add('footer-brand-line');
}

function promoteColumnHeading(content, label, allowFallback = false) {
  const normalizedLabel = label.toLowerCase();
  const candidates = [...content.querySelectorAll('h1, h2, h3, h4, h5, h6, p')];
  const heading = candidates.find((element) => (
    element.textContent.trim().replace(/:$/, '').toLowerCase() === normalizedLabel
  )) || (allowFallback && candidates.find((element) => (
    element.tagName === 'P'
      && !element.querySelector('a, img, picture')
      && element.textContent.trim()
  )));
  if (!heading) return;

  if (heading.tagName === 'P') {
    const semanticHeading = document.createElement('h2');
    semanticHeading.className = 'footer-column-title';
    while (heading.firstChild) semanticHeading.append(heading.firstChild);
    heading.replaceWith(semanticHeading);
  } else {
    heading.classList.add('footer-column-title');
  }
}

function buildFooterColumns(table, footerContent, footerBottom) {
  const { columnsContainer, columnSections } = createFooterColumns();
  [...table.rows].forEach((row) => {
    [...row.cells].forEach((cell, index) => {
      const isFooterNote = cell.colSpan >= columns.length
        || /©|\bcopyright\b/i.test(cell.textContent);
      const target = isFooterNote
        ? footerBottom
        : columnSections[Math.min(index, columns.length - 1)].content;
      while (cell.firstChild) target.append(cell.firstChild);
    });
  });

  columnSections.forEach(({ content, label }) => promoteColumnHeading(content, label));
  markBrandLine(columnSections[0].content);
  if (table.caption) {
    const caption = document.createElement('div');
    caption.className = 'footer-caption';
    while (table.caption.firstChild) caption.append(table.caption.firstChild);
    footerContent.append(caption);
  }
  table.remove();
  footerContent.append(columnsContainer);
}

function buildFooterColumnsBlock(block, footerContent, footerBottom) {
  const { columnsContainer, columnSections } = createFooterColumns();
  const authoredColumns = [...block.children].flatMap((row) => [...row.children]);

  authoredColumns.forEach((column, index) => {
    const isFooterNote = /©|\bcopyright\b/i.test(column.textContent);
    const target = isFooterNote
      ? footerBottom
      : columnSections[Math.min(index, columns.length - 1)].content;
    while (column.firstChild) target.append(column.firstChild);
  });

  columnSections.forEach(({ content, label }, index) => {
    promoteColumnHeading(content, label, index > 0);
  });
  markBrandLine(columnSections[0].content);
  const socialContent = columnSections[3].content;
  socialContent.querySelectorAll('p').forEach((paragraph) => {
    if (paragraph.querySelector('img')) paragraph.classList.add('footer-social-item');
  });
  socialContent.querySelectorAll('a[href]').forEach((link) => {
    if (link.textContent.trim() || link.hasAttribute('aria-label') || link.hasAttribute('title')) return;
    const image = link.querySelector('img');
    if (!image) return;

    const imageLabel = image.alt.replace(/\s+logo$/i, '').trim();
    const destination = new URL(link.href);
    const label = imageLabel || destination.hostname.replace(/^www\./, '') || destination.pathname;
    if (label) link.setAttribute('aria-label', label);
  });

  const blockWrapper = block.parentElement;
  block.remove();
  if (blockWrapper && !blockWrapper.children.length && !blockWrapper.textContent.trim()) {
    blockWrapper.remove();
  }
  footerContent.append(columnsContainer);
}

function moveRemainingContent(source, target) {
  [...source.childNodes].forEach((node) => {
    const isWrapper = node.nodeType === 1
      && (node.classList.contains('section') || node.classList.contains('default-content-wrapper'));
    if (isWrapper) {
      moveRemainingContent(node, target);
    } else if (node.nodeType !== 3 || node.textContent.trim()) {
      target.append(node);
    }
  });
}

function markCopyright(footerBottom) {
  footerBottom.querySelectorAll('p').forEach((paragraph) => {
    if (/©|\bcopyright\b/i.test(paragraph.textContent)) {
      paragraph.classList.add('footer-copyright');
      const notice = document.createElement('small');
      while (paragraph.firstChild) notice.append(paragraph.firstChild);
      paragraph.append(notice);
    }
  });
}

/**
 * Loads and decorates the authored footer fragment.
 * @param {Element} block The footer block element
 */
export default async function decorate(block) {
  const footerMeta = getMetadata('footer');
  const footerPath = footerMeta ? new URL(footerMeta, window.location).pathname : '/footer';
  const fragment = await loadFragment(footerPath);
  if (!fragment) {
    block.replaceChildren();
    return;
  }

  const footerContent = document.createElement('div');
  const footerBottom = document.createElement('div');
  const authoredColumns = findFooterColumns(fragment);
  const table = findFooterTable(fragment);

  footerContent.className = 'footer-content';
  footerBottom.className = 'footer-bottom';
  if (authoredColumns) buildFooterColumnsBlock(authoredColumns, footerContent, footerBottom);
  else if (table) buildFooterColumns(table, footerContent, footerBottom);
  moveRemainingContent(fragment, footerBottom);
  markCopyright(footerBottom);

  if (footerBottom.hasChildNodes()) footerContent.append(footerBottom);
  block.replaceChildren(footerContent);
}
