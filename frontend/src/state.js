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
};

export const $ = (id) => document.getElementById(id);
export const view = () => $("view");
