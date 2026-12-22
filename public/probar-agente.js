(() => {
  const IDEAS = {
    equipo: ["vendí un khamrah a 185 por nequi", "sí", "¿cuántos hawas quedan?", "¿cuánto vendimos hoy?", "deshacer"],
    cliente: ["hola, busco algo dulce para mi novia", "¿tienen el sauvage?", "¿cuánto vale el envío a Montería?", "¿eres un robot?"],
  };
  const chat = document.getElementById("chat"), campo = document.getElementById("texto"), ideas = document.getElementById("ideas");
  const enviar = document.querySelector("#forma button"), roles = document.querySelectorAll("[data-rol]");
  const vacio = () => ({ estado: null, burbujas: [] });
  const charlas = { equipo: vacio(), cliente: vacio() };
  let rol = "equipo", ocupado = false;

  function pintar() {
    chat.textContent = "";
    for (const b of charlas[rol].burbujas) {
      const d = document.createElement("div");
      d.className = "m " + b.clase;
      if (b.foto) { const i = document.createElement("img"); i.src = b.foto; i.alt = "Foto del perfume"; d.append(i); } else d.textContent = b.texto;
      chat.append(d);
    }
    if (ocupado) { const d = document.createElement("div"); d.className = "m"; d.textContent = "escribiendo... (a veces tarda hasta un minuto)"; chat.append(d); }
    chat.scrollTop = chat.scrollHeight;
    for (const r of roles) { r.setAttribute("aria-pressed", String(r.dataset.rol === rol)); r.disabled = ocupado; }
    enviar.disabled = ocupado;
    document.getElementById("nuevo").disabled = ocupado;
    ideas.textContent = "";
    for (const t of IDEAS[rol]) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = t; b.disabled = ocupado;
      b.onclick = () => mandar(t);
      ideas.append(b);
    }
  }

  async function mandar(texto) {
    texto = texto.trim();
    if (!texto || ocupado) return;
    const c = charlas[rol];
    c.burbujas.push({ clase: "yo", texto });
    ocupado = true; pintar();
    try {
      const res = await fetch("/api/probar-agente", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rol, texto, estado: c.estado }) });
      const datos = await res.json();
      if (!res.ok) throw new Error(datos.error);
      c.estado = datos.estado;
      for (const s of datos.salida) {
        if (s.tipo === "foto") c.burbujas.push({ clase: "", foto: s.texto });
        else if (s.tipo === "aviso") c.burbujas.push({ clase: "nota", texto: "Aviso que te llegaría a ti: " + s.texto + "\n\nEl agente sigue contestando hasta que uno de ustedes escriba en el chat." });
        else c.burbujas.push({ clase: "", texto: s.texto });
      }
      if (!datos.salida.length) c.burbujas.push({ clase: "nota", texto: "El agente no contesta este mensaje." });
    } catch (e) {
      c.burbujas.push({ clase: "nota", texto: "No se pudo probar este mensaje. Intenta otra vez." });
    }
    ocupado = false; pintar(); campo.focus();
  }

  document.getElementById("forma").onsubmit = (e) => { e.preventDefault(); const t = campo.value; if (!ocupado) { campo.value = ""; mandar(t); } };
  document.getElementById("nuevo").onclick = () => { charlas[rol] = vacio(); pintar(); };
  for (const r of roles) r.onclick = () => { rol = r.dataset.rol; pintar(); };
  pintar();
})();
