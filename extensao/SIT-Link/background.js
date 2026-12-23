/* COP - SIT Link
   O SIT tem dois endereços e cada computador só consegue abrir um deles.
   - Se o endereço aberto der erro de conexão, a extensão troca para o outro (mantendo a página e os parâmetros).
   - O endereço que abrir com sucesso fica gravado neste navegador ("melhor").
   - Daí em diante, qualquer link para o outro endereço é redirecionado direto para o que funciona. */
const HOSTS = ["sit.nocclaro.com.br", "sit.nocclarobrasil.com.br"];
const ERROS = new Set([
  "net::ERR_CONNECTION_REFUSED", "net::ERR_NAME_NOT_RESOLVED", "net::ERR_NAME_RESOLUTION_FAILED",
  "net::ERR_CONNECTION_TIMED_OUT", "net::ERR_TIMED_OUT", "net::ERR_CONNECTION_RESET",
  "net::ERR_CONNECTION_CLOSED", "net::ERR_CONNECTION_FAILED", "net::ERR_ADDRESS_UNREACHABLE",
  "net::ERR_PROXY_CONNECTION_FAILED", "net::ERR_TUNNEL_CONNECTION_FAILED", "net::ERR_EMPTY_RESPONSE",
  "net::ERR_INTERNET_DISCONNECTED", "net::ERR_NETWORK_ACCESS_DENIED", "net::ERR_BLOCKED_BY_ADMINISTRATOR"
]);
const REGRA = 1;
const outro = h => HOSTS[0] === h ? HOSTS[1] : HOSTS[0];
const trocas = new Map(); // tabId -> hora da última troca (evita ficar trocando sem parar)

async function aplicarRegra() {
  const { melhor } = await chrome.storage.local.get("melhor");
  const addRules = HOSTS.includes(melhor) ? [{
    id: REGRA, priority: 1,
    action: { type: "redirect", redirect: { transform: { host: melhor } } },
    condition: { requestDomains: [outro(melhor)], resourceTypes: ["main_frame", "sub_frame"] }
  }] : [];
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [REGRA], addRules });
  chrome.action.setBadgeText({ text: "" });
}

chrome.runtime.onInstalled.addListener(aplicarRegra);
chrome.runtime.onStartup.addListener(aplicarRegra);
chrome.storage.onChanged.addListener((m, area) => { if (area === "local" && "melhor" in m) aplicarRegra(); });

const FILTRO = { url: HOSTS.map(h => ({ hostEquals: h })) };

chrome.webNavigation.onErrorOccurred.addListener(async d => {
  if (d.frameId !== 0 || !ERROS.has(d.error)) return;
  const u = new URL(d.url), novo = outro(u.hostname);
  const ultima = trocas.get(d.tabId) || 0;
  if (Date.now() - ultima < 20000) {        // já trocou agora há pouco e o outro também falhou
    trocas.delete(d.tabId);
    await chrome.storage.local.remove("melhor");   // nenhum dos dois respondeu: não grava nada
    chrome.action.setBadgeBackgroundColor({ color: "#dc2626" });
    chrome.action.setBadgeText({ text: "!" });
    return;
  }
  trocas.set(d.tabId, Date.now());
  await chrome.storage.local.set({ melhor: novo, tentativa: Date.now() });
  u.hostname = novo;
  chrome.tabs.update(d.tabId, { url: u.href });
}, FILTRO);

chrome.webNavigation.onCompleted.addListener(async d => {
  if (d.frameId !== 0) return;
  const h = new URL(d.url).hostname;
  trocas.delete(d.tabId);
  const { melhor } = await chrome.storage.local.get("melhor");
  if (melhor !== h) await chrome.storage.local.set({ melhor: h });
  await chrome.storage.local.set({ ok_em: Date.now() });
}, FILTRO);
