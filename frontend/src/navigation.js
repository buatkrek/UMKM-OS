// Small navigation bridge so pages can trigger routing without circular imports.
let handlers = { go: () => {}, logout: () => {} };

export function setNavigator(next) {
  handlers = { ...handlers, ...next };
}

export function go(name, opts) {
  handlers.go(name, opts);
}

export function logout() {
  handlers.logout();
}
