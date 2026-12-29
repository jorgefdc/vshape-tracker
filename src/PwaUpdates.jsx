import React, { useEffect, useState } from "react";

const build = document.querySelector('meta[name="ns-build"]')?.content;
const sw = !window.NaturalAndroid && build && navigator.serviceWorker;
let installPrompt;
window.addEventListener("beforeinstallprompt", (event) => {
  installPrompt = event;
  events.dispatchEvent(new Event("change"));
});
window.addEventListener("appinstalled", () => {
  installPrompt = null;
  events.dispatchEvent(new Event("change"));
});
let registration;
let lastCheck = 0;
const events = new EventTarget();
let message = "Preparando acesso offline…";
const pending = "Atualização pronta";
function status(value) {
  message = value;
  events.dispatchEvent(new Event("change"));
}
function readVersion() {
  const worker = sw.controller;
  if (!worker) return;
  const channel = new MessageChannel();
  channel.port1.onmessage = ({ data }) => {
    channel.port1.close();
    if (worker !== sw.controller) return;
    status(
      data !== build
        ? pending
        : navigator.onLine
          ? "Versão atual · disponível offline"
          : "Sem conexão · usando a versão salva",
    );
  };
  worker.postMessage("ns-version", [channel.port2]);
}
async function check() {
  if (!navigator.onLine) {
    readVersion();
    return;
  }
  lastCheck = Date.now();
  status("Verificando atualizações…");
  try {
    const reg = await registration;
    if (!reg.installing) await reg.update();
    if (!reg.installing) readVersion();
  } catch {
    status("Não foi possível verificar agora. Tente novamente com conexão.");
  }
}
if (sw) {
  sw.addEventListener("controllerchange", readVersion);
  registration = sw.register("/sw.js", { updateViaCache: "none" });
  registration
    .then((reg) => {
      const monitor = () => {
        const installing = reg.installing;
        if (!installing) return;
        status("Baixando versão para uso offline…");
        installing.addEventListener("statechange", () => {
          if (installing.state === "redundant")
            status("Download incompleto. Tente novamente.");
          if (installing.state === "activated") readVersion();
        });
      };
      reg.addEventListener("updatefound", monitor);
      monitor();
      if (!reg.installing) readVersion();
      lastCheck = Date.now();
    })
    .catch(() => status("Acesso offline indisponível neste navegador."));
  window.addEventListener("online", check);
  window.addEventListener("offline", readVersion);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - lastCheck > 60000) check();
  });
}
export default function PwaUpdates() {
  const [install, offer] = useState(installPrompt);
  const [value, setValue] = useState(message);
  useEffect(() => {
    const sync = () => {
      setValue(message);
      offer(installPrompt);
    };
    events.addEventListener("change", sync);
    sync();
    return () => events.removeEventListener("change", sync);
  }, []);
  if (!sw) return null;
  return (
    <section className="card">
      <h2>Natural Shape · PWA</h2>
      <p role="status">{value}</p>
      {value === pending ? (
        <button className="primary" onClick={() => location.reload()}>
          Aplicar e reabrir
        </button>
      ) : (
        <button className="outline" onClick={check}>
          Verificar atualizações
        </button>
      )}
      <p className="hint">
        A próxima versão abre quando você reabrir o app. Seus treinos ficam
        salvos neste navegador.
      </p>
      <details className="pwa-icon">
        <summary>Ícone na tela inicial</summary>
        <img
          src="/d1-mark-192.png?v=ns21"
          alt="Ícone D1 do Natural Shape"
          width="64"
          height="64"
        />
        <p>
          Este é o ícone publicado. O Android pode manter um atalho antigo mesmo
          após atualizar as telas.
        </p>
        <p>
          Exporte o backup antes de alterar atalhos. Abra o endereço original no
          Chrome com o mesmo perfil e confira os treinos. No menu, procure
          Adicionar à tela inicial. Mantenha o ícone anterior até confirmar os
          dados no novo. Não limpe o armazenamento.
        </p>
        {install && (
          <button
            className="outline"
            onClick={async () => {
              try {
                await install.prompt();
              } finally {
                installPrompt = null;
                offer(null);
              }
            }}
          >
            Instalar pelo navegador
          </button>
        )}
      </details>
    </section>
  );
}
