import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";

const SUPABASE_URL = "https://fixxklyuuawcbzakvdoj.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_C-dXLJthuLPavA8lTrcliA_XfeayAZ0";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

let currentMerchantId = null;
const $ = (id) => document.getElementById(id);
const authForm = $("authForm");
if (authForm) initAuth();
if ($("merchantForm")) initDashboard();

function showNotice(el, message, type = "ok") {
  if (!el) return;
  el.textContent = message;
  el.className = "notice show " + type;
}
function friendlyError(error) {
  const msg = error?.message || "Une erreur est survenue.";
  if (/Invalid login credentials/i.test(msg)) return "Adresse e-mail ou mot de passe incorrect.";
  if (/User already registered/i.test(msg)) return "Cette adresse possède déjà un compte. Connectez-vous.";
  if (/Password should be at least/i.test(msg)) return "Le mot de passe doit contenir au moins 8 caractères.";
  if (/Email not confirmed/i.test(msg)) return "Confirmez d'abord votre adresse e-mail depuis le message reçu.";
  return msg;
}

function initAuth() {
  let mode = "login";
  const notice = $("notice");
  const loginTab = $("loginTab");
  const signupTab = $("signupTab");
  const nameWrap = $("nameWrap");
  const submit = $("submitBtn");
  const setMode = (next) => {
    mode = next;
    loginTab.classList.toggle("active", mode === "login");
    signupTab.classList.toggle("active", mode === "signup");
    nameWrap.hidden = mode !== "signup";
    $("fullName").required = mode === "signup";
    submit.textContent = mode === "login" ? "Se connecter" : "Créer mon compte";
    $("password").autocomplete = mode === "login" ? "current-password" : "new-password";
    notice.className = "notice";
  };
  loginTab.addEventListener("click", () => setMode("login"));
  signupTab.addEventListener("click", () => setMode("signup"));
  authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    submit.textContent = "Veuillez patienter…";
    notice.className = "notice";
    const email = $("email").value.trim().toLowerCase();
    const password = $("password").value;
    try {
      if (mode === "signup") {
        const displayName = $("fullName").value.trim();
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: {
            data: { display_name: displayName },
            emailRedirectTo: new URL("espace-marchand.html", window.location.href).href
          }
        });
        if (error) throw error;
        if (data.session) {
          window.location.href = "espace-marchand.html";
          return;
        }
        showNotice(notice, "Compte créé. Consultez votre boîte e-mail et confirmez votre adresse avant de vous connecter.", "ok");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.href = "espace-marchand.html";
        return;
      }
    } catch (error) {
      showNotice(notice, friendlyError(error), "error");
    } finally {
      submit.disabled = false;
      submit.textContent = mode === "login" ? "Se connecter" : "Créer mon compte";
    }
  });
  supabase.auth.getSession().then(({ data }) => {
    if (data.session) window.location.href = "espace-marchand.html";
  });
}

async function initDashboard() {
  const notice = $("notice");
  const testOrderForm = $("testOrderForm");
  if (testOrderForm) testOrderForm.addEventListener("submit", createTestOrder);
  $("logoutBtn").addEventListener("click", async () => {
    await supabase.auth.signOut();
    window.location.href = "connexion-marchand.html";
  });
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData.session) {
    window.location.href = "connexion-marchand.html";
    return;
  }
  const user = sessionData.session.user;
  $("userEmail").textContent = user.email || "Compte marchand";
  $("welcome").textContent = "Bonjour" + (user.user_metadata?.display_name ? ", " + user.user_metadata.display_name : "");
  await loadMerchant(user.id);
}

async function loadMerchant(userId) {
  const { data: merchant, error } = await supabase
    .from("merchants")
    .select("id, display_name, status, created_at")
    .eq("owner_user_id", userId)
    .maybeSingle();
  if (error) {
    showNotice($("notice"), "Impossible de charger le profil marchand : " + friendlyError(error), "error");
    return;
  }
  if (!merchant) {
    $("setup").classList.remove("hidden");
    $("merchantStatus").textContent = "À configurer";
    $("merchantForm").addEventListener("submit", createMerchant, { once: true });
    return;
  }
  currentMerchantId = merchant.id;
  $("merchantStatus").textContent = merchant.status === "active" ? "Compte actif" : "Dossier en attente";
  $("welcome").textContent = merchant.display_name;
  $("dashboard").classList.remove("hidden");
  $("statusMetric").textContent = merchant.status === "active" ? "Actif" : "En attente";
  await loadActivity(merchant.id);
}

async function createMerchant(event) {
  event.preventDefault();
  const button = $("createBtn");
  button.disabled = true;
  button.textContent = "Création en cours…";
  try {
    const payload = {
      display_name: $("displayName").value.trim(),
      legal_name: $("legalName").value.trim() || null,
      contact_phone: $("phone").value.trim() || null,
      contact_email: $("contactEmail").value.trim() || null,
      website_url: $("website").value.trim() || null
    };
    const { data, error } = await supabase.functions.invoke("create-merchant", { body: payload });
    if (error) throw error;
    if (data?.error) throw new Error(data.error);
    showNotice($("notice"), "Votre espace marchand a été créé. Votre dossier est en attente de validation.", "ok");
    $("setup").classList.add("hidden");
    await loadMerchant((await supabase.auth.getUser()).data.user.id);
  } catch (error) {
    showNotice($("notice"), friendlyError(error), "error");
    button.disabled = false;
    button.textContent = "Créer mon espace marchand";
    $("merchantForm").addEventListener("submit", createMerchant, { once: true });
  }
}

async function createTestOrder(event) {
  event.preventDefault();
  if (!currentMerchantId) return;
  const button = $("testOrderBtn");
  button.disabled = true;
  button.textContent = "Création du test…";
  try {
    const payload = {
      amount_xof: Number($("testAmount").value),
      customer_name: $("testCustomer").value.trim(),
      description: $("testDescription").value.trim() || "Commande de démonstration"
    };
    const { data: created, error: createError } = await supabase.functions.invoke("create-test-order", { body: payload });
    if (createError) throw createError;
    if (created?.error) throw new Error(created.error);
    const { data: prepared, error: prepareError } = await supabase.functions.invoke("prepare-payment", {
      body: { order_id: created.order.id }
    });
    if (prepareError) throw prepareError;
    if (prepared?.error) throw new Error(prepared.error);
    showNotice($("notice"), "Commande de test créée et vérifiée. Référence : " + created.order.order_reference + ". Aucun paiement réel n'a été lancé.", "ok");
    $("testOrderForm").reset();
    await loadActivity(currentMerchantId);
  } catch (error) {
    showNotice($("notice"), "Test non terminé : " + friendlyError(error), "error");
  } finally {
    button.disabled = false;
    button.textContent = "Créer une commande test";
  }
}

async function loadActivity(merchantId) {
  const [ordersResult, transactionsResult] = await Promise.all([
    supabase.from("orders").select("id, order_reference, customer_name, amount_xof, order_status, created_at, metadata").eq("merchant_id", merchantId).order("created_at", { ascending: false }).limit(10),
    supabase.from("payment_transactions").select("id, order_id, amount_xof, payment_method, payment_status, created_at").eq("merchant_id", merchantId).order("created_at", { ascending: false }).limit(10)
  ]);
  if (ordersResult.error) showNotice($("notice"), "Lecture des commandes impossible : " + friendlyError(ordersResult.error), "error");
  if (transactionsResult.error) showNotice($("notice"), "Lecture des transactions impossible : " + friendlyError(transactionsResult.error), "error");
  const orders = ordersResult.data || [];
  const transactions = transactionsResult.data || [];
  $("ordersCount").textContent = orders.length;
  $("transactionsCount").textContent = transactions.length;
  $("ordersBody").innerHTML = orders.length ? orders.map(o => `<tr><td>${escapeHtml(o.order_reference)}${o.metadata?.test_only ? " <strong>(TEST)</strong>" : ""}</td><td>${escapeHtml(o.customer_name || "—")}</td><td>${formatMoney(o.amount_xof)}</td><td>${escapeHtml(o.order_status)}</td><td>${formatDate(o.created_at)}</td></tr>`).join("") : '<tr><td colspan="5" class="empty">Aucune commande pour le moment.</td></tr>';
  const orderMap = new Map(orders.map(o => [o.id, o.order_reference]));
  $("transactionsBody").innerHTML = transactions.length ? transactions.map(t => `<tr><td>${escapeHtml(orderMap.get(t.order_id) || "—")}</td><td>${formatMoney(t.amount_xof)}</td><td>${escapeHtml(t.payment_method || "À définir")}</td><td>${escapeHtml(t.payment_status)}</td><td>${formatDate(t.created_at)}</td></tr>`).join("") : '<tr><td colspan="5" class="empty">Aucune transaction pour le moment.</td></tr>';
}
function formatMoney(value) { return new Intl.NumberFormat("fr-FR").format(Number(value || 0)) + " FCFA"; }
function formatDate(value) { return value ? new Date(value).toLocaleDateString("fr-FR") : "—"; }
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}
