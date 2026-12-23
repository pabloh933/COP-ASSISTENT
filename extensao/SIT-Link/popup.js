const $ = id => document.getElementById(id);
async function mostrar() {
  const { melhor, ok_em } = await chrome.storage.local.get(["melhor", "ok_em"]);
  $("atual").textContent = melhor || "ainda não definido";
  $("info").textContent = melhor
    ? (ok_em ? "funcionou em " + new Date(ok_em).toLocaleString("pt-BR") : "")
    : "Será gravado na primeira vez que o SIT abrir.";
  for (const b of [$("b0"), $("b1")]) b.classList.toggle("on", b.dataset.h === melhor);
}
for (const b of [$("b0"), $("b1")]) b.onclick = async () => { await chrome.storage.local.set({ melhor: b.dataset.h }); mostrar(); };
$("auto").onclick = async () => { await chrome.storage.local.remove(["melhor", "ok_em"]); mostrar(); };
$("abrir").onclick = async () => {
  const { melhor } = await chrome.storage.local.get("melhor");
  chrome.tabs.create({ url: "http://" + (melhor || "sit.nocclarobrasil.com.br") + "/Arcos/SitDefault.aspx" });
};
mostrar();
