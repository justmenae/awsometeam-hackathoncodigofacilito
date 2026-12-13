const API_URL = "https://plxahon6nrlby5w5huoktsjnii0gqkeb.lambda-url.us-east-2.on.aws/";

let escenarios = [];
let estadoActual = null;

const elSelect = document.getElementById("escenarioSelect");
const elTitulo = document.getElementById("tituloEntrega");
const elDias = document.getElementById("diasRestantes");
const elRubrica = document.getElementById("rubricaClave");
const elIntegrantes = document.getElementById("integrantesContainer");
const elBtnAnalizar = document.getElementById("btnAnalizar");
const elStatus = document.getElementById("statusMsg");
const elResultadoSection = document.getElementById("resultadoSection");
const elMetricasBox = document.getElementById("metricasBox");
const elPlanIaBox = document.getElementById("planIaBox");
const elHistorialList = document.getElementById("historialList");

function clonarEscenario(esc) {
  return JSON.parse(JSON.stringify(esc));
}

function renderIntegrantes() {
  elIntegrantes.innerHTML = "";
  estadoActual.integrantes.forEach((miembro, idx) => {
    const card = document.createElement("div");
    card.className = "integrante-card";
    card.innerHTML = `
      <div class="integrante-grid">
        <div class="field">
          <label>Nombre</label>
          <input type="text" data-idx="${idx}" data-campo="nombre" value="${miembro.nombre ?? ""}" />
        </div>
        <div class="field">
          <label>Rol</label>
          <input type="text" data-idx="${idx}" data-campo="rol" value="${miembro.rol ?? ""}" />
        </div>
        <div class="field">
          <label>Avance (%)</label>
          <input type="number" min="0" max="100" data-idx="${idx}" data-campo="avance_pct" value="${miembro.avance_pct ?? 0}" />
        </div>
        <div class="field">
          <label>Estado</label>
          <select data-idx="${idx}" data-campo="estado">
            <option value="en_progreso" ${miembro.estado === "en_progreso" ? "selected" : ""}>en_progreso</option>
            <option value="bloqueado" ${miembro.estado === "bloqueado" ? "selected" : ""}>bloqueado</option>
            <option value="completado" ${miembro.estado === "completado" ? "selected" : ""}>completado</option>
          </select>
        </div>
        <div class="field">
          <label>Bloqueo</label>
          <input type="text" data-idx="${idx}" data-campo="bloqueo" value="${miembro.bloqueo ?? ""}" />
        </div>
      </div>
    `;
    elIntegrantes.appendChild(card);
  });
}

function cargarEnFormulario(esc) {
  estadoActual = clonarEscenario(esc);
  elTitulo.value = estadoActual.titulo_entrega ?? "";
  elDias.value = estadoActual.dias_restantes ?? 0;
  elRubrica.value = Array.isArray(estadoActual.rubrica_clave)
    ? estadoActual.rubrica_clave.join(", ")
    : (estadoActual.rubrica_clave ?? "");
  renderIntegrantes();
}

function recolectarPayload() {
  return {
    escenario_id: estadoActual.escenario_id,
    titulo_entrega: elTitulo.value.trim(),
    dias_restantes: Number(elDias.value || 0),
    rubrica_clave: elRubrica.value.trim(),
    integrantes: estadoActual.integrantes.map((m) => ({
      nombre: m.nombre,
      rol: m.rol,
      avance_pct: Number(m.avance_pct || 0),
      estado: m.estado,
      bloqueo: m.bloqueo || "",
    })),
  };
}

function pintarResultado(data) {
  elResultadoSection.classList.remove("hidden");

  const metricas = data.metricas || {};
  const promedio = metricas.promedio_avance ?? metricas.avance_promedio ?? "—";
  const riesgo = String(metricas.riesgo_general ?? metricas.nivel_riesgo ?? "medio").toLowerCase();
  const bloqueosCount = Array.isArray(metricas.con_bloqueo)
    ? metricas.con_bloqueo.length
    : (metricas.total_bloqueos ?? 0);

  elMetricasBox.innerHTML = `
    <span class="metric-pill">Promedio avance: ${promedio}%</span>
    <span class="metric-pill">Bloqueos: ${bloqueosCount}</span>
    <span class="metric-pill riesgo-${riesgo}">Riesgo: ${riesgo.toUpperCase()}</span>
  `;

  const ia = data.auditoria_ia || {};
  if (typeof data.plan_ia === "string" && data.plan_ia.trim()) {
    elPlanIaBox.innerHTML = `<pre style="white-space:pre-wrap;margin:0;">${data.plan_ia}</pre>`;
  } else {
    const cuellos = (ia.cuellos_de_botella || []).map((c) => `<li>${c}</li>`).join("");
    const acciones = (ia.acciones_inmediatas || []).map((a) => `<li>${a}</li>`).join("");
    elPlanIaBox.innerHTML = `
      <p><strong>Resumen:</strong> ${ia.resumen_ejecutivo || "Sin resumen."}</p>
      <p><strong>Cuellos de botella:</strong></p>
      <ul>${cuellos || "<li>Ninguno reportado</li>"}</ul>
      <p><strong>Acciones inmediatas:</strong></p>
      <ul>${acciones || "<li>Sin acciones pendientes</li>"}</ul>
    `;
  }

  const historial = Array.isArray(data.historial) ? data.historial : [];
  if (historial.length > 0) {
    elHistorialList.innerHTML = historial
      .map((h) => `<li>${h.timestamp || ""} — Avance: ${h.avance_promedio ?? h.promedio_avance ?? "—"}% — Riesgo: ${h.nivel_riesgo ?? h.riesgo_general ?? ""}</li>`)
      .join("");
  } else {
    const ts = data.timestamp || new Date().toISOString();
    elHistorialList.innerHTML = `<li>${ts} — Avance: ${promedio}% — Riesgo: ${riesgo.toUpperCase()} (guardado en DynamoDB)</li>`;
  }
}

async function init() {
  try {
    const res = await fetch("./escenarios.json");
    escenarios = await res.json();
    elSelect.innerHTML = "";
    escenarios.forEach((esc, i) => {
      const opt = document.createElement("option");
      opt.value = i;
      opt.textContent = `${esc.escenario_id} (${esc.dias_restantes}d)`;
      elSelect.appendChild(opt);
    });
    if (escenarios.length > 0) {
      cargarEnFormulario(escenarios[0]);
    }
  } catch (err) {
    elStatus.textContent = `Error cargando escenarios.json: ${err.message}`;
  }
}

elSelect.addEventListener("change", (e) => {
  const idx = Number(e.target.value);
  if (escenarios[idx]) {
    cargarEnFormulario(escenarios[idx]);
  }
});

elIntegrantes.addEventListener("input", (e) => {
  const idx = e.target.dataset.idx;
  const campo = e.target.dataset.campo;
  if (idx !== undefined && campo && estadoActual?.integrantes[idx]) {
    estadoActual.integrantes[idx][campo] =
      campo === "avance_pct" ? Number(e.target.value) : e.target.value;
  }
});

elIntegrantes.addEventListener("change", (e) => {
  const idx = e.target.dataset.idx;
  const campo = e.target.dataset.campo;
  if (idx !== undefined && campo && estadoActual?.integrantes[idx]) {
    estadoActual.integrantes[idx][campo] = e.target.value;
  }
});

elBtnAnalizar.addEventListener("click", async () => {
  if (!API_URL || API_URL === "https://plxahon6nrlby5w5huoktsjnii0gqkeb.lambda-url.us-east-2.on.aws/") {
    elStatus.textContent = "Paso A listo: configura API_URL en app.js para pasar al Paso B.";
    return;
  }

  elBtnAnalizar.disabled = true;
  elStatus.textContent = "Analizando con Lambda y Bedrock...";

  try {
    const payload = recolectarPayload();
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    pintarResultado(data);
    elStatus.textContent = "Auditoría completada y registrada.";
  } catch (err) {
    elStatus.textContent = `Error al consultar Lambda: ${err.message}`;
  } finally {
    elBtnAnalizar.disabled = false;
  }
});

init();
