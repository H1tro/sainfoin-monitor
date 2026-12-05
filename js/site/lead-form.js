// Форма заявки на странице «Контакты». Сервера пока нет (фаза 2), поэтому заявка
// сохраняется только в этом браузере, и пользователь видит это прямо в ответе формы.
const LeadForm = (() => {
  const STORAGE_KEY = 'sainfoin-ai.leads.v1';
  const KNOWN_ROLES = ['farmer', 'beekeeper', 'organization'];
  // Телефон КР или e-mail: проверяем только грубо, чтобы поймать опечатки.
  const PHONE_PATTERN = /^\+?[\d\s()-]{9,18}$/;
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function selectRoleFromAddress(form) {
    const role = new URLSearchParams(window.location.search).get('role');
    if (KNOWN_ROLES.includes(role)) {
      form.elements.role.value = role;
    }
  }

  function readLead(form) {
    const formData = new FormData(form);
    const readText = (name) => String(formData.get(name) || '').trim();
    return {
      role: readText('role'),
      name: readText('name'),
      region: readText('region'),
      areaHa: readText('areaHa'),
      contact: readText('contact'),
      comment: readText('comment'),
      createdAt: new Date().toISOString(),
    };
  }

  function validateLead(lead) {
    if (!KNOWN_ROLES.includes(lead.role)) {
      return 'Выберите, кто вы: фермер, пасечник или организация.';
    }
    if (lead.name.length < 2) {
      return 'Укажите имя или название организации.';
    }
    const isContactValid = PHONE_PATTERN.test(lead.contact) || EMAIL_PATTERN.test(lead.contact);
    if (!isContactValid) {
      return `Контакт «${lead.contact}» не похож на телефон или e-mail.`;
    }
    const areaHa = Number(lead.areaHa.replace(',', '.'));
    if (lead.areaHa !== '' && !(Number.isFinite(areaHa) && areaHa >= 0 && areaHa <= 100000)) {
      return `Площадь: недопустимое значение ${lead.areaHa} (ожидается от 0 до 100 000 га).`;
    }
    return '';
  }

  function saveLead(lead) {
    const savedLeads = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...savedLeads, lead]));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const lead = readLead(form);
    const errorMessage = validateLead(lead);
    document.getElementById('lead-error').textContent = errorMessage;
    if (errorMessage) {
      return;
    }
    try {
      saveLead(lead);
    } catch (error) {
      console.error(`Не удалось сохранить заявку в localStorage (${STORAGE_KEY})`, error);
      document.getElementById('lead-error').textContent =
        'Не удалось сохранить заявку в браузере. Проверьте, не включён ли приватный режим.';
      return;
    }
    form.hidden = true;
    document.getElementById('lead-success').hidden = false;
  }

  function init() {
    const form = document.getElementById('lead-form');
    if (!form) {
      return;
    }
    selectRoleFromAddress(form);
    form.addEventListener('submit', handleSubmit);
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', LeadForm.init);
