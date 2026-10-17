// src/components/Chat.jsx
//
// Módulo "Bate-papo": duas abas — Tutor IA (conversa privada com um tutor
// virtual, via /api/chat-tutor) e Comunidade (mural público em tempo real
// entre usuários logados, via Supabase Realtime). Reutiliza supabaseClient,
// AuthContext e os tokens de tema já existentes.

import React, { useState, useEffect, useRef, useCallback } from "react";
import { Bot, Users, Send, Loader2, Trash2 } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { C, S } from "../lib/theme";

export default function Chat() {
  const [tab, setTab] = useState("tutor");

  return (
    <div style={{ height: "calc(100vh - 61px)", display: "flex", flexDirection: "column" }}>
      <div className="page-pad-top" style={{ maxWidth: 900, margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <h1 style={{ fontSize: 24, marginBottom: 16 }}>Bate-papo</h1>
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          {[
            { key: "tutor", label: "Tutor IA", icon: Bot },
            { key: "comunidade", label: "Comunidade", icon: Users },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "9px 16px", borderRadius: 9, cursor: "pointer",
                border: `1px solid ${tab === t.key ? C.accent : C.border}`,
                background: tab === t.key ? "rgba(88,166,255,0.12)" : "transparent",
                color: tab === t.key ? C.accent : C.text, fontWeight: 600, fontSize: 14,
              }}
            >
              <t.icon size={15} /> {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="page-pad-bottom" style={{ flex: 1, minHeight: 0, maxWidth: 900, margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        {tab === "tutor" ? <TutorIA /> : <Comunidade />}
      </div>
    </div>
  );
}

function BolhaBase({ children, isUser, corBorda }) {
  return (
    <div style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start" }}>
      <div style={{
        maxWidth: "78%", padding: "10px 14px", borderRadius: 14,
        background: isUser ? "rgba(88,166,255,0.14)" : C.card,
        border: `1px solid ${isUser ? "rgba(88,166,255,0.3)" : corBorda || C.border}`,
        borderBottomRightRadius: isUser ? 4 : 14, borderBottomLeftRadius: isUser ? 14 : 4,
      }}>
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tutor IA
// ---------------------------------------------------------------------------
function TutorIA() {
  const { user } = useAuth();
  const [mensagens, setMensagens] = useState([]);
  const [texto, setTexto] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);
  const fimRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("chat_tutor_mensagens").select("*")
      .eq("user_id", user.id).order("criado_em", { ascending: true })
      .then(({ data }) => { setMensagens(data || []); setCarregando(false); });
  }, [user]);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensagens, enviando]);

  async function enviar() {
    const conteudo = texto.trim();
    if (!conteudo || enviando) return;
    setTexto("");
    setErro(null);

    const minhaMsg = { role: "user", conteudo, criado_em: new Date().toISOString() };
    const novasMensagens = [...mensagens, minhaMsg];
    setMensagens(novasMensagens);
    setEnviando(true);

    try {
      const { error: insertError } = await supabase.from("chat_tutor_mensagens")
        .insert({ user_id: user.id, role: "user", conteudo });
      if (insertError) throw insertError;

      const res = await fetch("/api/chat-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensagens: novasMensagens.map((m) => ({ role: m.role, conteudo: m.conteudo })) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao consultar o tutor.");

      const respostaMsg = { role: "model", conteudo: data.resposta, criado_em: new Date().toISOString() };
      setMensagens((prev) => [...prev, respostaMsg]);
      await supabase.from("chat_tutor_mensagens").insert({ user_id: user.id, role: "model", conteudo: data.resposta });
    } catch (err) {
      setErro(err.message || "Não foi possível falar com o tutor agora.");
    } finally {
      setEnviando(false);
    }
  }

  async function limparConversa() {
    await supabase.from("chat_tutor_mensagens").delete().eq("user_id", user.id);
    setMensagens([]);
  }

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, paddingBottom: 10 }}>
        {carregando ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
            <Loader2 size={22} color={C.muted} style={{ animation: "spin 1s linear infinite" }} />
          </div>
        ) : mensagens.length === 0 ? (
          <div style={{ ...S.card, textAlign: "center", padding: 32 }}>
            <Bot size={28} color={C.accent} style={{ marginBottom: 10 }} />
            <p style={{ margin: 0, fontWeight: 600 }}>Tire suas dúvidas com o tutor</p>
            <p style={{ ...S.mutedText, margin: "6px 0 0" }}>Pergunte sobre qualquer matéria do ENEM — o tutor está aqui pra ajudar.</p>
          </div>
        ) : (
          mensagens.map((m, i) => (
            <BolhaBase key={i} isUser={m.role === "user"}>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{m.conteudo}</p>
            </BolhaBase>
          ))
        )}
        {enviando && (
          <BolhaBase isUser={false}>
            <Loader2 size={14} color={C.muted} style={{ animation: "spin 1s linear infinite" }} />
          </BolhaBase>
        )}
        <div ref={fimRef} />
      </div>

      {erro && <p style={{ color: C.danger, fontSize: 13, margin: "0 0 8px" }}>{erro}</p>}

      <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); } }}
          placeholder="Digite sua dúvida..."
          rows={1}
          style={{
            flex: 1, resize: "none", padding: "12px 14px", borderRadius: 12,
            border: `1px solid ${C.border}`, background: C.card, color: C.text,
            fontSize: 14, fontFamily: "inherit", maxHeight: 120,
          }}
        />
        <button
          onClick={enviar}
          disabled={!texto.trim() || enviando}
          style={{
            ...S.btnPrimary(!texto.trim() || enviando), width: 44, height: 44, borderRadius: 12,
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, padding: 0,
          }}
        >
          <Send size={17} />
        </button>
        {mensagens.length > 0 && (
          <button
            onClick={limparConversa}
            title="Limpar conversa"
            style={{ ...S.btnGhost, width: 44, height: 44, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", padding: 0, flexShrink: 0 }}
          >
            <Trash2 size={16} color={C.muted} />
          </button>
        )}
      </div>
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Comunidade (tempo real)
// ---------------------------------------------------------------------------
function Comunidade() {
  const { user } = useAuth();
  const [mensagens, setMensagens] = useState([]);
  const [perfis, setPerfis] = useState({}); // { user_id: apelido }
  const [texto, setTexto] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);
  const fimRef = useRef(null);

  const carregarPerfil = useCallback(async (userId) => {
    setPerfis((prev) => {
      if (prev[userId]) return prev;
      supabase.from("profiles").select("id, apelido").eq("id", userId).maybeSingle()
        .then(({ data }) => {
          if (data) setPerfis((p) => ({ ...p, [userId]: data.apelido || "Estudante" }));
        });
      return prev;
    });
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("chat_comunidade_mensagens").select("*")
        .order("criado_em", { ascending: true }).limit(100);
      setMensagens(data || []);
      setCarregando(false);
      const idsUnicos = [...new Set((data || []).map((m) => m.user_id))];
      idsUnicos.forEach(carregarPerfil);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canal = supabase
      .channel("chat_comunidade_realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_comunidade_mensagens" }, (payload) => {
        setMensagens((prev) => [...prev, payload.new]);
        carregarPerfil(payload.new.user_id);
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "chat_comunidade_mensagens" }, (payload) => {
        setMensagens((prev) => prev.filter((m) => m.id !== payload.old.id));
      })
      .subscribe();

    return () => { supabase.removeChannel(canal); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensagens]);

  async function enviar() {
    const conteudo = texto.trim();
    if (!conteudo || enviando) return;
    setTexto("");
    setEnviando(true);
    setErro(null);
    try {
      const { error } = await supabase.from("chat_comunidade_mensagens").insert({ user_id: user.id, conteudo });
      if (error) throw error;
      // A própria mensagem chega de volta via Realtime — não precisa inserir localmente aqui.
    } catch (err) {
      setErro(err.message || "Não foi possível enviar a mensagem.");
    } finally {
      setEnviando(false);
    }
  }

  async function apagarMensagem(id) {
    await supabase.from("chat_comunidade_mensagens").delete().eq("id", id);
  }

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, paddingBottom: 10 }}>
        {carregando ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
            <Loader2 size={22} color={C.muted} style={{ animation: "spin 1s linear infinite" }} />
          </div>
        ) : mensagens.length === 0 ? (
          <div style={{ ...S.card, textAlign: "center", padding: 32 }}>
            <Users size={28} color={C.accent} style={{ marginBottom: 10 }} />
            <p style={{ margin: 0, fontWeight: 600 }}>Ninguém disse nada ainda</p>
            <p style={{ ...S.mutedText, margin: "6px 0 0" }}>Seja o primeiro a puxar assunto com a comunidade.</p>
          </div>
        ) : (
          mensagens.map((m) => {
            const isMinha = m.user_id === user?.id;
            return (
              <div key={m.id} style={{ display: "flex", flexDirection: "column", alignItems: isMinha ? "flex-end" : "flex-start" }}>
                {!isMinha && (
                  <span style={{ ...S.mutedText, fontSize: 11, marginBottom: 3, marginLeft: 4 }}>
                    {perfis[m.user_id] || "Estudante"}
                  </span>
                )}
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {isMinha && (
                    <button
                      onClick={() => apagarMensagem(m.id)}
                      title="Apagar mensagem"
                      style={{ background: "transparent", border: "none", cursor: "pointer", padding: 2 }}
                    >
                      <Trash2 size={12} color={C.muted} />
                    </button>
                  )}
                  <BolhaBase isUser={isMinha}>
                    <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{m.conteudo}</p>
                  </BolhaBase>
                </div>
              </div>
            );
          })
        )}
        <div ref={fimRef} />
      </div>

      {erro && <p style={{ color: C.danger, fontSize: 13, margin: "0 0 8px" }}>{erro}</p>}

      <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); } }}
          placeholder="Diga algo para a comunidade..."
          rows={1}
          maxLength={1000}
          style={{
            flex: 1, resize: "none", padding: "12px 14px", borderRadius: 12,
            border: `1px solid ${C.border}`, background: C.card, color: C.text,
            fontSize: 14, fontFamily: "inherit", maxHeight: 120,
          }}
        />
        <button
          onClick={enviar}
          disabled={!texto.trim() || enviando}
          style={{
            ...S.btnPrimary(!texto.trim() || enviando), width: 44, height: 44, borderRadius: 12,
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, padding: 0,
          }}
        >
          <Send size={17} />
        </button>
      </div>
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
