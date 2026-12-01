import {
  DEFAULT_FREE_SHIPPING_THRESHOLD,
  DEFAULT_SHIPPING_FEE,
  clearCart,
  formatPrice,
  getCart,
  getCustomerProfile,
  saveCustomerProfile,
  saveOrder,
} from '../../scripts/product-data.js';
import { getProductByPath } from '../../scripts/product-service.js';

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createButton(text, action, className = '') {
  const button = createElement('button', className, text);
  button.type = 'button';
  button.dataset.action = action;
  return button;
}

function getAuthoredLabel(block, pattern, fallback) {
  const paragraph = [...block.querySelectorAll('p')].find((item) => (
    pattern.test(item.textContent.trim())
  ));
  const label = paragraph?.textContent.trim();
  if (/^last\s*name$/i.test(label || '')) return 'Last name';
  return label || fallback;
}

function getQueryAmount(name, fallback) {
  const value = new URLSearchParams(window.location.search).get(name);
  const parsed = Number(value);
  return value !== null && value.trim() && Number.isFinite(parsed) && parsed >= 0
    ? parsed
    : fallback;
}

function createField({
  name, label, type = 'text', autocomplete, profile, required = true, wide = false,
}) {
  const field = createElement('div', `checkout-field${wide ? ' checkout-field-wide' : ''}`);
  const inputId = `checkout-${name}`;
  const input = createElement('input', 'checkout-input');
  input.id = inputId;
  input.name = name;
  input.type = type;
  input.autocomplete = autocomplete;
  input.required = required;
  if (name === 'postalCode') input.inputMode = 'numeric';
  input.value = profile?.[name] || '';

  const labelElement = createElement('label', '', label);
  labelElement.htmlFor = inputId;
  field.append(labelElement, input);
  return { field, input };
}

function getStepHeading(block, selector, fallback) {
  const heading = block.querySelector(`${selector} h1, ${selector} h2, ${selector} h3, ${selector} h4`);
  return heading?.textContent.trim() || fallback;
}

function getFormValue(form, name) {
  return form.elements.namedItem(name)?.value.trim() || '';
}

function formatAddress(address) {
  return [
    address.address1,
    address.address2,
    [address.city, address.state, address.postalCode].filter(Boolean).join(', '),
    address.country,
  ].filter(Boolean);
}

export default async function decorate(block) {
  const freeShippingThreshold = getQueryAmount(
    'freeShippingThreshold',
    DEFAULT_FREE_SHIPPING_THRESHOLD,
  );
  const shippingFee = getQueryAmount('shippingFee', DEFAULT_SHIPPING_FEE);
  const authoredHeading = block.querySelector('h1, h2, h3, h4')?.textContent.trim();
  const authoredContinue = block.querySelector('a[href]')?.textContent.trim();
  const stepTitles = [
    authoredHeading || 'Shipping Address',
    getStepHeading(block, '.shipping-method', 'Delivery Method'),
    getStepHeading(block, '.payment', 'Payment'),
    getStepHeading(block, '.review-and-place-order', 'Review Your Order'),
  ];

  const layout = createElement('div', 'checkout-layout');
  const heading = createElement('h1', 'checkout-heading', 'Checkout');
  const note = createElement(
    'p',
    'checkout-demo-note',
    'Demo checkout: order history is saved only in this browser. No payment is processed.',
  );
  const progress = createElement('ol', 'checkout-progress');
  progress.setAttribute('aria-label', 'Checkout progress');
  const progressItems = stepTitles.map((title, index) => {
    const item = createElement('li', 'checkout-progress-item');
    item.append(
      createElement('span', 'checkout-progress-number', String(index + 1)),
      createElement('span', 'checkout-progress-label', title),
    );
    progress.append(item);
    return item;
  });
  const stepStatus = createElement('p', 'checkout-step-status');
  stepStatus.setAttribute('role', 'status');
  stepStatus.setAttribute('aria-live', 'polite');

  const form = createElement('form', 'checkout-form');
  const steps = stepTitles.map((title, index) => {
    const fieldset = createElement('fieldset', 'checkout-step');
    const legend = createElement('legend', '', title);
    fieldset.tabIndex = -1;
    fieldset.dataset.step = String(index);
    fieldset.append(legend);
    return fieldset;
  });

  const addressFields = createElement('div', 'checkout-fields');
  let profile = null;
  let profileError = '';
  try {
    profile = getCustomerProfile();
  } catch (error) {
    profileError = error.message || 'Saved customer details could not be loaded.';
  }
  const authoredLabels = [
    {
      name: 'firstName',
      pattern: /^first name$/i,
      label: 'First name',
      autocomplete: 'given-name',
    },
    {
      name: 'lastName',
      pattern: /^last\s*name$/i,
      label: 'Last name',
      autocomplete: 'family-name',
    },
    {
      name: 'email',
      pattern: /^email(?: address)?$/i,
      label: 'Email address',
      autocomplete: 'email',
      type: 'email',
    },
    {
      name: 'phone',
      pattern: /^(mobile|phone)(?: number)?$/i,
      label: 'Mobile number',
      autocomplete: 'tel',
      type: 'tel',
    },
    {
      name: 'address1',
      pattern: /^address 1$/i,
      label: 'Address line 1',
      autocomplete: 'address-line1',
      wide: true,
    },
    {
      name: 'address2',
      pattern: /^address 2$/i,
      label: 'Address line 2 (optional)',
      autocomplete: 'address-line2',
      required: false,
      wide: true,
    },
    {
      name: 'postalCode',
      pattern: /^(zip|postal) code$/i,
      label: 'Postal code',
      autocomplete: 'postal-code',
    },
    {
      name: 'city',
      pattern: /^city$/i,
      label: 'City',
      autocomplete: 'address-level2',
    },
    {
      name: 'state',
      pattern: /^state$/i,
      label: 'State',
      autocomplete: 'address-level1',
    },
  ];
  const fields = {};
  authoredLabels.forEach((fieldConfig) => {
    const field = createField({
      ...fieldConfig,
      label: getAuthoredLabel(block, fieldConfig.pattern, fieldConfig.label),
      profile,
    });
    fields[fieldConfig.name] = field.input;
    addressFields.append(field.field);
  });
  steps[0].append(addressFields);

  const shippingChoices = createElement('fieldset', 'checkout-choice-group');
  const shippingLegend = createElement('legend', '', 'Choose a delivery option');
  const standardLabel = createElement('label', 'checkout-choice');
  const standardInput = createElement('input');
  standardInput.type = 'radio';
  standardInput.name = 'shippingMethod';
  standardInput.value = 'standard';
  standardInput.required = true;
  standardInput.checked = true;
  standardLabel.append(
    standardInput,
    createElement('span', 'checkout-choice-content'),
  );
  const standardContent = standardLabel.querySelector('.checkout-choice-content');
  standardContent.append(
    createElement('strong', '', 'Standard delivery'),
    createElement('span', 'checkout-choice-price'),
  );
  shippingChoices.append(shippingLegend, standardLabel);
  steps[1].append(shippingChoices);

  const paymentChoices = createElement('fieldset', 'checkout-choice-group');
  paymentChoices.append(createElement('legend', '', 'Choose a payment method'));
  const paymentLabel = createElement('label', 'checkout-choice');
  const paymentInput = createElement('input');
  paymentInput.type = 'radio';
  paymentInput.name = 'paymentMethod';
  paymentInput.value = 'cash-on-delivery';
  paymentInput.required = true;
  paymentInput.checked = true;
  paymentLabel.append(
    paymentInput,
    createElement('span', 'checkout-choice-content'),
  );
  paymentLabel.querySelector('.checkout-choice-content').append(
    createElement('strong', '', 'Cash on delivery'),
    createElement('span', 'checkout-choice-description', 'Demo order only; no payment is taken.'),
  );
  paymentChoices.append(paymentLabel);
  steps[2].append(paymentChoices);

  const review = createElement('div', 'checkout-review');
  const reviewHeading = createElement('h3', '', 'Delivery address');
  const reviewAddress = createElement('address', 'checkout-review-address');
  const reviewItemsHeading = createElement('h3', '', 'Items');
  const reviewItems = createElement('ul', 'checkout-review-items');
  review.append(reviewHeading, reviewAddress, reviewItemsHeading, reviewItems);
  steps[3].append(review);

  const actions = createElement('div', 'checkout-step-actions');
  const backButton = createButton('Back', 'previous', 'checkout-back');
  const nextButton = createButton(authoredContinue || 'Continue to shipping', 'next', 'checkout-next');
  const placeOrderButton = createElement('button', 'checkout-place-order', 'Place Order');
  placeOrderButton.type = 'submit';
  backButton.hidden = true;
  placeOrderButton.hidden = true;
  nextButton.disabled = true;
  actions.append(backButton, nextButton, placeOrderButton);
  form.append(...steps, actions);

  const summary = createElement('aside', 'checkout-summary');
  summary.setAttribute('aria-labelledby', 'checkout-summary-heading');
  const summaryHeading = createElement('h2', '', 'Order Summary');
  summaryHeading.id = 'checkout-summary-heading';
  const summaryItems = createElement('ul', 'checkout-summary-items');
  const subtotalRow = createElement('p', 'checkout-summary-row');
  const shippingRow = createElement('p', 'checkout-summary-row');
  const totalRow = createElement('p', 'checkout-summary-total');
  subtotalRow.append(createElement('span', '', 'Subtotal'), createElement('strong'));
  shippingRow.append(createElement('span', '', 'Shipping'), createElement('strong'));
  totalRow.append(createElement('span', '', 'Total'), createElement('strong'));
  summary.append(summaryHeading, summaryItems, subtotalRow, shippingRow, totalRow);

  const content = createElement('div', 'checkout-content');
  content.append(form, summary);
  const message = createElement('p', 'checkout-message');
  message.hidden = true;
  message.setAttribute('role', 'alert');
  const emptyState = createElement('section', 'checkout-empty');
  emptyState.hidden = true;
  emptyState.setAttribute('aria-labelledby', 'checkout-empty-heading');
  const emptyHeading = createElement('h2', '', 'Your cart is empty');
  emptyHeading.id = 'checkout-empty-heading';
  const emptyDescription = createElement('p', '', 'Add an item before starting checkout.');
  const cartLink = createElement('a', 'checkout-empty-link', 'Return to cart');
  cartLink.href = '/cart';
  emptyState.append(emptyHeading, emptyDescription, cartLink);
  layout.append(heading, note, progress, stepStatus, content);
  block.replaceChildren(layout, message, emptyState);

  let currentStep = 0;
  let activeItems = [];
  let savedCart = [];
  let canPlaceOrder = false;
  let cartIssue = '';
  let products;

  const showMessage = (text) => {
    message.textContent = text;
    message.hidden = !text;
  };

  const setStep = (index) => {
    currentStep = index;
    steps.forEach((step, stepIndex) => {
      step.hidden = stepIndex !== currentStep;
    });
    progressItems.forEach((item, itemIndex) => {
      if (itemIndex === currentStep) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
      item.classList.toggle('is-complete', itemIndex < currentStep);
    });
    stepStatus.textContent = `Step ${index + 1} of ${steps.length}: ${stepTitles[index]}`;
    backButton.hidden = index === 0;
    nextButton.hidden = index === steps.length - 1;
    nextButton.textContent = [
      authoredContinue || 'Continue to shipping',
      'Continue to payment',
      'Review your order',
    ][index] || 'Continue';
    placeOrderButton.hidden = index !== steps.length - 1;
    placeOrderButton.disabled = !canPlaceOrder;
    steps[index].focus();
    showMessage(cartIssue);
  };

  const updateReview = () => {
    const address = {
      address1: getFormValue(form, 'address1'),
      address2: getFormValue(form, 'address2'),
      city: getFormValue(form, 'city'),
      state: getFormValue(form, 'state'),
      postalCode: getFormValue(form, 'postalCode'),
      country: 'India',
    };
    reviewAddress.replaceChildren(...formatAddress(address)
      .map((line) => createElement('span', '', line)));
  };

  const refreshCart = () => {
    try {
      savedCart = getCart();
      if (!savedCart.length) {
        cartIssue = '';
        layout.hidden = true;
        emptyState.hidden = false;
        return;
      }

      const productMap = new Map(products.map((product) => [product.id, product]));
      activeItems = savedCart.map((item) => {
        const product = productMap.get(item.id);
        if (!product) throw new Error(`Product ${item.id} is no longer available.`);
        return { item, product };
      });

      const currencies = new Set(
        activeItems.map(({ product }) => product.currency).filter(Boolean),
      );
      const hasUnavailablePricing = activeItems.some(({ product }) => (
        product.price === null || !product.currency
      ));
      const hasConsistentPricing = !hasUnavailablePricing && currencies.size === 1;
      const currency = hasConsistentPricing ? [...currencies][0] : '';
      const subtotal = hasConsistentPricing
        ? activeItems.reduce((total, { item, product }) => (
          total + product.price * item.quantity
        ), 0)
        : null;
      let shipping = null;
      if (subtotal !== null) {
        shipping = subtotal >= freeShippingThreshold ? 0 : shippingFee;
      }
      let shippingLabel = 'Unavailable';
      if (shipping === 0) shippingLabel = 'Free';
      else if (shipping !== null) shippingLabel = formatPrice(shipping, currency);
      standardContent.querySelector('.checkout-choice-price').textContent = shippingLabel;
      subtotalRow.querySelector('strong').textContent = subtotal === null
        ? 'Unavailable'
        : formatPrice(subtotal, currency);
      shippingRow.querySelector('strong').textContent = shippingLabel;
      totalRow.querySelector('strong').textContent = subtotal === null
        ? 'Unavailable'
        : formatPrice(subtotal + shipping, currency);
      summaryItems.replaceChildren(...activeItems.map(({ item, product }) => {
        const row = createElement('li', 'checkout-summary-item');
        row.append(
          createElement('span', '', `${product.name} x ${item.quantity}`),
          createElement(
            'strong',
            '',
            product.price === null || !product.currency
              ? 'Price unavailable'
              : formatPrice(product.price * item.quantity, product.currency),
          ),
        );
        return row;
      }));
      reviewItems.replaceChildren(...activeItems.map(({ item, product }) => {
        const row = createElement('li', '', `${product.name} x ${item.quantity}`);
        return row;
      }));

      const unavailable = activeItems.find(({ item, product }) => (
        product.stock !== null && product.stock < item.quantity
      ));
      canPlaceOrder = hasConsistentPricing && !unavailable;
      if (hasUnavailablePricing) {
        cartIssue = 'Product price or currency is missing from the index. Update metadata and reindex before checkout.';
      } else if (currencies.size > 1) {
        cartIssue = 'Products in different currencies cannot be checked out together.';
      } else if (unavailable) {
        cartIssue = `There is not enough stock for ${unavailable.product.name}. Update your cart to continue.`;
      } else {
        cartIssue = '';
      }
      showMessage(cartIssue);
      layout.hidden = false;
      emptyState.hidden = true;
      nextButton.disabled = !canPlaceOrder;
      placeOrderButton.disabled = !canPlaceOrder;
      updateReview();
    } catch (error) {
      canPlaceOrder = false;
      cartIssue = error.message || 'Cart details could not be loaded.';
      placeOrderButton.disabled = true;
      nextButton.disabled = true;
      layout.hidden = true;
      emptyState.hidden = false;
      emptyHeading.textContent = 'Checkout is temporarily unavailable';
      emptyDescription.textContent = 'Please return to your cart and try again.';
      showMessage(cartIssue);
    }
  };

  const validateStep = () => {
    const invalid = [...steps[currentStep].querySelectorAll('input[required]')]
      .find((input) => !input.checkValidity());
    if (!invalid) return true;
    invalid.reportValidity();
    return false;
  };

  const goToNextStep = () => {
    if (!validateStep()) return;
    setStep(Math.min(currentStep + 1, steps.length - 1));
  };

  const placeOrder = async () => {
    if (!canPlaceOrder) {
      showMessage(cartIssue || 'Product pricing is unavailable for this order.');
      return;
    }
    const invalid = [...form.querySelectorAll('input[required]')]
      .find((input) => !input.checkValidity());
    if (invalid) {
      const invalidStep = Number(invalid.closest('.checkout-step')?.dataset.step) || 0;
      setStep(invalidStep);
      invalid.reportValidity();
      return;
    }

    let latestCart;
    try {
      latestCart = getCart();
    } catch (error) {
      showMessage(error.message || 'Your cart could not be verified.');
      placeOrderButton.disabled = false;
      return;
    }
    const cartChanged = latestCart.length !== savedCart.length
      || latestCart.some((item, index) => (
        item.id !== savedCart[index]?.id || item.quantity !== savedCart[index]?.quantity
      ));
    if (cartChanged) {
      refreshCart();
      setStep(steps.length - 1);
      showMessage('Your cart changed. Review the updated order before placing it.');
      return;
    }

    const customer = {
      firstName: getFormValue(form, 'firstName'),
      lastName: getFormValue(form, 'lastName'),
      email: getFormValue(form, 'email'),
      phone: getFormValue(form, 'phone'),
      address1: getFormValue(form, 'address1'),
      address2: getFormValue(form, 'address2'),
      city: getFormValue(form, 'city'),
      state: getFormValue(form, 'state'),
      postalCode: getFormValue(form, 'postalCode'),
      country: 'India',
    };
    const subtotal = activeItems.reduce((total, { item, product }) => (
      total + product.price * item.quantity
    ), 0);
    const shipping = subtotal >= freeShippingThreshold ? 0 : shippingFee;
    const orderItems = activeItems.map(({ item, product }) => ({
      id: item.id,
      name: product.name,
      quantity: item.quantity,
      unitPrice: product.price,
      currency: product.currency,
    }));

    placeOrderButton.disabled = true;
    try {
      const savedProfile = saveCustomerProfile(customer);
      const order = saveOrder({
        customer: {
          firstName: savedProfile.firstName,
          lastName: savedProfile.lastName,
          email: savedProfile.email,
          phone: savedProfile.phone,
        },
        shippingAddress: {
          address1: savedProfile.address1,
          address2: savedProfile.address2,
          city: savedProfile.city,
          state: savedProfile.state,
          postalCode: savedProfile.postalCode,
          country: savedProfile.country,
        },
        shippingMethod: 'Standard delivery',
        paymentMethod: 'Cash on delivery (demo)',
        status: 'Processing',
        items: orderItems,
        currency: activeItems[0].product.currency,
        subtotal,
        shipping,
        total: subtotal + shipping,
      });
      let cartClearError = '';
      try {
        clearCart();
      } catch (error) {
        cartClearError = ` The cart could not be cleared (${error.message || 'storage error'}). Check My Account before retrying.`;
      }
      const confirmation = createElement('section', 'checkout-success');
      confirmation.setAttribute('aria-labelledby', 'checkout-success-heading');
      const successHeading = createElement('h1', '', 'Order placed');
      successHeading.id = 'checkout-success-heading';
      const successMessage = createElement(
        'p',
        '',
        `Order ${order.id} is saved in this browser. No payment was processed.${cartClearError}`,
      );
      const orderTotal = createElement(
        'p',
        'checkout-success-total',
        `Order total: ${formatPrice(order.total, order.currency)}`,
      );
      const accountLink = createElement('a', 'checkout-success-link', 'View My Account');
      accountLink.href = '/my-account';
      const shopLink = createElement('a', 'checkout-success-link checkout-success-secondary', 'Continue shopping');
      shopLink.href = '/products';
      confirmation.append(successHeading, successMessage, orderTotal, accountLink, shopLink);
      block.replaceChildren(confirmation);
    } catch (error) {
      showMessage(error.message || 'Your order could not be saved.');
      placeOrderButton.disabled = false;
    }
  };

  form.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button || !form.contains(button)) return;
    if (button.dataset.action === 'next') {
      goToNextStep();
    } else if (button.dataset.action === 'previous') {
      setStep(Math.max(currentStep - 1, 0));
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (currentStep !== steps.length - 1) {
      goToNextStep();
      return;
    }
    placeOrder();
  });

  form.addEventListener('input', updateReview);
  form.addEventListener('change', updateReview);

  setStep(0);
  if (profileError) {
    layout.hidden = true;
    showMessage(profileError);
    emptyState.hidden = false;
    emptyHeading.textContent = 'Checkout is temporarily unavailable';
    emptyDescription.textContent = 'Please return to your cart and try again.';
    return;
  }

  try {
    const cartItems = getCart();
    const resolvedProducts = await Promise.all(cartItems.map((item) => getProductByPath(item.id)));
    products = cartItems.map((item, index) => (
      resolvedProducts[index] || { ...item.product, id: item.id }
    ));
    refreshCart();
  } catch (error) {
    layout.hidden = true;
    showMessage(error.message || 'Checkout product details could not be loaded.');
    emptyState.hidden = false;
    emptyHeading.textContent = 'Checkout is temporarily unavailable';
    emptyDescription.textContent = 'Please return to your cart and try again.';
  }
}
