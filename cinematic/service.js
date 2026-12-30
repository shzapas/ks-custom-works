(() => {
  const root = document.querySelector('.ks-service');
  const filters = root.querySelectorAll('[data-price-filter]');
  const rows = root.querySelectorAll('[data-price-category]');
  const form = root.querySelector('#booking-form');
  const {name, phone, vehicle, service, notes} = Object.fromEntries(
    Array.from(form.querySelectorAll('[name]'), field => [field.name, field])
  );
  const draft = form.querySelector('#contact-text');
  const status = form.querySelector('#booking-status');
  function compose() {
    draft.value = [
      'Здравствуйте! Хочу проконсультироваться по ремонту автомобиля.',
      'Услуга: ' + service.selectedOptions[0].textContent,
      vehicle.value.trim() && 'Автомобиль: ' + vehicle.value.trim(),
      notes.value.trim() && 'Описание: ' + notes.value.trim(),
      name.value.trim() && 'Имя: ' + name.value.trim(),
      phone.value.trim() && 'Телефон: ' + phone.value.trim()
    ].filter(Boolean).join('\n');
    status.textContent = '';
  }
  form.addEventListener('input', compose);
  window.addEventListener('pageshow', compose);
  form.querySelector('#copy-contact').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      status.textContent = 'Черновик скопирован.';
    } catch {
      draft.focus();
      draft.select();
      status.textContent = 'Скопируйте выделенный текст вручную.';
    }
  });
  for (const link of root.querySelectorAll('[data-book]')) {
    link.addEventListener('click', () => {
      service.value = link.dataset.book;
      compose();
    });
  }
  for (const button of filters) {
    button.addEventListener('click', () => {
      const category = button.dataset.priceFilter;
      for (const item of filters) item.setAttribute('aria-pressed', String(item === button));
      for (const row of rows) row.hidden = category !== 'all' && row.dataset.priceCategory !== category;
    });
  }
  compose();
  form.hidden = false;
  root.querySelector('.ks-filters').hidden = false;
})();
