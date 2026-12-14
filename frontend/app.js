const API_URL = "[https://plxahon6nrlby5w5huoktsjnii0gqkeb.lambda-url.us-east-2.on.aws/](https://plxahon6nrlby5w5huoktsjnii0gqkeb.lambda-url.us-east-2.on.aws/)";

let escenarios = [];
let estadoActual = null;
let rubricaAdjunto = {
  nombre: "",
  tipo: "",
  textoExtraido: "",
  imagenBase64: "",
  imagenesBase64: [],
};

const elSelect = document.getElementById("escenarioSelect");
const elTitulo = document.getElementById("tituloEntrega");
const elDias = document.getElementById("diasRestantes");
const elDiasTexto = document.getElementById("diasRestantesTexto");
const elBtnCalendario = document.getElementById("btnCalendario");
const elCalendarioPopover = document.getElementById("calendarioPopover");
const elRubricaFile = document.getElementById("rubricaFile");
const elRubricaEstado = document.getElementById("rubricaEstado");
const elRubricaContenido = document.getElementById("rubricaContenido");
const elBtnAgregarIntegrante = document.getElementById("btnAgregarIntegrante");
const elIntegrantes = document.getElementById("integrantesContainer");
const elBtnAnalizar = document.getElementById("btnAnalizar");
const elStatus = document.getElementById("statusMsg");
const elResultadoSection = document.getElementById("resultadoSection");
const elMetricasBox = document.getElementById("metricasBox");
const elPlanIaBox = document.getElementById("planIaBox");

function clonarEscenario(esc) {
  return JSON.parse(JSON.stringify(esc));
}

function obtenerFechaEntrega(dias) {
  const hoy = new Date();
  hoy.setHours(12, 0, 0, 0);
  const entrega = new Date(hoy);
  entrega.setDate(hoy.getDate() + Math.max(0, Number(dias || 0)));
  return { hoy, entrega };
}

function renderCalendario() {
  const dias = Math.max(0, Number(elDias?.value || 0));
  const { hoy, entrega } = obtenerFechaEntrega(dias);

  if (elDiasTexto) {
    elDiasTexto.textContent = `${dias} ${dias === 1 ? "día restante" : "días restantes"}`;
  }

  const anio = entrega.getFullYear();
  const mes = entrega.getMonth();
  const diaEntrega = entrega.getDate();

  const primerDiaSemana = new Date(anio, mes, 1).getDay();
  const totalDiasMes = new Date(anio, mes + 1, 0).getDate();
  const nombreMes = entrega.toLocaleDateString("es-PE", { month: "long", year: "numeric" });

  let celdas = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"]
    .map((d) => `<div class="cal-day-name">${d}</div>`)
    .join("");

  for (let i = 0; i < primerDiaSemana; i++) {
    celdas += `<div></div>`;
  }

  for (let d = 1; d <= totalDiasMes; d++) {
    const fechaCelda = new Date(anio, mes, d, 12, 0, 0);
    const diffDias = Math.round((fechaCelda - hoy) / (1000 * 60 * 60 * 24));
    const esPasado = diffDias < 0;
    const esEntrega = d === diaEntrega;
    const cls = esEntrega ? "cal-day-btn dia-entrega" : "cal-day-btn";

    celdas += `<button type="button" class="${cls}" data-dias="${diffDias}" ${esPasado ? "disabled" : ""}>${d}</button>`;
  }

  if (elCalendarioPopover) {
    elCalendarioPopover.innerHTML = `
      <div class="cal-header">Entrega: ${diaEntrega} de ${nombreMes}</div>
      <div class="cal-grid">${celdas}</div>
    `;
  }
}

function renderIntegrantes() {
  elIntegrantes.innerHTML = "";
  if (!estadoActual) return;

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
            <option value="en_revision" ${miembro.estado === "en_revision" ? "selected" : ""}>en_revision</option>
            <option value="completado" ${miembro.estado === "completado" ? "selected" : ""}>completado</option>
          </select>
        </div>
        <div class="field">
          <label>Bloqueo</label>
          <textarea class="bloqueo-input" data-idx="${idx}" data-campo="bloqueo">${miembro.bloqueo ?? ""}</textarea>
        </div>
      </div>
    `;
    elIntegrantes.appendChild(card);
  });
}

function cargarEnFormulario(esc) {
  estadoActual = clonarEscenario(esc);

  if (elTitulo) {
    elTitulo.value = estadoActual.titulo_entrega ?? "";
  }
  if (elDias) {
    elDias.value = estadoActual.dias_restantes ?? 0;
  }
  renderCalendario();

  rubricaAdjunto = {
    nombre: "",
    tipo: "",
    textoExtraido: "",
    imagenBase64: "",
    imagenesBase64: [],
  };

  if (elRubricaFile) elRubricaFile.value = "";
  if (elRubricaEstado) elRubricaEstado.textContent = "";

  if (elRubricaContenido) {
    if (estadoActual.rubrica_clave && typeof estadoActual.rubrica_clave === "object") {
      elRubricaContenido.value = Object.entries(estadoActual.rubrica_clave)
        .map(([k, v]) => `${k}: ${v ? "cumple" : "pendiente"}`)
        .join("\n");
    } else {
      elRubricaContenido.value = estadoActual.rubrica_clave ?? "";
    }
  }

  renderIntegrantes();
}

function recolectarPayload() {
  const tituloDesdeInput = elTitulo ? elTitulo.value.trim() : "";
  const tituloRespaldo = estadoActual?.titulo_entrega ?? "";

  return {
    escenario_id: estadoActual?.escenario_id ?? "escenario-demo",
    titulo_entrega: tituloDesdeInput || tituloRespaldo,
    dias_restantes: Math.max(0, Number(elDias?.value ?? estadoActual?.dias_restantes ?? 0)),
    rubrica_clave: elRubricaContenido ? elRubricaContenido.value.trim() : "",
    rubrica_archivo: rubricaAdjunto,
    integrantes: (estadoActual?.integrantes || []).map((m) => ({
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
    const rubricaEval = (ia.evaluacion_rubrica || []).map((r) => `<li>${r}</li>`).join("");
    const cuellos = (ia.cuellos_de_botella || []).map((c) => `<li>${c}</li>`).join("");
    const acciones = (ia.acciones_inmediatas || []).map((a) => `<li>${a}</li>`).join("");
    elPlanIaBox.innerHTML = `
      <p><strong>Resumen:</strong> ${ia.resumen_ejecutivo || "Sin resumen."}</p>
      <p><strong>Auditoría frente a la rúbrica:</strong></p>
      <ul>${rubricaEval || "<li>Sin desglose por criterio</li>"}</ul>
      <p><strong>Cuellos de botella:</strong></p>
      <ul>${cuellos || "<li>Ninguno reportado</li>"}</ul>
      <p><strong>Acciones inmediatas:</strong></p>
      <ul>${acciones || "<li>Sin acciones pendientes</li>"}</ul>
    `;
  }
}

async function extraerPdfTextoOImagenes(file, maxPaginasImagen = 4) {
  if (!window.pdfjsLib) return { texto: "", imagenes: [] };
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "[https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js](https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js)";

  const buffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
  let textoFinal = "";
  const imagenes = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();

    const items = content.items
      .filter((it) => it.str && it.str.trim())
      .map((it) => ({
        str: it.str.trim(),
        x: it.transform[4],
        y: it.transform[5],
      }))
      .sort((a, b) => {
        const bandaA = Math.round(a.y / 8);
        const bandaB = Math.round(b.y / 8);
        if (bandaA !== bandaB) return bandaB - bandaA;
        return a.x - b.x;
      });

    let lineaActual = "";
    let ultimaBanda = null;

    for (const it of items) {
      const banda = Math.round(it.y / 8);
      if (ultimaBanda !== null && banda !== ultimaBanda) {
        textoFinal += lineaActual.trim() + "\n";
        lineaActual = it.str + " ";
      } else {
        lineaActual += (lineaActual ? " | " : "") + it.str;
      }
      ultimaBanda = banda;
    }

    if (lineaActual.trim()) {
      textoFinal += lineaActual.trim() + "\n";
    }
    textoFinal += "\n";

    if (p <= maxPaginasImagen) {
      const viewport = page.getViewport({ scale: 1.8 });
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: ctx, viewport }).promise;
      const dataUrl = canvas.toDataURL("image/png");
      imagenes.push({
        format: "png",
        bytesBase64: dataUrl.split(",")[1],
      });
    }
  }

  const textoLimpio = textoFinal.trim();
  return {
    texto: textoLimpio,
    imagenes: textoLimpio.length < 180 ? imagenes : [],
  };
}

function leerArchivoBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.includes(",") ? result.split(",")[1] : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

elRubricaFile.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  elRubricaEstado.textContent = `Procesando ${file.name}...`;
  rubricaAdjunto = {
    nombre: file.name,
    tipo: file.type,
    textoExtraido: "",
    imagenBase64: "",
    imagenesBase64: [],
  };

  try {
    const ext = file.name.split(".").pop().toLowerCase();

    if (ext === "docx") {
      const buffer = await file.arrayBuffer();
      const res = await window.mammoth.extractRawText({ arrayBuffer: buffer });
      rubricaAdjunto.textoExtraido = (res.value || "").trim();
      elRubricaContenido.value =
        rubricaAdjunto.textoExtraido || "DOCX cargado sin texto detectado.";
      elRubricaEstado.textContent = `Rúbrica DOCX lista: ${file.name}`;
    } else if (ext === "pdf") {
      const { texto, imagenes } = await extraerPdfTextoOImagenes(file);
      rubricaAdjunto.textoExtraido = texto;
      rubricaAdjunto.imagenesBase64 = imagenes;

      if (texto.length >= 180) {
        elRubricaContenido.value = texto;
        elRubricaEstado.textContent = `Rúbrica PDF (texto) lista: ${file.name}`;
      } else {
        elRubricaContenido.value =
          texto ||
          "PDF en tabla o imagen: se enviará renderizado como imagen para lectura visual completa por la IA.";
        elRubricaEstado.textContent = `Rúbrica PDF con tabla/imagen lista para analizar: ${file.name}`;
      }
    } else if (ext === "jpg" || ext === "jpeg" || ext === "png") {
      const b64 = await leerArchivoBase64(file);
      const fmt = ext === "png" ? "png" : "jpeg";
      rubricaAdjunto.imagenBase64 = b64;
      rubricaAdjunto.imagenesBase64 = [{ format: fmt, bytesBase64: b64 }];
      rubricaAdjunto.textoExtraido = `Rúbrica en imagen (${file.name}) enviada para lectura visual directa.`;
      elRubricaContenido.value = rubricaAdjunto.textoExtraido;
      elRubricaEstado.textContent = `Rúbrica imagen lista para analizar de frente: ${file.name}`;
    } else {
      throw new Error("Formato no soportado. Usa JPG, PNG, DOCX o PDF.");
    }
  } catch (err) {
    elRubricaEstado.textContent = `Error al leer rúbrica: ${err.message}`;
  }
});

elBtnCalendario.addEventListener("click", () => {
  renderCalendario();
  elCalendarioPopover.classList.toggle("hidden");
});

elCalendarioPopover.addEventListener("click", (e) => {
  const btn = e.target.closest(".cal-day-btn");
  if (!btn || btn.disabled) return;
  const nuevosDias = Math.max(0, Number(btn.dataset.dias || 0));
  elDias.value = nuevosDias;
  if (estadoActual) estadoActual.dias_restantes = nuevosDias;
  renderCalendario();
});

elDias.addEventListener("input", () => {
  const dias = Math.max(0, Number(elDias.value || 0));
  if (estadoActual) estadoActual.dias_restantes = dias;
  renderCalendario();
});

elBtnAgregarIntegrante.addEventListener("click", () => {
  if (!estadoActual) return;
  estadoActual.integrantes.push({
    nombre: "",
    rol: "",
    avance_pct: 0,
    estado: "en_progreso",
    bloqueo: "",
  });
  renderIntegrantes();
});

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
  if (!API_URL || API_URL === "") {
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
