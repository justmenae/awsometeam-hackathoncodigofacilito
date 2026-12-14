const API_URL = "https://plxahon6nrlby5w5huoktsjnii0gqkeb.lambda-url.us-east-2.on.aws/";

let escenarios = [];
let estadoActual = null;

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

let rubricaAdjunto = {
  nombre: "",
  tipo: "",
  textoExtraido: "",
  imagenBase64: "",
  imagenesBase64: [],
};

async function extraerPdfTextoOImagenes(file, maxPaginasImagen = 4) {
  if (!window.pdfjsLib) return { texto: "", imagenes: [] };
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

  const buffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
  let textoFinal = "";
  const imagenes = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const items = content.items
      .filter((it) => it.str && it.str.trim())
      .sort((a, b) => {
        const dy = Math.round(b.transform[5]) - Math.round(a.transform[5]);
        return dy !== 0 ? dy : a.transform[4] - b.transform[4];
      });

    let lineaActual = "";
    let ultimoY = null;
    for (const it of items) {
      const y = Math.round(it.transform[5]);
      if (ultimoY !== null && Math.abs(y - ultimoY) > 6) {
        textoFinal += lineaActual.trim() + "\n";
        lineaActual = "";
      }
      lineaActual += it.str + " ";
      ultimoY = y;
    }
    if (lineaActual.trim()) textoFinal += lineaActual.trim() + "\n";
    textoFinal += "\n";

    // Si el PDF tiene poco o nada de texto, convertimos la página a PNG para lectura visual
    if (p <= maxPaginasImagen) {
      const viewport = page.getViewport({ scale: 1.5 });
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
  // Solo devolvemos imágenes si el PDF parece escaneado/imagen (poco texto)
  return {
    texto: textoLimpio,
    imagenes: textoLimpio.length < 40 ? imagenes : [],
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

      if (texto.length >= 40) {
        elRubricaContenido.value = texto;
        elRubricaEstado.textContent = `Rúbrica PDF (texto) lista: ${file.name}`;
      } else {
        elRubricaContenido.value =
          texto || "PDF sin texto seleccionable: se enviarán las páginas como imagen para análisis visual.";
        elRubricaEstado.textContent = `Rúbrica PDF (imagen/escaneada) lista para analizar de frente: ${file.name}`;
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
// Lectura de archivo de rúbrica (JPG, PNG, DOCX, PDF)
async function extraerTextoPdf(file) {
  if (!window.pdfjsLib) return "";
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const buffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
  let texto = "";
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    texto += content.items.map((item) => item.str).join(" ") + "\n";
  }
  return texto.trim();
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
  rubricaAdjunto = { nombre: file.name, tipo: file.type, textoExtraido: "", imagenBase64: "" };

  try {
    const ext = file.name.split(".").pop().toLowerCase();
    if (ext === "docx") {
      const buffer = await file.arrayBuffer();
      const res = await window.mammoth.extractRawText({ arrayBuffer: buffer });
      rubricaAdjunto.textoExtraido = (res.value || "").trim();
    } else if (ext === "pdf") {
      rubricaAdjunto.textoExtraido = await extraerTextoPdf(file);
    } else if (ext === "jpg" || ext === "jpeg" || ext === "png") {
      rubricaAdjunto.imagenBase64 = await leerArchivoBase64(file);
      rubricaAdjunto.textoExtraido = `Archivo de imagen adjunto: ${file.name}`;
    } else {
      throw new Error("Formato no soportado. Usa JPG, PNG, DOCX o PDF.");
    }

    elRubricaContenido.value =
      rubricaAdjunto.textoExtraido || "Archivo cargado sin texto plano detectable; se enviará el adjunto.";
    elRubricaEstado.textContent = `Rúbrica cargada: ${file.name}`;
  } catch (err) {
    elRubricaEstado.textContent = `Error al leer rúbrica: ${err.message}`;
  }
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

// Botón para añadir integrantes extra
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
