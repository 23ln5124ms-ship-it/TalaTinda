/* app.js: login, navigation shell, routing, start-up */
function logout() {
  state.token = null; state.user = null;
  localStorage.removeItem('tt_token');
  destroyChart();
  history.replaceState(null, '', location.pathname);
  renderLogin();
}

function renderLogin(message = '') {
  document.title = 'Log in · TalaTinda';
  $('#app').innerHTML = `<main id="main" style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:1.5rem;background:var(--cream)">
    <form id="lf" class="card" style="width:100%;max-width:440px;padding:2rem" novalidate>
      <div class="center mb-6"><span class="logo-mark">${ic('store')}</span>
        <h1 class="page-title mt-4" style="font-size:28px">TalaTinda</h1>
        <p class="text-mute mt-1"><em>Bawat Tinda, May Tala.</em></p><div style="height:4px;width:40px;background:var(--gold);border-radius:4px;margin:.9rem auto 0"></div></div>
      ${message ? `<p class="form-error" role="alert" style="margin-bottom:1rem">${ic('circle-alert')}<span>${esc(message)}</span></p>` : ''}
      ${field('Email', (id, a) => `<input class="input" id="${id}" name="email" type="email" required autocomplete="username" autofocus ${a}>`)}
      <div class="mt-4">${field('Password', (id, a) => `<div class="input-wrap"><input class="input" style="padding-left:.9rem;padding-right:3.2rem" id="${id}" name="password" type="password" required autocomplete="current-password" ${a}>
        <button type="button" class="btn btn-light btn-icon btn-sm input-btn" id="eye" aria-label="Show password" aria-pressed="false">${ic('eye')}</button></div>`)}</div>
      <p class="form-error" role="alert"></p>
      <button class="btn btn-lg w-full mt-6" type="submit" data-busy="Logging in…">Log in</button></form></main>`;
  $('#eye').onclick = () => {
    const i = $('[name=password]'), show = i.type === 'password';
    i.type = show ? 'text' : 'password';
    $('#eye').setAttribute('aria-pressed', show); $('#eye').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    $('#eye').innerHTML = ic(show ? 'eye-off' : 'eye');
  };
  onSubmit($('#lf'), async (fd) => {
    const email = String(fd.get('email') || '').trim(), password = String(fd.get('password') || '');
    if (!email || !password) throw new Error('Enter your email and password.');
    const r = await api('/auth/login', { method: 'POST', body: { email, password } });
    state.token = r.token; state.user = r.user;
    localStorage.setItem('tt_token', r.token);
    location.hash = '#/dashboard';
    renderShell();
  });
}

const routes = {
  dashboard: { label: 'Dashboard', icon: 'layout-dashboard', view: viewDashboard },
  sales: { label: 'New sale', icon: 'shopping-cart', view: viewSale },
  history: { label: 'Sales', icon: 'receipt', view: viewHistory },
  products: { label: 'Products', icon: 'package', view: viewProducts },
  customers: { label: 'Utang', icon: 'book-open', view: viewCustomers },
  stock: { label: 'Stock', icon: 'boxes', owner: true, view: viewStock },
  reports: { label: 'Reports', icon: 'chart-column', owner: true, view: viewReports },
  users: { label: 'Users', icon: 'users', owner: true, view: viewUsers },
};

function renderShell() {
  const items = Object.entries(routes).filter(([, r]) => !r.owner || isOwner());
  $('#app').innerHTML = `<header class="topbar"><div class="topbar-in">
      <a href="#/dashboard" class="brand" aria-label="TalaTinda home"><span class="logo-mark sm">${ic('store')}</span><span>TalaTinda</span></a>
      <nav class="nav" id="nav" aria-label="Main">${items.map(([k, r]) => `<a href="#/${k}" data-k="${k}" class="nav-link">${ic(r.icon)}<span>${r.label}</span></a>`).join('')}</nav>
      <div class="topbar-user"><span class="badge badge-gray role-badge">${state.user.role === 'owner' ? 'Owner' : 'Helper'}</span>
        <button class="btn btn-light btn-sm" id="lo" type="button" aria-label="Log out ${esc(state.user.name)}">${ic('log-out')}<span class="lo-text">Log out</span></button>
        <button class="btn btn-light btn-icon btn-sm burger" id="bg" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="nav">${ic('menu')}</button></div></div></header>
    <main id="main" class="page" tabindex="-1"></main>`;
  $('#lo').onclick = logout;
  $('#bg').onclick = () => {
    const open = $('#nav').classList.toggle('open');
    $('#bg').setAttribute('aria-expanded', open); $('#bg').setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  route();
}

async function route() {
  if (!state.user) return;
  closeLayer('dialog-root'); closeLayer('modal-root');
  let key = location.hash.replace('#/', '') || 'dashboard';
  if (!routes[key] || (routes[key].owner && !isOwner())) key = 'dashboard';
  $$('#nav a').forEach((a) => { const on = a.dataset.k === key; a.classList.toggle('active', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  $('#nav').classList.remove('open'); $('#bg').setAttribute('aria-expanded', 'false');
  document.title = `${routes[key].label} · TalaTinda`;
  destroyChart();
  const main = $('#main');
  main.innerHTML = skeleton();
  try {
    await routes[key].view(main);
    window.scrollTo(0, 0);
    const h = $('#page-h'); if (h) h.focus({ preventScroll: true });
  } catch (e) {
    main.innerHTML = `<div class="card">${empty('circle-alert', 'Could not load this page', e.message, `<button class="btn mt-2" type="button" id="retry">${ic('refresh-cw')}Try again</button>`)}</div>`;
    $('#retry').onclick = route;
  }
}
window.addEventListener('hashchange', route);

(async function init() {
  if (!state.token) return renderLogin();
  try { state.user = (await api('/auth/me')).user; renderShell(); } catch (_) { if (!state.user) renderLogin(); }
})();
