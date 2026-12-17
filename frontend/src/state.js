// Client state. Kept in memory; only the session token and a small preference cache use localStorage.
function readToken() {
  try {
    return localStorage.getItem("umkm_token");
  } catch {
    return null;
  }
}

export const S = {
  token: readToken(),
  me: null,
  view: "home",
  authMode: "login",
  catatTab: "jual",
  produkTab: "produk",
  period: 7,
  laporanTab: "summary",
  settingsSection: "profile",
  analytics: { period: "month", compare: "previous", date: null, from: "", to: "", fromB: "", toB: "", showAllDays: false },
  analyticsReport: null,
  products: [],
  ingredients: [],
  categories: [],
  expenseCats: [],
  expenses: [],
  produkQuery: "",
  wasteFor: null,
  inventory: [],
  cart: [],
  lastSale: null,
  formProduct: null,
  recipeOpen: null,
  recipeForm: null,
  ingredientForm: null,
  purchaseFor: null,
  report: null,
  insights: [],
  deadStock: null,
  copilotAnswer: null,
  simInputs: null,
  simResult: null,
  closingPreview: null,
  closings: [],
  members: [],
  profile: null,
  settings: null,
  sessions: [],
  menuOpen: false,
  // Public auth options (Google enabled / demo available), loaded once from /v1/auth/config.
  authConfig: null,
  flashGoogle: null,
  googleStatus: null,
  onboarding: null,
  auditLogs: [],
  auditActions: [],
  auditHasMore: false,
  auditNextBefore: null,
  auditFilter: "",
};

export const $ = (id) => document.getElementById(id);
export const view = () => $("view");

// Clears data that belongs to the signed-in account (cart, loaded lists, reports) on logout.
export function resetSessionState() {
  S.view = "home";
  S.catatTab = "jual";
  S.produkTab = "produk";
  S.laporanTab = "summary";
  S.settingsSection = "profile";
  S.analytics = { period: "month", compare: "previous", date: null, from: "", to: "", fromB: "", toB: "", showAllDays: false };
  S.analyticsReport = null;
  S.products = [];
  S.ingredients = [];
  S.categories = [];
  S.expenseCats = [];
  S.expenses = [];
  S.produkQuery = "";
  S.wasteFor = null;
  S.inventory = [];
  S.cart = [];
  S.lastSale = null;
  S.formProduct = null;
  S.recipeOpen = null;
  S.recipeForm = null;
  S.ingredientForm = null;
  S.purchaseFor = null;
  S.report = null;
  S.insights = [];
  S.deadStock = null;
  S.copilotAnswer = null;
  S.simInputs = null;
  S.simResult = null;
  S.closingPreview = null;
  S.closings = [];
  S.members = [];
  S.profile = null;
  S.settings = null;
  S.sessions = [];
  S.googleStatus = null;
  S.onboarding = null;
  S.auditLogs = [];
  S.auditActions = [];
  S.auditHasMore = false;
  S.auditNextBefore = null;
  S.auditFilter = "";
}
