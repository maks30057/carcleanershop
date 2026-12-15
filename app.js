const CART_KEY = "carcleanershop-cart";
const ORDER_KEY = "carcleanershop-orders";
const MESSAGE_KEY = "carcleanershop-messages";

const TONES = {
  wash: ["#d7f26a", "#1c2820"],
  polish: ["#f3d27a", "#2c2416"],
  protect: ["#9fd4ff", "#142433"],
  interior: ["#f0c4b4", "#2c1d1a"],
  accessories: ["#e4ddd2", "#242220"],
  equipment: ["#c9d2dc", "#1a2128"],
};

function money(value) {
  return new Intl.NumberFormat("ru-UA", {
    style: "currency",
    currency: "UAH",
    maximumFractionDigits: 0,
  }).format(value);
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function readCart() {
  const data = readJson(CART_KEY, {});
  const cart = {};
  Object.entries(data).forEach(([id, qty]) => {
    const product = findProduct(id);
    const count = Number(qty);
    if (product && Number.isInteger(count) && count > 0) cart[id] = Math.min(count, product.stock);
  });
  return cart;
}

function writeCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadge();
}

function cartCount(cart = readCart()) {
  return Object.values(cart).reduce((sum, qty) => sum + qty, 0);
}

function cartLines() {
  return Object.entries(readCart())
    .map(([id, qty]) => ({ product: findProduct(id), qty }))
    .filter((line) => line.product);
}

function addToCart(id, qty = 1) {
  const product = findProduct(id);
  if (!product) return { ok: false, message: "Товар не найден." };
  const cart = readCart();
  const next = Math.min(product.stock, (cart[id] || 0) + qty);
  if (next === (cart[id] || 0)) {
    return { ok: false, message: "Больше этого товара сейчас нет на складе." };
  }
  cart[id] = next;
  writeCart(cart);
  return { ok: true, message: "Добавлено в корзину." };
}

function setQty(id, qty) {
  const product = findProduct(id);
  const cart = readCart();
  if (!product) return;
  if (qty <= 0) delete cart[id];
  else cart[id] = Math.min(product.stock, qty);
  writeCart(cart);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function art(product) {
  const [accent, ink] = TONES[product.category] || TONES.wash;
  const mark = escapeHtml(product.brand.slice(0, 2).toUpperCase());
  return `
    <svg viewBox="0 0 320 220" role="img" aria-label="">
      <rect width="320" height="220" rx="18" fill="${ink}"/>
      <rect x="108" y="36" width="104" height="148" rx="18" fill="${accent}"/>
      <rect x="132" y="22" width="56" height="22" rx="8" fill="${accent}"/>
      <rect x="126" y="78" width="68" height="8" rx="4" fill="${ink}" opacity="0.35"/>
      <text x="160" y="128" text-anchor="middle" font-family="Manrope, sans-serif" font-size="28" font-weight="700" fill="${ink}">${mark}</text>
    </svg>`;
}

function productCard(product) {
  const sale = product.oldPrice
    ? `<span class="price-old">${money(product.oldPrice)}</span>`
    : "";
  const badges = [
    product.hit ? `<span class="badge">Хит</span>` : "",
    product.oldPrice ? `<span class="badge badge-sale">Скидка</span>` : "",
  ].join("");
  return `
    <article class="card">
      <a class="card-media" href="product.html?id=${encodeURIComponent(product.id)}">
        ${badges}
        ${art(product)}
      </a>
      <div class="card-body">
        <p class="brand">${escapeHtml(product.brand)}</p>
        <h3><a href="product.html?id=${encodeURIComponent(product.id)}">${escapeHtml(product.name)}</a></h3>
        <p class="muted">${escapeHtml(product.blurb)}</p>
        <div class="card-row">
          <p class="price">${money(product.price)} <span>${escapeHtml(product.unit)}</span>${sale}</p>
          <button class="btn btn-small" type="button" data-add="${escapeHtml(product.id)}">В корзину</button>
        </div>
      </div>
    </article>`;
}

function params() {
  return new URLSearchParams(location.search);
}

function showToast(message) {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function updateCartBadge() {
  document.querySelectorAll("[data-cart-count]").forEach((node) => {
    const count = cartCount();
    node.textContent = String(count);
    node.hidden = count === 0;
  });
}

function renderChrome() {
  const page = document.body.dataset.page;
  const header = document.getElementById("app-header");
  const footer = document.getElementById("app-footer");
  if (!header || !footer) return;

  const cats = CATEGORIES.map(
    (item) =>
      `<a href="catalog.html?cat=${item.id}" ${page === "catalog" ? "" : ""}>${item.title}</a>`
  ).join("");

  header.innerHTML = `
    <div class="topbar">
      <div class="container topbar-row">
        <p>0800 30 20 10 · доставка по Украине · демо-магазин</p>
        <button class="linkish" type="button" data-open-callback>Перезвонить</button>
      </div>
    </div>
    <div class="header-main">
      <div class="container header-row">
        <a class="logo" href="index.html">Car<span>Cleaner</span>Shop</a>
        <form class="search" id="search-form" role="search">
          <label class="sr-only" for="q">Поиск</label>
          <input id="q" name="q" type="search" placeholder="Пена, керамика, микрофибра" value="${escapeHtml(params().get("q") || "")}">
          <button class="btn" type="submit">Найти</button>
        </form>
        <a class="cart-link" href="cart.html">Корзина <span data-cart-count hidden>0</span></a>
        <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Меню</button>
      </div>
    </div>
    <nav class="site-nav" id="site-nav">
      <div class="container nav-row">
        <a href="catalog.html" ${page === "catalog" ? 'aria-current="page"' : ""}>Каталог</a>
        ${cats}
        <a href="about.html" ${page === "about" ? 'aria-current="page"' : ""}>О нас</a>
        <a href="contacts.html" ${page === "contacts" ? 'aria-current="page"' : ""}>Контакты</a>
      </div>
    </nav>`;

  footer.innerHTML = `
    <footer class="site-footer">
      <div class="container footer-grid">
        <div>
          <a class="logo" href="index.html">Car<span>Cleaner</span>Shop</a>
          <p>Автокосметика и аксессуары для мойки, полировки и защиты. Цены и остатки демонстрационные, заказы не уходят на сервер.</p>
        </div>
        <div>
          <h2>Покупателям</h2>
          <a href="catalog.html">Каталог</a>
          <a href="cart.html">Корзина</a>
          <a href="about.html">О магазине</a>
        </div>
        <div>
          <h2>Контакты</h2>
          <p>0800 30 20 10</p>
          <p>hello@carcleanershop.demo</p>
          <p>Киев, бул. Демонстрационный, 12</p>
          <p>Пн–Сб, 09:00–19:00</p>
        </div>
      </div>
    </footer>
    <div class="modal" id="callback-modal" hidden>
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="callback-title">
        <button class="modal-close" type="button" data-close-modal aria-label="Закрыть">×</button>
        <h2 id="callback-title">Заказать звонок</h2>
        <p class="muted">Оставьте номер. В этой демо-версии заявка сохранится только в браузере.</p>
        <form id="callback-form">
          <label>Имя<input name="name" required maxlength="80" autocomplete="name"></label>
          <label>Телефон<input name="phone" required inputmode="tel" autocomplete="tel" placeholder="+380"></label>
          <button class="btn" type="submit">Жду звонка</button>
          <p class="form-note" data-form-note></p>
        </form>
      </div>
    </div>`;

  updateCartBadge();
  bindChrome();
}

function bindChrome() {
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");
  toggle?.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  document.getElementById("search-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const q = new FormData(event.currentTarget).get("q").toString().trim();
    const next = new URL("catalog.html", location.href);
    if (q) next.searchParams.set("q", q);
    if (document.body.dataset.page === "catalog") {
      const currentCat = params().get("cat");
      if (currentCat) next.searchParams.set("cat", currentCat);
      history.pushState({}, "", next.pathname + next.search);
      renderCatalog();
      return;
    }
    location.href = next.pathname + next.search;
  });

  document.body.addEventListener("click", (event) => {
    const add = event.target.closest("[data-add]");
    if (!add) return;
    const result = addToCart(add.dataset.add, 1);
    showToast(result.message);
    if (document.body.dataset.page === "cart") renderCart();
    if (document.body.dataset.page === "product") renderProduct();
  });

  document.querySelector("[data-open-callback]")?.addEventListener("click", () => {
    document.getElementById("callback-modal").hidden = false;
  });
  document.querySelectorAll("[data-close-modal]").forEach((button) => {
    button.addEventListener("click", closeModal);
  });
  document.getElementById("callback-modal")?.addEventListener("click", (event) => {
    if (event.target.id === "callback-modal") closeModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeModal();
  });
  document.getElementById("callback-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const note = form.querySelector("[data-form-note]");
    const name = form.name.value.trim();
    const phone = form.phone.value.trim();
    if (!validPhone(phone)) {
      note.textContent = "Введите телефон минимум из 10 цифр.";
      return;
    }
    const messages = readJson(MESSAGE_KEY, []);
    messages.push({ type: "callback", name, phone, at: new Date().toISOString() });
    localStorage.setItem(MESSAGE_KEY, JSON.stringify(messages));
    form.reset();
    note.textContent = "Заявка сохранена в этом браузере.";
  });
}

function closeModal() {
  const modal = document.getElementById("callback-modal");
  if (modal) modal.hidden = true;
}

function validPhone(value) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15;
}

function renderHome() {
  const hits = document.getElementById("hits");
  const cats = document.getElementById("home-cats");
  if (!hits || !cats) return;
  hits.innerHTML = CATALOG.filter((item) => item.hit).map(productCard).join("");
  cats.innerHTML = CATEGORIES.map(
    (item) => `
      <a class="cat-tile" href="catalog.html?cat=${item.id}">
        <span>${escapeHtml(item.title)}</span>
        <small>${escapeHtml(item.text)}</small>
      </a>`
  ).join("");
}

function filteredProducts() {
  const query = (params().get("q") || "").trim().toLowerCase();
  const cat = params().get("cat") || "";
  const sort = params().get("sort") || "popular";
  let items = CATALOG.filter((item) => {
    const haystack = `${item.name} ${item.brand} ${item.blurb} ${item.sku}`.toLowerCase();
    const matchesQuery = !query || haystack.includes(query);
    const matchesCat = !cat || item.category === cat;
    return matchesQuery && matchesCat;
  });
  items.sort((a, b) => {
    if (sort === "price-asc") return a.price - b.price;
    if (sort === "price-desc") return b.price - a.price;
    if (sort === "name") return a.name.localeCompare(b.name, "ru");
    return Number(b.hit) - Number(a.hit) || a.name.localeCompare(b.name, "ru");
  });
  return items;
}

function renderCatalog() {
  const grid = document.getElementById("catalog-grid");
  const title = document.getElementById("catalog-title");
  const summary = document.getElementById("catalog-summary");
  const filters = document.getElementById("filters");
  const sort = document.getElementById("sort");
  if (!grid) return;

  const cat = params().get("cat") || "";
  const query = params().get("q") || "";
  const items = filteredProducts();
  title.textContent = cat ? categoryTitle(cat) : "Каталог";
  const bits = [`${items.length} товаров`];
  if (query) bits.push(`по запросу «${query}»`);
  summary.textContent = bits.join(" ");
  if (sort) sort.value = params().get("sort") || "popular";

  filters.innerHTML = `
    <a class="${cat ? "" : "is-active"}" href="catalog.html${query ? `?q=${encodeURIComponent(query)}` : ""}">Все</a>
    ${CATEGORIES.map((item) => {
      const next = new URLSearchParams();
      next.set("cat", item.id);
      if (query) next.set("q", query);
      return `<a class="${cat === item.id ? "is-active" : ""}" href="catalog.html?${next.toString()}">${escapeHtml(item.title)}</a>`;
    }).join("")}`;

  grid.innerHTML = items.length
    ? items.map(productCard).join("")
    : `<p class="empty">Ничего не нашлось. Попробуйте другое слово или <a href="catalog.html">весь каталог</a>.</p>`;

  const search = document.getElementById("q");
  if (search) search.value = query;
}

function renderProduct() {
  const root = document.getElementById("product-root");
  if (!root) return;
  const product = findProduct(params().get("id"));
  if (!product) {
    root.innerHTML = `<p class="empty">Такого товара нет. <a href="catalog.html">Вернуться в каталог</a>.</p>`;
    document.title = "Товар не найден — CarCleanerShop";
    return;
  }
  document.title = `${product.name} — CarCleanerShop`;
  const inCart = readCart()[product.id] || 0;
  const price = product.oldPrice
    ? `<p class="price price-lg">${money(product.price)} <span class="price-old">${money(product.oldPrice)}</span></p>`
    : `<p class="price price-lg">${money(product.price)}</p>`;
  root.innerHTML = `
    <p class="crumbs"><a href="index.html">Главная</a> / <a href="catalog.html?cat=${product.category}">${escapeHtml(categoryTitle(product.category))}</a> / ${escapeHtml(product.name)}</p>
    <div class="product">
      <div class="product-art">${art(product)}</div>
      <div>
        <p class="brand">${escapeHtml(product.brand)} · ${escapeHtml(product.sku)}</p>
        <h1>${escapeHtml(product.name)}</h1>
        ${price}
        <p>${escapeHtml(product.description)}</p>
        <p class="muted">На складе: ${product.stock} · в корзине: ${inCart}</p>
        <button class="btn" type="button" data-add="${escapeHtml(product.id)}">В корзину</button>
        <table class="specs">
          <tbody>
            ${product.specs.map(([name, value]) => `<tr><th>${escapeHtml(name)}</th><td>${escapeHtml(value)}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

function deliveryCost(method, subtotal) {
  if (subtotal === 0) return 0;
  if (method === "courier") return 150;
  if (method === "branch") return 80;
  return 0;
}

function renderCart() {
  const root = document.getElementById("cart-root");
  if (!root) return;
  const previous = document.getElementById("checkout-form");
  const saved = previous
    ? {
        name: previous.name.value,
        phone: previous.phone.value,
        city: previous.city.value,
        delivery: previous.delivery.value,
      }
    : null;
  const lines = cartLines();
  if (!lines.length) {
    root.innerHTML = `
      <h1>Корзина</h1>
      <p class="empty">Корзина пустая. В <a href="catalog.html">каталоге</a> есть пена, керамика и микрофибра.</p>`;
    return;
  }
  const subtotal = lines.reduce((sum, line) => sum + line.product.price * line.qty, 0);
  root.innerHTML = `
    <h1>Корзина</h1>
    <div class="cart-layout">
      <div class="cart-lines">
        ${lines
          .map(
            ({ product, qty }) => `
            <article class="line">
              <a href="product.html?id=${product.id}">${art(product)}</a>
              <div>
                <h2><a href="product.html?id=${product.id}">${escapeHtml(product.name)}</a></h2>
                <p class="muted">${escapeHtml(product.unit)} · ${money(product.price)}</p>
                <div class="qty">
                  <button type="button" data-qty="${product.id}" data-delta="-1" aria-label="Меньше">−</button>
                  <input value="${qty}" inputmode="numeric" aria-label="Количество" data-qty-input="${product.id}">
                  <button type="button" data-qty="${product.id}" data-delta="1" aria-label="Больше">+</button>
                </div>
              </div>
              <div class="line-end">
                <strong>${money(product.price * qty)}</strong>
                <button class="linkish" type="button" data-remove="${product.id}">Удалить</button>
              </div>
            </article>`
          )
          .join("")}
      </div>
      <form class="summary" id="checkout-form">
        <h2>Оформление</h2>
        <label>Имя<input name="name" required maxlength="80" autocomplete="name"></label>
        <label>Телефон<input name="phone" required inputmode="tel" autocomplete="tel" placeholder="+380"></label>
        <label>Город<input name="city" required maxlength="80" autocomplete="address-level2"></label>
        <label>Доставка
          <select name="delivery">
            <option value="pickup">Самовывоз, Киев — 0 грн</option>
            <option value="branch">Отделение — 80 грн</option>
            <option value="courier">Курьер — 150 грн</option>
          </select>
        </label>
        <p>Товары: <strong data-subtotal>${money(subtotal)}</strong></p>
        <p>Доставка: <strong data-delivery>${money(0)}</strong></p>
        <p class="total">Итого: <strong data-total>${money(subtotal)}</strong></p>
        <button class="btn" type="submit">Подтвердить заказ</button>
        <p class="form-note" data-form-note></p>
      </form>
    </div>`;

  const form = document.getElementById("checkout-form");
  if (saved) {
    form.name.value = saved.name;
    form.phone.value = saved.phone;
    form.city.value = saved.city;
    form.delivery.value = saved.delivery;
  }
  const refreshTotals = () => {
    const sub = cartLines().reduce((sum, line) => sum + line.product.price * line.qty, 0);
    const ship = deliveryCost(form.delivery.value, sub);
    form.querySelector("[data-subtotal]").textContent = money(sub);
    form.querySelector("[data-delivery]").textContent = money(ship);
    form.querySelector("[data-total]").textContent = money(sub + ship);
  };
  form.delivery.addEventListener("change", refreshTotals);
  root.querySelectorAll("[data-qty]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.qty;
      const current = readCart()[id] || 0;
      setQty(id, current + Number(button.dataset.delta));
      renderCart();
    });
  });
  root.querySelectorAll("[data-qty-input]").forEach((input) => {
    input.addEventListener("change", () => {
      const next = Number.parseInt(input.value, 10);
      setQty(input.dataset.qtyInput, Number.isFinite(next) ? next : 1);
      renderCart();
    });
  });
  root.querySelectorAll("[data-remove]").forEach((button) => {
    button.addEventListener("click", () => {
      setQty(button.dataset.remove, 0);
      renderCart();
    });
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const note = form.querySelector("[data-form-note]");
    const data = new FormData(form);
    const phone = data.get("phone").toString().trim();
    if (!validPhone(phone)) {
      note.textContent = "Введите телефон минимум из 10 цифр.";
      return;
    }
    const linesNow = cartLines();
    if (!linesNow.length) {
      renderCart();
      return;
    }
    const sub = linesNow.reduce((sum, line) => sum + line.product.price * line.qty, 0);
    const ship = deliveryCost(data.get("delivery").toString(), sub);
    const order = {
      id: `CC-${Date.now().toString().slice(-6)}`,
      name: data.get("name").toString().trim(),
      phone,
      city: data.get("city").toString().trim(),
      delivery: data.get("delivery").toString(),
      items: linesNow.map((line) => ({
        id: line.product.id,
        name: line.product.name,
        qty: line.qty,
        price: line.product.price,
      })),
      total: sub + ship,
      at: new Date().toISOString(),
    };
    const orders = readJson(ORDER_KEY, []);
    orders.push(order);
    localStorage.setItem(ORDER_KEY, JSON.stringify(orders));
    writeCart({});
    root.innerHTML = `
      <h1>Заказ ${escapeHtml(order.id)} принят</h1>
      <p>Спасибо, ${escapeHtml(order.name)}. Это демонстрация: заказ сохранён в браузере и никуда не отправлен.</p>
      <p class="total">Сумма: ${money(order.total)}</p>
      <a class="btn" href="catalog.html">Продолжить покупки</a>`;
  });
}

function renderContacts() {
  const form = document.getElementById("contact-form");
  if (!form) return;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const note = form.querySelector("[data-form-note]");
    const phone = form.phone.value.trim();
    if (!validPhone(phone)) {
      note.textContent = "Введите телефон минимум из 10 цифр.";
      return;
    }
    const messages = readJson(MESSAGE_KEY, []);
    messages.push({
      type: "contact",
      name: form.name.value.trim(),
      phone,
      message: form.message.value.trim(),
      at: new Date().toISOString(),
    });
    localStorage.setItem(MESSAGE_KEY, JSON.stringify(messages));
    form.reset();
    note.textContent = "Сообщение сохранено в этом браузере.";
  });
}

function boot() {
  renderChrome();
  const page = document.body.dataset.page;
  if (page === "home") renderHome();
  if (page === "catalog") {
    renderCatalog();
    document.getElementById("sort")?.addEventListener("change", (event) => {
      const next = new URL(location.href);
      next.searchParams.set("sort", event.target.value);
      history.pushState({}, "", next.pathname + next.search);
      renderCatalog();
    });
    window.addEventListener("popstate", renderCatalog);
  }
  if (page === "product") renderProduct();
  if (page === "cart") renderCart();
  if (page === "contacts") renderContacts();
}

document.addEventListener("DOMContentLoaded", boot);
