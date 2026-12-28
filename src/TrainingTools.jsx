import React, { useState, useRef, useEffect } from "react";
import {
  Music2,
  MessageCircle,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Copy,
  ChevronDown,
  Share2,
} from "lucide-react";
import "./focus.css";

const defaults = [
  "Estou treinando. Assim que terminar, te respondo!",
  "Está tudo bem? Se for urgente, pode me ligar.",
  "Termino em uns 15 minutos.",
  "Já vi sua mensagem. Falo com você daqui a pouco.",
];
const android = window.NaturalAndroid;
function Replies({ message }) {
  const [items, setItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("ns-replies")) || defaults;
    } catch {
      return defaults;
    }
  });
  const [index, pick] = useState(0),
    [text, edit] = useState(items[0]),
    [status, report] = useState("");
  const field = useRef();
  function choose(i) {
    pick(i);
    edit(items[i]);
    report("");
  }
  function save() {
    const next = items.map((s, i) => (i === index ? text.trim() : s));
    try {
      localStorage.setItem("ns-replies", JSON.stringify(next));
      setItems(next);
      report("Resposta salva neste aparelho.");
    } catch {
      report("Não foi possível salvar neste navegador.");
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text.trim());
      report("Copiado. Use Responder na notificação e cole o texto.");
    } catch {
      field.current.focus();
      field.current.select();
      report("Selecione Copiar no menu do celular.");
    }
  }
  async function share() {
    try {
      await navigator.share({ text: text.trim() });
    } catch (err) {
      if (err.name !== "AbortError") report("Use Copiar ou Abrir WhatsApp.");
    }
  }
  return (
    <div className="ft-panel">
      <h3>Respostas rápidas</h3>
      {!android && (
        <p className="hint">
          Para ver mensagens e responder aqui por cima, abra as notificações do
          celular e toque em Responder, se disponível. O Natural Shape não lê
          suas conversas.
        </p>
      )}
      <select
        aria-label="Resposta rápida"
        value={index}
        onChange={(e) => choose(+e.target.value)}
      >
        {items.map((s, i) => (
          <option value={i} key={i}>
            {i + 1} · {s}
          </option>
        ))}
      </select>
      <textarea
        aria-label="Texto da resposta"
        ref={field}
        maxLength={500}
        className="formfield"
        rows="3"
        value={text}
        onChange={(e) => {
          edit(e.target.value);
          report("");
        }}
      />
      {android &&
        message &&
        (message.canReply ? (
          <button
            className="primary"
            disabled={!text.trim()}
            onClick={() =>
              android.reply(
                message.id,
                message.title,
                message.text,
                text.trim(),
              )
            }
          >
            Responder a {message.title}
          </button>
        ) : (
          <p>O WhatsApp não ofereceu resposta direta nesta notificação.</p>
        ))}
      <div className="ft-controls">
        <button className="outline" disabled={!text.trim()} onClick={copy}>
          <Copy size={16} />
          Copiar
        </button>
        <button className="outline" disabled={!text.trim()} onClick={save}>
          Salvar modelo
        </button>
      </div>
      {status && <p role="status">{status}</p>}
      {!android && text.trim() && (
        <div className="ft-controls">
          {navigator.share && (
            <button className="outline" onClick={share}>
              <Share2 size={15} />
              Compartilhar
            </button>
          )}
          <a
            href={"https://wa.me/?text=" + encodeURIComponent(text.trim())}
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir WhatsApp ↗
          </a>
        </div>
      )}
      {!android && (
        <p className="hint">
          O link abre o WhatsApp com o texto preparado. Escolha a conversa e
          confirme o envio lá.
        </p>
      )}
    </div>
  );
}
function Player({ expanded }) {
  const input = useRef(),
    audio = useRef(),
    url = useRef();
  const [files, setFiles] = useState([]),
    [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(false),
    [error, fail] = useState(false);
  useEffect(
    () => () => {
      if (url.current) URL.revokeObjectURL(url.current);
    },
    [],
  );
  function play() {
    fail(false);
    audio.current.play().catch((err) => {
      if (err.name !== "AbortError") fail(true);
    });
  }
  function load(i, tracks = files) {
    if (!tracks.length) return;
    const j = (i + tracks.length) % tracks.length;
    const player = audio.current;
    player.pause();
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = URL.createObjectURL(tracks[j]);
    player.src = url.current;
    setIndex(j);
    play();
  }
  useEffect(() => {
    if (!navigator.mediaSession || !files.length) return;
    const actions = {
      previoustrack: () => load(index - 1),
      nexttrack: () => load(index + 1),
      play,
      pause: () => audio.current?.pause(),
    };
    for (const [name, fn] of Object.entries(actions))
      try {
        navigator.mediaSession.setActionHandler(name, fn);
      } catch {}
    return () => {
      for (const name of Object.keys(actions))
        try {
          navigator.mediaSession.setActionHandler(name, null);
        } catch {}
    };
  }, [files, index]);
  return (
    <div hidden={!expanded} className="ft-panel">
      <audio
        ref={audio}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => fail(true)}
        onEnded={() => {
          if (index + 1 < files.length) load(index + 1);
        }}
      />
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept="audio/*"
        onChange={(e) => {
          const tracks = Array.from(e.target.files);
          if (tracks.length) {
            setFiles(tracks);
            load(0, tracks);
          }
          e.target.value = "";
        }}
      />
      {files.length > 0 && (
        <>
          <select
            aria-label="Faixa"
            value={index}
            onChange={(e) => load(+e.target.value)}
          >
            {files.map((f, i) => (
              <option key={i} value={i}>
                {i + 1} · {f.name}
              </option>
            ))}
          </select>
          <div className="ft-controls">
            <button
              className="outline"
              aria-label="Faixa anterior"
              onClick={() => load(index - 1)}
            >
              <SkipBack />
            </button>
            <button
              className="primary"
              aria-label={playing ? "Pausar" : "Reproduzir"}
              onClick={() => (playing ? audio.current.pause() : play())}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button
              className="outline"
              aria-label="Próxima faixa"
              onClick={() => load(index + 1)}
            >
              <SkipForward />
            </button>
          </div>
        </>
      )}
      {error && (
        <p role="status">
          Não foi possível tocar esta faixa. Escolha outro arquivo de áudio.
        </p>
      )}
      <button className="outline full" onClick={() => input.current.click()}>
        {files.length ? "Trocar seleção" : "Escolher músicas do aparelho"}
      </button>
      <p className="hint">
        Áudio local, sem envio de arquivos. Para Spotify ou outro app, use os
        controles do celular.
      </p>
    </div>
  );
}

function AndroidTools({ music, chat }) {
  const [state, update] = useState(null);
  const [selected, select] = useState(null);
  useEffect(() => {
    if (!chat) select(null);
    android.privacy(chat);
    function refresh() {
      if (document.hidden) {
        update(null);
        select(null);
        return;
      }
      try {
        update(JSON.parse(android.snapshot(music, chat)));
      } catch {
        update({ error: true });
      }
    }
    refresh();
    const timer = setInterval(refresh, 1800);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      android.privacy(false);
    };
  }, [music, chat]);
  if (!state) return null;
  if (!state.access)
    return (
      <section className="ft-panel">
        <h3>
          {state.error ? "Conexão indisponível" : "Acesso às notificações"}
        </h3>
        <p>
          O Android permite acesso a todas as notificações. Aqui usamos apenas a
          sessão do Spotify e as notificações ativas do WhatsApp nos painéis
          abertos. As mensagens não ficam salvas.
        </p>
        <p className="hint">
          Permissão opcional. Você pode revogá-la nos ajustes do Android.
        </p>
        <button className="primary" onClick={() => android.settings()}>
          Abrir ajustes do Android
        </button>
      </section>
    );
  const song = state.spotify;
  const current = state.messages?.find((m) => m.id === selected);
  return (
    <>
      {music && (
        <section className="ft-panel">
          <h3>{song?.title || "Spotify"}</h3>
          {!song ? (
            <p>Inicie uma música no Spotify neste celular e volte ao treino.</p>
          ) : (
            <>
              <p>{song.artist}</p>
              <div className="ft-controls">
                <button
                  className="outline"
                  disabled={!song.prev}
                  aria-label="Anterior no Spotify"
                  onClick={() => android.control("prev")}
                >
                  <SkipBack size={18} />
                </button>
                <button
                  className="primary"
                  aria-label={
                    song.playing ? "Pausar Spotify" : "Continuar Spotify"
                  }
                  onClick={() =>
                    android.control(song.playing ? "pause" : "play")
                  }
                >
                  {song.playing ? <Pause size={18} /> : <Play size={18} />}
                </button>
                <button
                  className="outline"
                  disabled={!song.next}
                  aria-label="Próxima no Spotify"
                  onClick={() => android.control("next")}
                >
                  <SkipForward size={18} />
                </button>
              </div>
            </>
          )}
        </section>
      )}
      {chat && (
        <section className="ft-panel">
          <h3>WhatsApp</h3>
          {!state.messages ? (
            <p>Conectando ao Android…</p>
          ) : !state.messages.length ? (
            <p>Nenhuma mensagem nas notificações ativas.</p>
          ) : (
            <>
              <p className="hint">
                Selecione a conversa para responder. Você poderá confirmar antes
                de enviar.
              </p>
              <div style={{ maxHeight: 210, overflowY: "auto" }}>
                {state.messages.map((m) => (
                  <button
                    className="outline"
                    key={m.id}
                    style={{
                      display: "block",
                      width: "100%",
                      whiteSpace: "normal",
                      textAlign: "left",
                      overflowWrap: "anywhere",
                      marginBottom: 6,
                      background: m.id === selected ? "#334124" : undefined,
                    }}
                    aria-pressed={selected === m.id}
                    onClick={() => select(m.id)}
                  >
                    <b>{m.title}</b>
                    <br />
                    {m.text}
                  </button>
                ))}
              </div>
            </>
          )}
          {selected && !current && (
            <p>Notificação atualizada. Selecione a conversa novamente.</p>
          )}
          <button className="outline" onClick={() => android.settings()}>
            Gerenciar acesso
          </button>
        </section>
      )}
      {chat && <Replies message={current} />}
    </>
  );
}
export default function TrainingTools() {
  const [music, show] = useState(false),
    [chat, toggle] = useState(false);
  return (
    <div className="ft-tools">
      <div className="ft-controls">
        <button
          className="outline"
          aria-expanded={music}
          onClick={() => show(!music)}
        >
          <Music2 size={17} />
          {android ? "Spotify" : "Música"}
          <ChevronDown size={14} />
        </button>
        <button
          className="outline"
          aria-expanded={chat}
          onClick={() => toggle(!chat)}
        >
          <MessageCircle size={17} />
          WhatsApp
          <ChevronDown size={14} />
        </button>
      </div>
      {android && (music || chat) && <AndroidTools music={music} chat={chat} />}
      {android && music && (
        <details>
          <summary>Áudio do aparelho</summary>
          <Player expanded />
        </details>
      )}
      {!android && (
        <>
          <Player expanded={music} />
          <div hidden={!chat}>
            <Replies />
          </div>
        </>
      )}
    </div>
  );
}
