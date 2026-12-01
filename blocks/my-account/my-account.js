import {
  formatPrice,
  getCustomerProfile,
  getOrders,
  getWishlistCount,
} from '../../scripts/product-data.js';

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function getAuthoredProfile(block) {
  const heading = block.querySelector('#personal-information');
  const row = heading?.parentElement?.parentElement?.nextElementSibling;
  if (!row || row.children.length < 2) return {};

  const labels = [...row.children[0].querySelectorAll('p')];
  const values = [...row.children[1].querySelectorAll('p')];
  const profile = {};

  labels.forEach((label, index) => {
    const value = values[index]?.textContent.trim();
    if (!value) return;
    const name = label.textContent.trim().toLowerCase();
    if (name === 'full name') profile.fullName = value;
    if (name === 'email address') profile.email = value;
    if (name === 'mobile number') profile.phone = value;
    if (name === 'date of birth') profile.dateOfBirth = value;
  });

  return profile;
}

function getDisplayProfile(profile, authoredProfile) {
  const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ');
  return {
    fullName: name || authoredProfile.fullName || 'Not provided',
    email: profile?.email || authoredProfile.email || 'Not provided',
    phone: profile?.phone || authoredProfile.phone || 'Not provided',
    dateOfBirth: authoredProfile.dateOfBirth || 'Not provided',
  };
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
  }).format(date);
}

function getAddressKey(address) {
  return [
    address?.address1,
    address?.address2,
    address?.city,
    address?.state,
    address?.postalCode,
  ].filter(Boolean).join('|').toLowerCase();
}

function createOrderCard(order) {
  const article = createElement('article', 'my-account-order');
  const header = createElement('div', 'my-account-order-header');
  const title = createElement('h3', 'my-account-order-title', `Order ${order.id}`);
  const status = createElement('span', 'my-account-order-status', order.status || 'Processing');
  header.append(title, status);

  const placed = createElement('p', 'my-account-order-date', `Placed ${formatDate(order.createdAt)}`);
  const items = createElement('ul', 'my-account-order-items');
  (order.items || []).forEach((item) => {
    const name = item.name || item.id || 'Product';
    const quantity = Number(item.quantity) || 0;
    const unitPrice = Number(item.unitPrice) || 0;
    const row = createElement('li', '', `${name} x ${quantity}`);
    row.append(createElement(
      'strong',
      '',
      formatPrice(unitPrice * quantity, item.currency || order.currency),
    ));
    items.append(row);
  });

  const details = createElement('details', 'my-account-order-details');
  const summary = createElement('summary', '', 'Delivery and payment details');
  const address = order.shippingAddress || {};
  const addressLines = [
    address.address1,
    address.address2,
    [address.city, address.state, address.postalCode].filter(Boolean).join(', '),
    address.country,
  ].filter(Boolean);
  const addressElement = createElement('address', 'my-account-order-address');
  addressLines.forEach((line) => addressElement.append(createElement('span', '', line)));
  const payment = createElement(
    'p',
    '',
    `Payment method: ${order.paymentMethod || 'Not available'}`,
  );
  details.append(summary, addressElement, payment);

  const total = createElement('p', 'my-account-order-total');
  total.append(
    createElement('span', '', 'Order total'),
    createElement('strong', '', formatPrice(Number(order.total) || 0, order.currency)),
  );
  article.append(header, placed, items, details, total);
  return article;
}

export default function decorate(block) {
  const authoredProfile = getAuthoredProfile(block);
  const layout = createElement('div', 'my-account-layout');
  const heading = createElement('h1', 'my-account-heading', 'My Account');
  const message = createElement('p', 'my-account-message');
  message.hidden = true;
  message.setAttribute('role', 'alert');

  const overview = createElement('section', 'my-account-overview');
  overview.setAttribute('aria-labelledby', 'my-account-overview-heading');
  const overviewHeading = createElement(
    'h2',
    '',
    block.querySelector('#account-overview')?.textContent.trim() || 'Account Overview',
  );
  overviewHeading.id = 'my-account-overview-heading';
  const welcome = createElement('p', 'my-account-welcome');
  const localNote = createElement(
    'p',
    'my-account-local-note',
    'Orders and checkout details are stored only in this browser; this page is not connected to an authenticated account service.',
  );
  const stats = createElement('ul', 'my-account-stats');
  overview.append(overviewHeading, welcome, localNote, stats);

  const profileSection = createElement('section', 'my-account-profile');
  profileSection.setAttribute('aria-labelledby', 'my-account-profile-heading');
  const profileHeading = createElement(
    'h2',
    '',
    block.querySelector('#personal-information')?.textContent.trim() || 'Personal Information',
  );
  profileHeading.id = 'my-account-profile-heading';
  const profileList = createElement('dl', 'my-account-profile-list');
  profileSection.append(profileHeading, profileList);

  const ordersSection = createElement('section', 'my-account-orders');
  ordersSection.setAttribute('aria-labelledby', 'my-account-orders-heading');
  const ordersHeading = createElement(
    'h2',
    '',
    block.querySelector('#orders')?.textContent.trim() || 'Orders',
  );
  ordersHeading.id = 'my-account-orders-heading';
  const ordersList = createElement('div', 'my-account-order-list');
  ordersSection.append(ordersHeading, ordersList);

  layout.append(heading, overview, profileSection, ordersSection);
  block.replaceChildren(layout, message);

  const render = () => {
    try {
      const orders = getOrders();
      const storedProfile = getCustomerProfile();
      const profile = getDisplayProfile(storedProfile, authoredProfile);
      const wishlistCount = getWishlistCount();
      const addresses = new Set(orders.map((order) => getAddressKey(order.shippingAddress))
        .filter(Boolean));
      const profileAddress = getAddressKey(storedProfile);
      if (profileAddress) addresses.add(profileAddress);

      welcome.textContent = `Welcome back, ${profile.fullName}.`;
      const statValues = [
        ['Total orders', String(orders.length)],
        ['Wishlist items', String(wishlistCount)],
        ['Saved addresses', String(addresses.size)],
        ['Reward points', 'Not available'],
      ];
      stats.replaceChildren(...statValues.map(([label, value]) => {
        const item = createElement('li', 'my-account-stat');
        item.append(
          createElement('span', 'my-account-stat-label', label),
          createElement('strong', 'my-account-stat-value', value),
        );
        return item;
      }));

      const profileValues = [
        ['Full name', profile.fullName],
        ['Email address', profile.email],
        ['Mobile number', profile.phone],
        ['Date of birth', profile.dateOfBirth],
      ];
      profileList.replaceChildren(...profileValues.flatMap(([label, value]) => ([
        createElement('dt', '', label),
        createElement('dd', '', value),
      ])));

      if (orders.length) {
        ordersList.replaceChildren(...orders.map(createOrderCard));
      } else {
        const empty = createElement(
          'div',
          'my-account-empty',
          'Your orders will appear here after you place an order on this browser.',
        );
        const shopLink = createElement('a', 'my-account-shop-link', 'Browse products');
        shopLink.href = '/products';
        empty.append(shopLink);
        ordersList.replaceChildren(empty);
      }

      message.hidden = true;
      message.textContent = '';
    } catch (error) {
      message.textContent = error.message || 'Account information could not be loaded.';
      message.hidden = false;
    }
  };

  render();
  window.addEventListener('techstore:orders-updated', render);
  window.addEventListener('storage', (event) => {
    if (['techstore-orders', 'techstore-profile', 'techstore-wishlist'].includes(event.key)) {
      render();
    }
  });
}
