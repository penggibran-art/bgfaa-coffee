"use strict";
/* ============================================================
   BGFAA Coffee — Pesan dari Meja
   Satu aplikasi: Pelanggan, Kasir, Admin.
   Data: Supabase bila config.js sudah diisi; bila belum,
   otomatis MODE DEMO LOKAL (localStorage, satu browser).
   ============================================================ */

/* ---------------- Data bawaan (seed) ---------------- */
const CATEGORIES = ["Kopi", "Non-Kopi", "Makanan", "Cemilan"];
const TABLE_COUNT = 12;

const SEED_MENU = [
  { name: "Kopi Sanger", category: "Kopi", price: 15000, description: "Kopi susu kental manis khas Aceh, diseduh pekat.", available: true, sort: 1 },
  { name: "Kopi Tubruk Gayo", category: "Kopi", price: 12000, description: "Kopi arabika Gayo diseduh tubruk, pahit mantap.", available: true, sort: 2 },
  { name: "Kopi Khop", category: "Kopi", price: 15000, description: "Kopi terbalik khas Meulaboh, diminum pakai sedotan dari bawah gelas.", available: true, sort: 3 },
  { name: "Es Kopi Gayo", category: "Kopi", price: 18000, description: "Es kopi arabika Gayo dengan gula aren.", available: true, sort: 4 },
  { name: "Teh Tarik", category: "Non-Kopi", price: 12000, description: "Teh susu ditarik sampai berbusa, manis gurih.", available: true, sort: 5 },
  { name: "Jus Alpukat", category: "Non-Kopi", price: 15000, description: "Alpukat segar diblender dengan susu coklat.", available: true, sort: 6 },
  { name: "Es Lemon Tea", category: "Non-Kopi", price: 10000, description: "Teh lemon segar pelepas dahaga.", available: true, sort: 7 },
  { name: "Nasi Goreng Aceh", category: "Makanan", price: 25000, description: "Nasi goreng rempah Aceh dengan telur dan kerupuk.", available: true, sort: 8 },
  { name: "Mie Aceh Goreng", category: "Makanan", price: 28000, description: "Mie kuning tebal bumbu kari Aceh, pedas gurih.", available: true, sort: 9 },
  { name: "Indomie Goreng Telur", category: "Makanan", price: 15000, description: "Indomie goreng plus telur mata sapi.", available: true, sort: 10 },
  { name: "Indomie Rebus Telur", category: "Makanan", price: 15000, description: "Indomie rebus kuah hangat plus telur.", available: true, sort: 11 },
  { name: "Ayam Geprek + Nasi", category: "Makanan", price: 20000, description: "Ayam crispy digeprek sambal bawang, pakai nasi.", available: true, sort: 12 },
  { name: "Pisang Goreng", category: "Cemilan", price: 12000, description: "Pisang goreng crispy, isi 4 potong.", available: true, sort: 13 },
  { name: "Roti Bakar Coklat Keju", category: "Cemilan", price: 15000, description: "Roti bakar isi coklat dan keju parut.", available: true, sort: 14 },
  { name: "Kentang Goreng", category: "Cemilan", price: 15000, description: "Kentang goreng renyah dengan saus sambal.", available: true, sort: 15 },
];

// Akun bawaan MODE DEMO LOKAL — sama dengan seed di supabase-schema.sql.
// Ganti kata sandinya dari panel Admin setelah masuk.
const SEED_STAFF = [
  { id: 1, username: "admin", password: "admin123", role: "admin", display_name: "Admin / Pemilik" },
  { id: 2, username: "kasir", password: "kasir123", role: "kasir", display_name: "Kasir" },
];

const SEED_SETTINGS = {
  shop_name: "BGFAA Coffee",
  tagline: "Bek peugah dro peucandu, nyoe lam kupi manteng na saka",
};

/* ---------------- Utilitas ---------------- */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const rp = (n) => "Rp" + Number(n || 0).toLocaleString("id-ID");
const esc = (s) =>
  String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
const initials = (name) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const newOrderCode = () => "BGF-" + Math.floor(1000 + Math.random() * 9000);
const fmtTime = (iso) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function toast(msg) {
  const stack = $("#toast-stack");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

/* ============================================================
   LAPISAN DATA
   ============================================================ */
const LS = {
  menu: "bgfaa_menu",
  orders: "bgfaa_orders",
  staff: "bgfaa_staff",
  settings: "bgfaa_settings",
};
const lsGet = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
};
const lsSet = (key, val) => {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* abaikan */ }
};

const cfg = window.BGFAA_CONFIG || {};
const supabaseConfigured =
  typeof cfg.SUPABASE_URL === "string" &&
  cfg.SUPABASE_URL.startsWith("http") &&
  typeof cfg.SUPABASE_ANON_KEY === "string" &&
  cfg.SUPABASE_ANON_KEY.length > 20 &&
  !cfg.SUPABASE_URL.includes("ISI-DI-SINI");

let sb = null; // klien Supabase
if (supabaseConfigured && window.supabase) {
  try {
    sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  } catch (e) {
    sb = null;
  }
}
const MODE = sb ? "supabase" : "lokal";

const DB = {
  /* ---------- Menu ---------- */
  async getMenu() {
    if (MODE === "supabase") {
      const { data, error } = await sb.from("menu_items").select("*").order("sort", { ascending: true });
      if (error) throw error;
      return data || [];
    }
    if (!localStorage.getItem(LS.menu)) {
      lsSet(LS.menu, SEED_MENU.map((m, i) => ({ ...m, id: i + 1 })));
    }
    return lsGet(LS.menu, []);
  },
  async saveMenuItem(item) {
    if (MODE === "supabase") {
      if (item.id) {
        const { error } = await sb.from("menu_items").update(item).eq("id", item.id);
        if (error) throw error;
      } else {
        const { error } = await sb.from("menu_items").insert(item);
        if (error) throw error;
      }
      return;
    }
    const menu = lsGet(LS.menu, []);
    if (item.id) {
      const idx = menu.findIndex((m) => m.id === item.id);
      if (idx >= 0) menu[idx] = { ...menu[idx], ...item };
    } else {
      item.id = menu.reduce((mx, m) => Math.max(mx, m.id || 0), 0) + 1;
      menu.push(item);
    }
    lsSet(LS.menu, menu);
  },
  async deleteMenuItem(id) {
    if (MODE === "supabase") {
      const { error } = await sb.from("menu_items").delete().eq("id", id);
      if (error) throw error;
      return;
    }
    lsSet(LS.menu, lsGet(LS.menu, []).filter((m) => m.id !== id));
  },

  /* ---------- Pesanan ---------- */
  async addOrder(order) {
    if (MODE === "supabase") {
      const { data, error } = await sb.from("orders").insert(order).select().single();
      if (error) throw error;
      return data;
    }
    const orders = lsGet(LS.orders, []);
    const saved = { ...order, id: "lokal-" + Date.now(), created_at: new Date().toISOString() };
    orders.unshift(saved);
    lsSet(LS.orders, orders);
    return saved;
  },
  async getOrders() {
    if (MODE === "supabase") {
      const { data, error } = await sb
        .from("orders").select("*")
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data || [];
    }
    return lsGet(LS.orders, []);
  },
  async setOrderStatus(id, status) {
    if (MODE === "supabase") {
      const { error } = await sb.from("orders").update({ status }).eq("id", id);
      if (error) throw error;
      return;
    }
    const orders = lsGet(LS.orders, []);
    const o = orders.find((x) => x.id === id);
    if (o) o.status = status;
    lsSet(LS.orders, orders);
  },
  // Panggil cb(orderBaru) setiap ada pesanan INSERT baru.
  subscribeOrders(onInsert, onAnyChange) {
    if (MODE === "supabase") {
      const channel = sb
        .channel("orders-watch")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" },
          (payload) => onInsert(payload.new))
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders" },
          () => onAnyChange && onAnyChange())
        .subscribe();
      return () => { try { sb.removeChannel(channel); } catch (e) { /* abaikan */ } };
    }
    // Mode lokal: pantau localStorage (tab lain) + polling ringan.
    let lastIds = new Set(lsGet(LS.orders, []).map((o) => o.id));
    const check = () => {
      const orders = lsGet(LS.orders, []);
      orders.forEach((o) => {
        if (!lastIds.has(o.id)) onInsert(o);
      });
      lastIds = new Set(orders.map((o) => o.id));
      if (onAnyChange) onAnyChange();
    };
    const timer = setInterval(check, 2500);
    window.addEventListener("storage", check);
    return () => { clearInterval(timer); window.removeEventListener("storage", check); };
  },

  /* ---------- Staf ---------- */
  async staffLogin(username, password) {
    if (MODE === "supabase") {
      const { data, error } = await sb
        .from("staff_users").select("*")
        .eq("username", username).eq("password", password)
        .maybeSingle();
      if (error) throw error;
      return data || null;
    }
    if (!localStorage.getItem(LS.staff)) lsSet(LS.staff, SEED_STAFF);
    return lsGet(LS.staff, []).find((u) => u.username === username && u.password === password) || null;
  },
  async changePassword(userId, oldPw, newPw) {
    if (MODE === "supabase") {
      const { data, error } = await sb
        .from("staff_users").select("*").eq("id", userId).maybeSingle();
      if (error) throw error;
      if (!data || data.password !== oldPw) return false;
      const { error: e2 } = await sb.from("staff_users").update({ password: newPw }).eq("id", userId);
      if (e2) throw e2;
      return true;
    }
    const staff = lsGet(LS.staff, []);
    const u = staff.find((x) => x.id === userId);
    if (!u || u.password !== oldPw) return false;
    u.password = newPw;
    lsSet(LS.staff, staff);
    return true;
  },

  /* ---------- Pengaturan kedai ---------- */
  async getSettings() {
    if (MODE === "supabase") {
      const { data, error } = await sb.from("shop_settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data || { ...SEED_SETTINGS };
    }
    return lsGet(LS.settings, { ...SEED_SETTINGS });
  },
  async saveSettings(settings) {
    if (MODE === "supabase") {
      const { error } = await sb
        .from("shop_settings")
        .upsert({ id: 1, shop_name: settings.shop_name, tagline: settings.tagline });
      if (error) throw error;
      return;
    }
    lsSet(LS.settings, settings);
  },
};

/* ============================================================
   KEADAAN APLIKASI
   ============================================================ */
const state = {
  settings: { ...SEED_SETTINGS },
  table: null,              // nomor meja pelanggan
  menu: [],                 // semua item menu
  category: "Semua",
  cart: new Map(),          // id item -> { item, qty, note }
  pendingOrder: null,       // pesanan yang sedang menunggu pembayaran
  payTimer: null,
  paySecondsLeft: 0,
  session: null,            // { id, username, role, display_name }
  loginTarget: "kasir",     // halaman tujuan setelah login
  kasirOrders: [],
  kasirKnownIds: new Set(),
  kasirInitDone: false,
  currentReceipt: null,     // struk yang sedang dibuka kasir
  soundOn: false,
  audioCtx: null,
  unsubOrders: null,
};

/* ---------------- Struk (dipakai pelanggan & kasir) ---------------- */
function receiptHTML(order) {
  const items = (order.items || [])
    .map((it) => {
      const note = it.note ? `<div class="r-note">catatan: ${esc(it.note)}</div>` : "";
      return (
        `<div class="r-row"><span class="r-item-name">${esc(it.name)} x${it.qty}</span>` +
        `<span>${rp(it.price * it.qty)}</span></div>${note}`
      );
    })
    .join("");
  const nameRow = order.customer_name
    ? `<div class="r-row"><span>Nama</span><span>${esc(order.customer_name)}</span></div>`
    : "";
  return (
    `<div class="receipt">` +
    `<div class="r-head"><div class="r-shop">${esc(state.settings.shop_name).toUpperCase()}</div>` +
    `<div class="r-tag">${esc(state.settings.tagline)}</div></div>` +
    `<div class="r-line"></div>` +
    `<div class="r-row"><span>Kode</span><span>${esc(order.code)}</span></div>` +
    `<div class="r-row"><span>Meja</span><span>${esc(order.table_no)}</span></div>` +
    nameRow +
    `<div class="r-row"><span>Waktu</span><span>${esc(fmtTime(order.created_at || new Date().toISOString()))}</span></div>` +
    `<div class="r-row"><span>Bayar</span><span>${esc(order.payment_method || "QRIS (Simulasi)")}${order.payment_ref ? " · " + esc(order.payment_ref) : ""}</span></div>` +
    `<div class="r-line"></div>` +
    items +
    `<div class="r-line"></div>` +
    `<div class="r-row r-total"><span>TOTAL</span><span>${rp(order.total)}</span></div>` +
    `<div class="r-line"></div>` +
    `<div class="r-foot">*** LUNAS ***<br/>Terima kasih sudah mampir!<br/>Simpan struk ini sebagai bukti pembayaran.</div>` +
    `</div>`
  );
}

function receiptText(order) {
  const lines = [];
  lines.push(state.settings.shop_name.toUpperCase());
  lines.push(state.settings.tagline);
  lines.push("--------------------------------");
  lines.push("Kode   : " + order.code);
  lines.push("Meja   : " + order.table_no);
  if (order.customer_name) lines.push("Nama   : " + order.customer_name);
  lines.push("Waktu  : " + fmtTime(order.created_at || new Date().toISOString()));
  lines.push("Bayar  : " + (order.payment_method || "QRIS (Simulasi)"));
  lines.push("--------------------------------");
  (order.items || []).forEach((it) => {
    lines.push(it.name + " x" + it.qty + "  " + rp(it.price * it.qty));
    if (it.note) lines.push("  catatan: " + it.note);
  });
  lines.push("--------------------------------");
  lines.push("TOTAL  : " + rp(order.total));
  lines.push("*** LUNAS ***");
  lines.push("Terima kasih sudah mampir!");
  return lines.join("\n");
}

/* ---------------- QR (memakai qrcode-generator dari CDN) ---------------- */
function renderQR(el, text, cellSize) {
  el.innerHTML = "";
  if (typeof window.qrcode === "function") {
    try {
      const qr = window.qrcode(0, "M");
      qr.addData(text);
      qr.make();
      el.innerHTML = qr.createImgTag(cellSize || 5, 8);
      return true;
    } catch (e) { /* jatuh ke tampilan teks di bawah */ }
  }
  el.innerHTML = '<code style="word-break:break-all;font-size:11px">' + esc(text) + "</code>";
  return false;
}

/* ============================================================
   ALUR PELANGGAN
   ============================================================ */
function parseTableFromURL() {
  const read = (str) => {
    if (!str) return null;
    const m = String(str).match(/meja=(\d{1,2})/i) || String(str).match(/meja[-/](\d{1,2})/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n >= 1 && n <= TABLE_COUNT) return n;
    }
    return null;
  };
  return read(window.location.search) || read(window.location.hash);
}

function custStep(id) {
  ["cust-welcome", "cust-menu", "cust-pay", "cust-success"].forEach((s) =>
    $("#" + s).classList.toggle("hidden", s !== id)
  );
  window.scrollTo({ top: 0 });
}

function setTable(n, opts) {
  state.table = n;
  try { sessionStorage.setItem("bgfaa_table", String(n)); } catch (e) { /* abaikan */ }
  $("#welcome-table-no").textContent = n;
  $("#menu-table-no").textContent = n;
  $("#cart-table-no").textContent = n;
  $("#welcome-has-table").classList.remove("hidden");
  $("#welcome-pick-table").classList.add("hidden");
  stopScan();
  custStep("cust-welcome");
  if (opts && opts.toMenu) openMenu();
}

function clearTable() {
  state.table = null;
  try { sessionStorage.removeItem("bgfaa_table"); } catch (e) { /* abaikan */ }
  $("#welcome-has-table").classList.add("hidden");
  $("#welcome-pick-table").classList.remove("hidden");
  custStep("cust-welcome");
}

function buildTableGrid() {
  const grid = $("#table-grid");
  grid.innerHTML = "";
  for (let i = 1; i <= TABLE_COUNT; i++) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "table-btn";
    b.textContent = "Meja " + i;
    b.addEventListener("click", () => setTable(i));
    grid.appendChild(b);
  }
}

/* ---------- Scan QR meja dengan kamera ---------- */
let scanStream = null;
let scanRAF = null;

async function startScan() {
  const area = $("#scan-area");
  const hint = $("#scan-hint");
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof window.jsQR !== "function") {
    toast("Kamera/pemindai tidak tersedia di perangkat ini — pilih nomor meja manual saja ya.");
    return;
  }
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
  } catch (e) {
    toast("Izin kamera ditolak. Pilih nomor meja manual saja ya.");
    return;
  }
  const video = $("#scan-video");
  video.srcObject = scanStream;
  area.classList.remove("hidden");
  hint.textContent = "Arahkan kamera ke QR di meja…";
  await video.play().catch(() => {});
  const canvas = $("#scan-canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const tick = () => {
    if (!scanStream) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = window.jsQR(img.data, img.width, img.height);
      if (code && code.data) {
        const found = parseTableText(code.data);
        if (found) {
          toast("QR terbaca — Meja " + found);
          setTable(found);
          return;
        }
        hint.textContent = "QR terbaca tapi bukan QR meja. Coba QR di meja kamu.";
      }
    }
    scanRAF = requestAnimationFrame(tick);
  };
  tick();
}

function parseTableText(text) {
  const m =
    String(text).match(/[?&#]meja=(\d{1,2})/i) ||
    String(text).match(/meja\s*[-|: ]\s*(\d{1,2})/i) ||
    String(text).match(/^\s*(\d{1,2})\s*$/);
  if (m) {
    const n = parseInt(m[1], 10);
    if (n >= 1 && n <= TABLE_COUNT) return n;
  }
  return null;
}

function stopScan() {
  if (scanRAF) cancelAnimationFrame(scanRAF);
  scanRAF = null;
  if (scanStream) {
    scanStream.getTracks().forEach((t) => t.stop());
    scanStream = null;
  }
  const area = $("#scan-area");
  if (area) area.classList.add("hidden");
}

/* ---------- Menu & keranjang ---------- */
async function loadMenu() {
  try {
    state.menu = await DB.getMenu();
  } catch (e) {
    state.menu = [];
    toast("Gagal memuat menu. Periksa koneksi / konfigurasi Supabase.");
  }
  renderMenu();
  renderAdminMenu();
}

function renderMenu() {
  const tabs = $("#cat-tabs");
  tabs.innerHTML = "";
  ["Semua", ...CATEGORIES].forEach((cat) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cat-tab" + (state.category === cat ? " active" : "");
    b.textContent = cat;
    b.addEventListener("click", () => { state.category = cat; renderMenu(); });
    tabs.appendChild(b);
  });

  const grid = $("#menu-grid");
  grid.innerHTML = "";
  const items = state.menu.filter(
    (m) => state.category === "Semua" || m.category === state.category
  );
  $("#menu-empty").classList.toggle("hidden", items.length > 0);

  items.forEach((m) => {
    const inCart = state.cart.get(m.id);
    const card = document.createElement("div");
    card.className = "menu-card";
    const tileCls = CATEGORIES.includes(m.category) ? "tile-" + m.category.replace(/\s/g, "-") : "tile-lain";
    let foot;
    if (!m.available) {
      foot = '<span class="soldout-badge">HABIS</span>';
    } else if (inCart) {
      foot =
        '<div class="qty-stepper"><button type="button" data-dec="' + m.id + '">−</button>' +
        '<span class="qty">' + inCart.qty + '</span>' +
        '<button type="button" data-inc="' + m.id + '">+</button></div>';
    } else {
      foot = '<button type="button" class="add-btn" data-add="' + m.id + '">+ Tambah</button>';
    }
    card.innerHTML =
      '<div class="menu-tile ' + tileCls + '">' + esc(initials(m.name)) + "</div>" +
      '<div class="menu-body"><div class="menu-name">' + esc(m.name) + "</div>" +
      '<div class="menu-desc">' + esc(m.description || "") + "</div>" +
      '<div class="menu-foot"><span class="menu-price">' + rp(m.price) + "</span>" + foot + "</div></div>";
    grid.appendChild(card);
  });

  grid.querySelectorAll("[data-add]").forEach((b) =>
    b.addEventListener("click", () => changeQty(Number(b.dataset.add), 1)));
  grid.querySelectorAll("[data-inc]").forEach((b) =>
    b.addEventListener("click", () => changeQty(Number(b.dataset.inc), 1)));
  grid.querySelectorAll("[data-dec]").forEach((b) =>
    b.addEventListener("click", () => changeQty(Number(b.dataset.dec), -1)));
  updateCartBar();
}

function changeQty(id, delta) {
  const item = state.menu.find((m) => m.id === id);
  if (!item) return;
  const cur = state.cart.get(id);
  const qty = (cur ? cur.qty : 0) + delta;
  if (qty <= 0) state.cart.delete(id);
  else state.cart.set(id, { item, qty, note: cur ? cur.note : "" });
  renderMenu();
  renderCartModal();
}

function cartTotals() {
  let count = 0, total = 0;
  state.cart.forEach(({ item, qty }) => { count += qty; total += item.price * qty; });
  return { count, total };
}

function updateCartBar() {
  const { count, total } = cartTotals();
  const bar = $("#cart-bar");
  const inMenu = !$("#cust-menu").classList.contains("hidden") &&
    !$("#view-pelanggan").classList.contains("hidden");
  bar.classList.toggle("hidden", !(inMenu && count > 0));
  $("#cart-bar-info").textContent = count + " item";
  $("#cart-bar-total").textContent = rp(total);
}

function renderCartModal() {
  const wrap = $("#cart-items");
  wrap.innerHTML = "";
  if (state.cart.size === 0) {
    wrap.innerHTML = '<p class="cart-empty">Keranjang masih kosong.</p>';
  }
  state.cart.forEach(({ item, qty, note }) => {
    const row = document.createElement("div");
    row.className = "cart-item";
    row.innerHTML =
      '<div class="cart-item-top"><span class="cart-item-name">' + esc(item.name) + "</span>" +
      '<div class="qty-stepper"><button type="button" data-cdec="' + item.id + '">−</button>' +
      '<span class="qty">' + qty + '</span>' +
      '<button type="button" data-cinc="' + item.id + '">+</button></div></div>' +
      '<div class="cart-item-top"><span>' + rp(item.price) + " / item</span><strong>" + rp(item.price * qty) + "</strong></div>" +
      '<input class="cart-note" type="text" placeholder="Catatan untuk item ini (cth: kurang manis, pedas…)" value="' + esc(note || "") + '" data-note="' + item.id + '" />';
    wrap.appendChild(row);
  });
  wrap.querySelectorAll("[data-cinc]").forEach((b) =>
    b.addEventListener("click", () => changeQty(Number(b.dataset.cinc), 1)));
  wrap.querySelectorAll("[data-cdec]").forEach((b) =>
    b.addEventListener("click", () => changeQty(Number(b.dataset.cdec), -1)));
  wrap.querySelectorAll("[data-note]").forEach((inp) =>
    inp.addEventListener("input", () => {
      const entry = state.cart.get(Number(inp.dataset.note));
      if (entry) entry.note = inp.value;
    }));
  const { total } = cartTotals();
  $("#cart-total").textContent = rp(total);
}

function openMenu() {
  custStep("cust-menu");
  renderMenu();
}

/* ---------- Checkout & pembayaran QRIS (simulasi) ---------- */
function startCheckout() {
  if (!state.table) { toast("Pilih nomor meja dulu ya."); return; }
  if (state.cart.size === 0) { toast("Keranjang masih kosong."); return; }
  const { total } = cartTotals();
  const items = Array.from(state.cart.values()).map(({ item, qty, note }) => ({
    name: item.name, price: item.price, qty, note: note || "",
  }));
  state.pendingOrder = {
    code: newOrderCode(),
    table_no: state.table,
    customer_name: $("#cust-name").value.trim(),
    items,
    total,
    status: "baru",
    payment_method: "QRIS (Simulasi)",
    payment_ref: "",
  };
  $("#cart-modal").classList.add("hidden");
  showPayment();
}

function showPayment() {
  const o = state.pendingOrder;
  custStep("cust-pay");
  $("#pay-amount").textContent = rp(o.total);
  $("#pay-code").textContent = o.code;
  $("#pay-table").textContent = o.table_no;
  $("#qris-merchant").textContent = state.settings.shop_name.toUpperCase();
  renderQR(
    $("#qris-canvas-wrap"),
    "QRIS-SIMULASI|" + state.settings.shop_name + "|" + o.code + "|MEJA " + o.table_no + "|" + o.total,
    5
  );
  state.paySecondsLeft = 300;
  updateCountdown();
  const btn = $("#btn-sudah-bayar");
  btn.disabled = false;
  btn.textContent = "Saya Sudah Bayar";
  clearInterval(state.payTimer);
  state.payTimer = setInterval(() => {
    state.paySecondsLeft -= 1;
    updateCountdown();
    if (state.paySecondsLeft <= 0) {
      clearInterval(state.payTimer);
      btn.disabled = false;
      btn.textContent = "QR Kedaluwarsa — Buat QR Baru";
    }
  }, 1000);
}

function updateCountdown() {
  const s = Math.max(0, state.paySecondsLeft);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  $("#pay-countdown").textContent = mm + ":" + ss;
}

async function confirmPaid() {
  const btn = $("#btn-sudah-bayar");
  if (state.paySecondsLeft <= 0) { showPayment(); return; } // buat QR baru
  clearInterval(state.payTimer);
  btn.disabled = true;
  btn.textContent = "Memproses…";
  const order = { ...state.pendingOrder, payment_ref: "QRIS-SIM-" + Date.now() };
  try {
    const saved = await DB.addOrder(order);
    state.pendingOrder = null;
    state.cart.clear();
    updateCartBar();
    $("#success-receipt").innerHTML = receiptHTML(saved);
    custStep("cust-success");
  } catch (e) {
    btn.disabled = false;
    btn.textContent = "Saya Sudah Bayar";
    toast("Gagal mengirim pesanan ke kasir. Coba lagi ya.");
  }
}

function cancelPayment() {
  clearInterval(state.payTimer);
  state.pendingOrder = null;
  custStep("cust-menu");
  renderMenu();
}

/* ============================================================
   SESI STAF & NAVIGASI
   ============================================================ */
function saveSession() {
  try {
    if (state.session) sessionStorage.setItem("bgfaa_session", JSON.stringify(state.session));
    else sessionStorage.removeItem("bgfaa_session");
  } catch (e) { /* abaikan */ }
}
function loadSession() {
  try {
    const raw = sessionStorage.getItem("bgfaa_session");
    if (raw) state.session = JSON.parse(raw);
  } catch (e) { /* abaikan */ }
}

function showView(name) {
  ["view-pelanggan", "view-login", "view-kasir", "view-admin"].forEach((v) =>
    $("#" + v).classList.toggle("hidden", v !== "view-" + name)
  );
  $$(".nav-btn").forEach((b) =>
    b.classList.toggle("active",
      b.dataset.nav === name ||
      (name === "login" && b.dataset.nav === state.loginTarget))
  );
  if (name !== "pelanggan") updateCartBarVisibilityOnly();
  else updateCartBar();
  window.scrollTo({ top: 0 });
}
function updateCartBarVisibilityOnly() { $("#cart-bar").classList.add("hidden"); }

function goNav(target) {
  stopScan();
  if (target === "pelanggan") { showView("pelanggan"); return; }
  if (target === "kasir") {
    if (state.session) { enterKasir(); }
    else { state.loginTarget = "kasir"; openLogin("Masuk Kasir"); }
    return;
  }
  if (target === "admin") {
    if (state.session && state.session.role === "admin") { enterAdmin(); }
    else if (state.session) { toast("Area admin khusus akun admin. Akun kasir tidak bisa masuk."); }
    else { state.loginTarget = "admin"; openLogin("Masuk Admin"); }
  }
}

function openLogin(title) {
  $("#login-title").textContent = title;
  $("#login-error").classList.add("hidden");
  showView("login");
}

async function handleLogin(ev) {
  ev.preventDefault();
  const username = $("#login-username").value.trim();
  const password = $("#login-password").value;
  const err = $("#login-error");
  err.classList.add("hidden");
  let user = null;
  try {
    user = await DB.staffLogin(username, password);
  } catch (e) {
    err.textContent = "Gagal memeriksa akun. Periksa koneksi / konfigurasi Supabase.";
    err.classList.remove("hidden");
    return;
  }
  if (!user) {
    err.textContent = "Nama pengguna atau kata sandi salah.";
    err.classList.remove("hidden");
    return;
  }
  if (state.loginTarget === "admin" && user.role !== "admin") {
    err.textContent = "Akun ini bukan admin. Gunakan akun admin untuk masuk ke area admin.";
    err.classList.remove("hidden");
    return;
  }
  state.session = {
    id: user.id, username: user.username,
    role: user.role, display_name: user.display_name || user.username,
  };
  saveSession();
  $("#login-form").reset();
  if (state.loginTarget === "admin") enterAdmin();
  else enterKasir();
}

function logout() {
  state.session = null;
  saveSession();
  if (state.unsubOrders) { state.unsubOrders(); state.unsubOrders = null; }
  state.kasirInitDone = false;
  showView("pelanggan");
  toast("Sampai jumpa! Kamu sudah keluar.");
}

/* ============================================================
   KASIR — antrean live, pop-up + nada pesanan baru
   ============================================================ */
function enterKasir() {
  $("#kasir-user-name").textContent = state.session.display_name + " (" + state.session.role + ")";
  showView("kasir");
  refreshKasir(true);
  if (state.unsubOrders) state.unsubOrders();
  state.unsubOrders = DB.subscribeOrders(
    (order) => { onNewOrderArrived(order); },
    () => { refreshKasir(false); }
  );
  // Polling cadangan bila Realtime tidak aktif.
  if (state.kasirPoll) clearInterval(state.kasirPoll);
  state.kasirPoll = setInterval(() => {
    if (!$("#view-kasir").classList.contains("hidden")) refreshKasir(false);
  }, 5000);
}

async function refreshKasir(isFirst) {
  let orders;
  try {
    orders = await DB.getOrders();
  } catch (e) {
    return;
  }
  if (!isFirst && state.kasirInitDone) {
    const known = state.kasirKnownIds;
    orders
      .filter((o) => !known.has(o.id) && o.status === "baru")
      .forEach((o) => onNewOrderArrived(o, true));
  }
  state.kasirOrders = orders;
  state.kasirKnownIds = new Set(orders.map((o) => o.id));
  state.kasirInitDone = true;
  renderKasir();
}

function renderKasir() {
  const groups = { baru: [], dibuat: [], selesai: [] };
  state.kasirOrders.forEach((o) => { if (groups[o.status]) groups[o.status].push(o); });
  Object.keys(groups).forEach((status) => {
    $("#count-" + status).textContent = groups[status].length;
    const wrap = $("#orders-" + status);
    wrap.innerHTML = "";
    if (groups[status].length === 0) {
      wrap.innerHTML = '<p class="list-empty">Belum ada pesanan.</p>';
      return;
    }
    groups[status].forEach((o) => wrap.appendChild(orderCardEl(o)));
  });
}

function orderCardEl(o) {
  const el = document.createElement("div");
  el.className = "order-card-staff";
  const items = (o.items || [])
    .map((it) => "<li>" + esc(it.name) + " x" + it.qty + (it.note ? " <em>(" + esc(it.note) + ")</em>" : "") + "</li>")
    .join("");
  let actions = "";
  if (o.status === "baru") actions += '<button type="button" class="btn btn-primary" data-act="dibuat">Mulai Buat</button>';
  if (o.status === "dibuat") actions += '<button type="button" class="btn btn-primary" data-act="selesai">Tandai Selesai</button>';
  if (o.status === "baru") actions += '<button type="button" class="btn btn-ghost" data-act="selesai">Langsung Selesai</button>';
  actions += '<button type="button" class="btn btn-dark" data-act="struk">🧾 Struk</button>';
  el.innerHTML =
    '<div class="oc-head"><span>Meja ' + esc(o.table_no) + '</span><span>' + esc(o.code) + "</span></div>" +
    '<p class="oc-meta">' + esc(fmtTime(o.created_at)) +
    (o.customer_name ? " · " + esc(o.customer_name) : "") + " · QRIS — LUNAS</p>" +
    '<ul class="oc-items">' + items + "</ul>" +
    '<div class="oc-total">Total ' + rp(o.total) + "</div>" +
    '<div class="oc-actions">' + actions + "</div>";
  el.querySelectorAll("[data-act]").forEach((b) =>
    b.addEventListener("click", async () => {
      const act = b.dataset.act;
      if (act === "struk") { openReceipt(o); return; }
      try {
        await DB.setOrderStatus(o.id, act);
        toast("Pesanan " + o.code + " → " + (act === "dibuat" ? "sedang dibuat" : "selesai"));
        refreshKasir(false);
      } catch (e) {
        toast("Gagal mengubah status. Coba lagi.");
      }
    })
  );
  return el;
}

function onNewOrderArrived(order, silentRender) {
  if (state.kasirKnownIds.has(order.id) && silentRender) return;
  state.kasirKnownIds.add(order.id);
  // Pop-up besar di halaman kasir
  $("#nop-body").innerHTML =
    "<strong>Meja " + esc(order.table_no) + "</strong> · " + esc(order.code) +
    "<br/>Total <strong>" + rp(order.total) + "</strong>" +
    (order.customer_name ? "<br/>Atas nama " + esc(order.customer_name) : "");
  $("#new-order-popup").classList.remove("hidden");
  playOrderChime();
  if (!silentRender) refreshKasir(false);
}

/* ---------- Nada pesanan masuk (WebAudio) ---------- */
function ensureAudio() {
  if (!state.audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) state.audioCtx = new AC();
  }
  if (state.audioCtx && state.audioCtx.state === "suspended") {
    state.audioCtx.resume();
  }
  return state.audioCtx;
}
function playOrderChime() {
  if (!state.soundOn) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const notes = [987.77, 1318.51, 1567.98]; // B5, E6, G6 — bunyi "ding-ding-ding" naik
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const t0 = ctx.currentTime + i * 0.16;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.4);
  });
}

/* ---------- Struk kasir: cetak & unduh ---------- */
function openReceipt(order) {
  state.currentReceipt = order;
  $("#kasir-receipt").innerHTML = receiptHTML(order);
  $("#receipt-modal").classList.remove("hidden");
}
function printReceipt() {
  if (!state.currentReceipt) return;
  const area = $("#print-area");
  area.className = "print-area mode-receipt";
  area.innerHTML = receiptHTML(state.currentReceipt);
  window.print();
}
function downloadReceipt() {
  if (!state.currentReceipt) return;
  const blob = new Blob([receiptText(state.currentReceipt)], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "struk-" + state.currentReceipt.code + ".txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ============================================================
   ADMIN — menu, kartu QR, pengaturan, akun
   ============================================================ */
function enterAdmin() {
  $("#admin-user-name").textContent = state.session.display_name + " (admin)";
  showView("admin");
  renderAdminMenu();
  $("#sf-name").value = state.settings.shop_name;
  $("#sf-tagline").value = state.settings.tagline;
  const savedBase = (() => { try { return localStorage.getItem("bgfaa_base_url"); } catch (e) { return null; } })();
  $("#qr-base-url").value = savedBase || window.location.origin + window.location.pathname.replace(/[^/]*$/, "");
}

function renderAdminMenu() {
  const wrap = $("#admin-menu-list");
  if (!wrap) return;
  wrap.innerHTML = "";
  if (state.menu.length === 0) {
    wrap.innerHTML = '<p class="list-empty">Belum ada menu.</p>';
    return;
  }
  state.menu.forEach((m) => {
    const row = document.createElement("div");
    row.className = "admin-menu-row";
    row.innerHTML =
      '<div class="am-info"><strong>' + esc(m.name) + "</strong> · " + esc(m.category) +
      " · " + rp(m.price) +
      (m.available ? "" : ' <span class="badge-habis">HABIS</span>') +
      '<br/><span style="color:var(--muted);font-size:.85rem">' + esc(m.description || "") + "</span></div>" +
      '<div class="am-actions">' +
      '<button type="button" class="btn btn-ghost" data-edit="' + m.id + '">Ubah</button>' +
      '<button type="button" class="btn btn-dark" data-toggle="' + m.id + '">' + (m.available ? "Tandai Habis" : "Jual Lagi") + "</button>" +
      '<button type="button" class="btn btn-ghost" data-del="' + m.id + '">Hapus</button></div>';
    wrap.appendChild(row);
  });
  wrap.querySelectorAll("[data-edit]").forEach((b) =>
    b.addEventListener("click", () => {
      const m = state.menu.find((x) => x.id === Number(b.dataset.edit));
      if (!m) return;
      $("#mf-id").value = m.id;
      $("#mf-name").value = m.name;
      $("#mf-category").value = m.category;
      $("#mf-price").value = m.price;
      $("#mf-desc").value = m.description || "";
      $("#mf-submit").textContent = "Simpan Perubahan";
      $("#mf-cancel").classList.remove("hidden");
      $("#mf-name").focus();
    }));
  wrap.querySelectorAll("[data-toggle]").forEach((b) =>
    b.addEventListener("click", async () => {
      const m = state.menu.find((x) => x.id === Number(b.dataset.toggle));
      if (!m) return;
      try {
        await DB.saveMenuItem({ id: m.id, available: !m.available });
        await loadMenu();
        toast(m.name + (m.available ? " ditandai HABIS." : " dijual lagi."));
      } catch (e) { toast("Gagal mengubah menu."); }
    }));
  wrap.querySelectorAll("[data-del]").forEach((b) =>
    b.addEventListener("click", async () => {
      const m = state.menu.find((x) => x.id === Number(b.dataset.del));
      if (!m) return;
      if (!window.confirm("Hapus menu \"" + m.name + "\"?")) return;
      try {
        await DB.deleteMenuItem(m.id);
        await loadMenu();
        toast("Menu dihapus.");
      } catch (e) { toast("Gagal menghapus menu."); }
    }));
}

function resetMenuForm() {
  $("#menu-form").reset();
  $("#mf-id").value = "";
  $("#mf-submit").textContent = "+ Tambah Menu";
  $("#mf-cancel").classList.add("hidden");
}

async function handleMenuForm(ev) {
  ev.preventDefault();
  const item = {
    name: $("#mf-name").value.trim(),
    category: $("#mf-category").value,
    price: parseInt($("#mf-price").value, 10) || 0,
    description: $("#mf-desc").value.trim(),
  };
  const idVal = $("#mf-id").value;
  if (idVal) item.id = Number(idVal);
  else { item.available = true; item.sort = state.menu.length + 1; }
  try {
    await DB.saveMenuItem(item);
    resetMenuForm();
    await loadMenu();
    toast("Menu tersimpan ✓");
  } catch (e) {
    toast("Gagal menyimpan menu. Periksa koneksi / konfigurasi.");
  }
}

/* ---------- Kartu QR meja ---------- */
function generateQRCards() {
  let base = $("#qr-base-url").value.trim();
  if (!base) { toast("Isi dulu alamat URL aplikasi ini."); return; }
  if (!/^https?:\/\//i.test(base)) base = "https://" + base;
  base = base.replace(/[?#].*$/, "").replace(/\/?$/, "/");
  try { localStorage.setItem("bgfaa_base_url", base); } catch (e) { /* abaikan */ }
  const wrap = $("#qr-cards");
  wrap.innerHTML = "";
  for (let i = 1; i <= TABLE_COUNT; i++) {
    const url = base + "?meja=" + i;
    const card = document.createElement("div");
    card.className = "qr-card";
    card.innerHTML =
      '<svg class="qc-logo"><use href="#logo-droplet"/></svg>' +
      '<p class="qc-shop">' + esc(state.settings.shop_name) + "</p>" +
      '<p class="qc-table">MEJA ' + i + "</p>" +
      '<div class="qc-qr"></div>' +
      '<p class="qc-tag">' + esc(state.settings.tagline) + "</p>" +
      '<p class="qc-url">' + esc(url) + "</p>" +
      "<p><strong>Scan untuk pesan dari meja ini</strong></p>";
    wrap.appendChild(card);
    renderQR(card.querySelector(".qc-qr"), url, 4);
  }
  toast("Kartu QR Meja 1–" + TABLE_COUNT + " dibuat. Tinggal cetak!");
}

function printQRCards() {
  const cards = $("#qr-cards").innerHTML;
  if (!cards) { toast("Buat kartu QR dulu ya."); return; }
  const area = $("#print-area");
  area.className = "print-area mode-qr";
  area.innerHTML = '<div class="qr-cards">' + cards + "</div>";
  window.print();
}

/* ---------- Pengaturan & akun ---------- */
function applySettings() {
  const s = state.settings;
  $("#brand-name").textContent = s.shop_name;
  $("#welcome-shop-name").textContent = s.shop_name.toUpperCase();
  $("#welcome-tagline").textContent = s.tagline;
  $("#menu-shop-name").textContent = s.shop_name;
  document.title = s.shop_name + " — Pesan dari Meja";
}

async function handleSettingsForm(ev) {
  ev.preventDefault();
  state.settings = {
    shop_name: $("#sf-name").value.trim() || "BGFAA Coffee",
    tagline: $("#sf-tagline").value.trim(),
  };
  try {
    await DB.saveSettings(state.settings);
    applySettings();
    $("#settings-ok").classList.remove("hidden");
    setTimeout(() => $("#settings-ok").classList.add("hidden"), 2500);
  } catch (e) {
    toast("Gagal menyimpan pengaturan.");
  }
}

async function handlePasswordForm(ev) {
  ev.preventDefault();
  const err = $("#pf-error");
  err.classList.add("hidden");
  try {
    const ok = await DB.changePassword(
      state.session.id, $("#pf-old").value, $("#pf-new").value
    );
    if (!ok) {
      err.textContent = "Kata sandi lama salah.";
      err.classList.remove("hidden");
      return;
    }
    $("#password-form").reset();
    $("#pf-ok").classList.remove("hidden");
    setTimeout(() => $("#pf-ok").classList.add("hidden"), 2500);
  } catch (e) {
    err.textContent = "Gagal mengganti kata sandi.";
    err.classList.remove("hidden");
  }
}

/* ============================================================
   IKAT SEMUA TOMBOL & MULAI APLIKASI
   ============================================================ */
function bindEvents() {
  $$(".nav-btn").forEach((b) => b.addEventListener("click", () => goNav(b.dataset.nav)));
  $("#brand-home").addEventListener("click", () => goNav("pelanggan"));

  $("#btn-pesan-disini").addEventListener("click", openMenu);
  $("#btn-ganti-meja").addEventListener("click", clearTable);
  $("#btn-ganti-meja-2").addEventListener("click", clearTable);
  $("#btn-scan-qr").addEventListener("click", startScan);
  $("#btn-scan-stop").addEventListener("click", stopScan);

  $("#cart-bar").addEventListener("click", () => {
    renderCartModal();
    $("#cart-modal").classList.remove("hidden");
  });
  $$("[data-close-cart]").forEach((b) =>
    b.addEventListener("click", () => $("#cart-modal").classList.add("hidden")));
  $("#cart-modal").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) e.currentTarget.classList.add("hidden");
  });
  $("#btn-checkout").addEventListener("click", startCheckout);
  $("#btn-sudah-bayar").addEventListener("click", confirmPaid);
  $("#btn-batal-bayar").addEventListener("click", cancelPayment);
  $("#btn-pesan-lagi").addEventListener("click", () => { custStep("cust-welcome"); });

  $("#login-form").addEventListener("submit", handleLogin);
  $("#btn-kasir-logout").addEventListener("click", logout);
  $("#btn-admin-logout").addEventListener("click", logout);
  $("#btn-kasir-refresh").addEventListener("click", () => refreshKasir(false));
  $("#btn-sound-unlock").addEventListener("click", (e) => {
    state.soundOn = true;
    ensureAudio();
    playOrderChime();
    e.currentTarget.textContent = "🔔 Suara Aktif ✓";
    toast("Suara notifikasi pesanan aktif.");
  });
  $("#btn-nop-ok").addEventListener("click", () =>
    $("#new-order-popup").classList.add("hidden"));

  $$("[data-close-receipt]").forEach((b) =>
    b.addEventListener("click", () => $("#receipt-modal").classList.add("hidden")));
  $("#receipt-modal").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) e.currentTarget.classList.add("hidden");
  });
  $("#btn-print-receipt").addEventListener("click", printReceipt);
  $("#btn-download-receipt").addEventListener("click", downloadReceipt);

  $$(".admin-tab").forEach((b) =>
    b.addEventListener("click", () => {
      $$(".admin-tab").forEach((x) => x.classList.toggle("active", x === b));
      ["menu", "qr", "toko", "akun"].forEach((t) =>
        $("#atab-" + t).classList.toggle("hidden", t !== b.dataset.atab));
    }));
  $("#menu-form").addEventListener("submit", handleMenuForm);
  $("#mf-cancel").addEventListener("click", resetMenuForm);
  $("#btn-gen-qr").addEventListener("click", generateQRCards);
  $("#btn-print-qr").addEventListener("click", printQRCards);
  $("#settings-form").addEventListener("submit", handleSettingsForm);
  $("#password-form").addEventListener("submit", handlePasswordForm);
}

async function init() {
  bindEvents();
  buildTableGrid();
  loadSession();

  if (MODE === "lokal") $("#demo-banner").classList.remove("hidden");

  try {
    state.settings = await DB.getSettings();
  } catch (e) { /* pakai seed */ }
  applySettings();

  await loadMenu();

  // Meja dari URL (?meja=N / #meja=N) menang atas pilihan tersimpan.
  const fromURL = parseTableFromURL();
  let savedTable = null;
  try {
    const v = sessionStorage.getItem("bgfaa_table");
    if (v) savedTable = parseInt(v, 10);
  } catch (e) { /* abaikan */ }
  if (fromURL) setTable(fromURL);
  else if (savedTable >= 1 && savedTable <= TABLE_COUNT) setTable(savedTable);

  if ("serviceWorker" in navigator &&
      (window.location.protocol === "https:" || window.location.hostname === "localhost")) {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  }
}

document.addEventListener("DOMContentLoaded", init);
