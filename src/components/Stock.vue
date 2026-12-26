C<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { io } from "socket.io-client";
import { useRouter } from "vue-router";
import { useUserStore } from "../stores/user";
import { VITE_API_URL } from "../config.js";

const router = useRouter();
const userStore = useUserStore();

const socket = io(VITE_API_URL.replace("/api", ""), {
  auth: { token: localStorage.getItem("token") },
});

const stockSupervisor = ref([]);
const modalAbierto = ref(false);
const tipoModal = ref(null); // 'selector' | 'producto' | 'bulto' | 'lote' | 'detalleLote'
const codigoPendiente = ref("");
const loteDetalle = ref(null);
const productoFormulario = ref({});
const codigoInput = ref("");
const unidadesAAgregar = ref(0);
const modoEdicion = ref(false);
const bloqueadoSugerencia = ref(false);

function cerrarModal() {
  modalAbierto.value = false;
  tipoModal.value = null;
  codigoPendiente.value = "";
  loteDetalle.value = null;
}

// ===== Búsqueda en vivo (mismo input de código sirve para filtrar) =====
const filteredStock = computed(() => {
  const q = codigoInput.value.trim().toLowerCase();
  if (!q) return stockSupervisor.value;
  return stockSupervisor.value.filter(
    (p) =>
      p.codigo?.toLowerCase().includes(q) || p.nombre?.toLowerCase().includes(q)
  );
});

const filteredBultos = computed(() => {
  const q = codigoInput.value.trim().toLowerCase();
  if (!q) return bultos.value;
  return bultos.value.filter(
    (b) =>
      b.codigo?.toLowerCase().includes(q) ||
      b.nombre?.toLowerCase().includes(q) ||
      b.unidadAsignada?.toLowerCase().includes(q)
  );
});

const rentabilidadEstandar = ref(40);
const rentabilidadPromocion = ref(20);
const opcionesRentabilidad = [15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100];

// Import / Export
const inputImportRef = ref(null);
const importando = ref(false);
const mensajeIO = ref("");

// ===== BULTOS (catálogo de cajas/paquetes) =====
const bultos = ref([]);
const bultoFormulario = ref({});
const modoEdicionBulto = ref(false);

function abrirNuevoBulto(codigoEscaneado = "") {
  modoEdicionBulto.value = false;
  bultoFormulario.value = {
    codigo: codigoEscaneado,
    nombre: "",
    unidadAsignada: "",
    unidadesPorBulto: 0,
  };
  tipoModal.value = "bulto";
  modalAbierto.value = true;
}

function editarBulto(b) {
  modoEdicionBulto.value = true;
  bultoFormulario.value = { ...b };
  tipoModal.value = "bulto";
  modalAbierto.value = true;
}

function guardarBulto() {
  const f = bultoFormulario.value;
  if (!f.codigo?.trim()) return alert("El código de barras del bulto es obligatorio");
  if (!f.unidadAsignada?.trim())
    return alert("Indicá a qué producto unitario pertenece este bulto");
  if (!f.unidadesPorBulto || Number(f.unidadesPorBulto) <= 0)
    return alert("Las unidades por bulto deben ser mayores a 0");

  const existeProducto = stockSupervisor.value.find(
    (p) => p.codigo === f.unidadAsignada.trim()
  );
  if (!existeProducto) {
    if (
      !confirm(
        `No existe un producto unitario con código "${f.unidadAsignada}". ¿Querés dar de alta el bulto igual?`
      )
    )
      return;
  }

  const codigoBultoNuevo = f.codigo.trim();

  socket.emit("agregarBulto", {
    codigo: codigoBultoNuevo,
    nombre: f.nombre?.trim() || "Sin nombre",
    unidadAsignada: f.unidadAsignada.trim(),
    unidadesPorBulto: Number(f.unidadesPorBulto) || 0,
  });

  cerrarModal();
  // Encadena directo a la recepción, ya que recién se dio de alta
  setTimeout(() => abrirRecepcionLote(codigoBultoNuevo), 150);
}

function eliminarBulto(codigo) {
  if (confirm("¿Eliminar este bulto del catálogo? Los lotes ya cargados no se ven afectados.")) {
    socket.emit("eliminarBulto", codigo);
  }
}

// ===== LOTES (recepciones de mercadería, referencian un bulto) =====
const lotes = ref([]);
const loteFormulario = ref({});
const bultoActivo = computed(() =>
  bultos.value.find((b) => b.codigo === loteFormulario.value.codigoBulto)
);

const unidadesContenidasPreview = computed(() => {
  const porBulto = Number(bultoActivo.value?.unidadesPorBulto) || 0;
  const cantidad = Number(loteFormulario.value.cantidadBultos) || 0;
  return porBulto * cantidad;
});

const precioUnitarioLote = computed(() => {
  const costo = Number(loteFormulario.value.costoLote) || 0;
  const unidades = unidadesContenidasPreview.value;
  if (unidades === 0) return 0;
  return Number((costo / unidades).toFixed(2));
});

function lotesDeProducto(codigo) {
  return lotes.value.filter((l) => l.unidadAsignada === codigo);
}

function bultoDeLote(lote) {
  return bultos.value.find((b) => b.codigo === lote?.codigoBulto);
}

function diasParaVencer(fechaVencimiento) {
  if (!fechaVencimiento) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const venc = new Date(fechaVencimiento);
  return Math.ceil((venc - hoy) / (1000 * 60 * 60 * 24));
}

function colorSemaforo(dias) {
  if (dias === null) return "bg-surface-600";
  if (dias <= 30) return "bg-rose-500";
  if (dias <= 60) return "bg-amber-500";
  if (dias <= 90) return "bg-brand-400";
  return "bg-emerald-500";
}

// codigoBulto opcional: si ya sabés qué bulto es (p.ej. porque escaneaste su código),
// se precarga; si no, el select del modal queda vacío para elegir manualmente
function abrirRecepcionLote(codigoBulto = "") {
  loteFormulario.value = {
    id: `L-${Date.now()}`,
    codigoBulto,
    cantidadBultos: 1,
    costoLote: 0,
    fechaVencimiento: "",
  };
  tipoModal.value = "lote";
  modalAbierto.value = true;
}

function guardarLote() {
  const f = loteFormulario.value;
  if (!f.codigoBulto?.trim()) return alert("Elegí a qué bulto pertenece esta recepción");
  if (!bultoActivo.value) return alert("Ese código de bulto no existe en el catálogo");
  if (!f.cantidadBultos || Number(f.cantidadBultos) <= 0)
    return alert("La cantidad de bultos debe ser mayor a 0");
  if (!f.fechaVencimiento) return alert("La fecha de vencimiento es obligatoria");

  socket.emit("agregarLote", {
    id: f.id,
    codigoBulto: f.codigoBulto.trim(),
    cantidadBultos: Number(f.cantidadBultos) || 0,
    costoLote: Number(f.costoLote) || 0,
    fechaVencimiento: f.fechaVencimiento,
  });

  cerrarModal();
}

function verDetalleLote(lote) {
  loteDetalle.value = lote;
  tipoModal.value = "detalleLote";
  modalAbierto.value = true;
}

function eliminarLote(id) {
  if (confirm("¿Eliminar este lote? Esto no descuenta el stock ya sumado.")) {
    socket.emit("eliminarLote", id);
    cerrarModal();
  }
}

const gananciaUnitaria = computed(() => {
  const costo = Number(productoFormulario.value.precioCosto) || 0;
  const venta = Number(productoFormulario.value.precioVenta) || 0;
  return venta - costo;
});

const margenPorcentaje = computed(() => {
  const costo = Number(productoFormulario.value.precioCosto) || 0;
  const venta = Number(productoFormulario.value.precioVenta) || 0;
  if (costo === 0) return 0;
  return ((venta - costo) / costo) * 100;
});

const precioVentaSugerido = computed(() => {
  const costo = Number(productoFormulario.value.precioCosto) || 0;
  const porcentaje = productoFormulario.value.enPromocion
    ? Number(rentabilidadPromocion.value)
    : Number(rentabilidadEstandar.value);
  if (costo === 0) return 0;
  return Number((costo * (1 + porcentaje / 100)).toFixed(2));
});

watch(
  [
    () => productoFormulario.value.precioCosto,
    () => productoFormulario.value.enPromocion,
    rentabilidadEstandar,
    rentabilidadPromocion,
  ],
  () => {
    if (bloqueadoSugerencia.value) return;
    if (modoEdicion.value) return;
    productoFormulario.value.precioVenta = precioVentaSugerido.value;
  }
);

function manejarCodigo() {
  const codigo = codigoInput.value.trim();
  if (!codigo) return;

  // Si el texto tipeado coincide con algo existente, Enter no debe interpretarse
  // como "código nuevo" -- solo abre directo si hay UN único resultado.
  const coincidenciasProducto = filteredStock.value;
  const coincidenciasBulto = filteredBultos.value;
  const totalCoincidencias = coincidenciasProducto.length + coincidenciasBulto.length;

  if (totalCoincidencias > 0) {
    if (coincidenciasProducto.length === 1 && coincidenciasBulto.length === 0) {
      editarProducto(coincidenciasProducto[0]);
      codigoInput.value = "";
    } else if (coincidenciasBulto.length === 1 && coincidenciasProducto.length === 0) {
      editarBulto(coincidenciasBulto[0]);
      codigoInput.value = "";
    }
    // Con varias coincidencias, seguimos filtrando: no se abre nada.
    return;
  }

  codigoInput.value = "";
  abrirParaCodigo(codigo);
}

function abrirParaCodigo(codigo) {
  // 1) ¿Es un bulto ya conocido? -> directo a recepción (solo cantidad/costo/vencimiento)
  const bultoExistente = bultos.value.find((b) => b.codigo === codigo);
  if (bultoExistente) {
    abrirRecepcionLote(codigo);
    return;
  }

  // 2) ¿Es un producto unitario ya conocido? -> directo a edición
  const productoExistente = stockSupervisor.value.find((p) => p.codigo === codigo);
  if (productoExistente) {
    editarProducto(productoExistente);
    return;
  }

  // 3) Código nuevo: no sabemos qué es -> preguntamos
  codigoPendiente.value = codigo;
  tipoModal.value = "selector";
  modalAbierto.value = true;
}

function elegirCategoria(categoria) {
  const codigo = codigoPendiente.value;

  if (categoria === "producto") {
    bloqueadoSugerencia.value = true;
    modoEdicion.value = false;
    productoFormulario.value = {
      codigo,
      nombre: "",
      precioCosto: 0,
      precioVenta: 0,
      cantidadUnidadesSueltas: 0,
      enPromocion: false,
    };
    unidadesAAgregar.value = 0;
    tipoModal.value = "producto";
    setTimeout(() => (bloqueadoSugerencia.value = false), 50);
  } else if (categoria === "bulto") {
    modoEdicionBulto.value = false;
    bultoFormulario.value = { codigo, nombre: "", unidadAsignada: "", unidadesPorBulto: 0 };
    tipoModal.value = "bulto";
  } else if (categoria === "lote") {
    loteFormulario.value = {
      id: `L-${Date.now()}`,
      codigoBulto: "",
      cantidadBultos: 1,
      costoLote: 0,
      fechaVencimiento: "",
    };
    tipoModal.value = "lote";
  }
}

function aplicarPrecioSugerido() {
  productoFormulario.value.precioVenta = precioVentaSugerido.value;
}

function guardarEnStock() {
  const stockActual = Number(productoFormulario.value.cantidadUnidadesSueltas) || 0;
  const delta = Number(unidadesAAgregar.value) || 0;
  const nuevoStock = stockActual + delta;

  const data = {
    codigo: productoFormulario.value.codigo,
    nombre: productoFormulario.value.nombre?.trim() || "Sin nombre",
    precioCosto: Number(productoFormulario.value.precioCosto) || 0,
    precioVenta: Number(productoFormulario.value.precioVenta) || 0,
    cantidadUnidadesSueltas: nuevoStock,
    enPromocion: !!productoFormulario.value.enPromocion,
  };

  if (!data.codigo) {
    alert("El código es obligatorio");
    return;
  }

  if (data.precioVenta < data.precioCosto) {
    if (!confirm("⚠️ El precio de venta es menor al de costo. ¿Querés continuar?")) {
      return;
    }
  }

  socket.emit("agregarProducto", data);
  cerrarModal();
}

function editarProducto(p) {
  bloqueadoSugerencia.value = true;
  modoEdicion.value = true;

  productoFormulario.value = {
    codigo: p.codigo,
    nombre: p.nombre || "",
    precioCosto: Number(p.precioCosto) || 0,
    precioVenta: Number(p.precioVenta) || 0,
    cantidadUnidadesSueltas: Number(p.cantidadUnidadesSueltas) || 0,
    enPromocion: !!p.enPromocion,
  };

  unidadesAAgregar.value = 0;
  tipoModal.value = "producto";
  modalAbierto.value = true;

  setTimeout(() => {
    bloqueadoSugerencia.value = false;
  }, 50);
}

function eliminarProducto(codigo) {
  if (confirm("¿Estás seguro de eliminar este producto?")) {
    socket.emit("eliminarProducto", codigo);
  }
}

function formatMoney(value) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 2,
  }).format(value || 0);
}

function colorMargen(margen) {
  if (margen >= 40) return "text-green-400";
  if (margen >= 20) return "text-yellow-400";
  return "text-red-400";
}

// ========== EXPORTAR ==========
// Las descargas llevan el token, por eso se piden con fetch y no con window.open
async function descargar(ruta, nombre) {
  const base = VITE_API_URL.replace(/\/api\/?$/, "");
  try {
    const res = await fetch(`${base}${ruta}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });
    if (!res.ok) {
      mensajeIO.value = res.status === 403 ? "❌ Sin permisos" : "❌ No se pudo descargar";
      setTimeout(() => (mensajeIO.value = ""), 4000);
      return;
    }
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = nombre;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    mensajeIO.value = "❌ No se pudo descargar";
    setTimeout(() => (mensajeIO.value = ""), 4000);
  }
}

const hoy = () => new Date().toISOString().slice(0, 10);

function exportarJSON() {
  descargar("/api/stock/export/json", `stock-${hoy()}.json`);
}

function exportarExcel() {
  descargar("/api/stock/export/excel", `stock-${hoy()}.xlsx`);
}

// ========== IMPORTAR ==========
function abrirSelectorImport() {
  inputImportRef.value?.click();
}

async function onArchivoImportado(e) {
  const file = e.target.files?.[0];
  if (!file) return;

  importando.value = true;
  mensajeIO.value = "";

  try {
    const texto = await file.text();
    const reemplazar = confirm(
      "¿Querés REEMPLAZAR todo el stock actual?\n\n" +
        "Aceptar = Reemplazar todo\n" +
        "Cancelar = Solo actualizar / agregar (merge)"
    );

    socket.emit("importarStock", { json: texto, reemplazar });
  } catch (err) {
    mensajeIO.value = "Error leyendo el archivo";
    importando.value = false;
  }

  e.target.value = "";
}

onUnmounted(() => socket.disconnect());

onMounted(() => {
  socket.on("connect_error", (err) => {
    if (err.message === "No autenticado") {
      userStore.clearUser();
      router.push("/login");
    }
  });

  const config = localStorage.getItem("configRentabilidad");
  if (config) {
    try {
      const parsed = JSON.parse(config);
      rentabilidadEstandar.value = parsed.estandar ?? 40;
      rentabilidadPromocion.value = parsed.promocion ?? 20;
    } catch (e) {}
  }

  socket.on("stockActualizado", (data) => {
    stockSupervisor.value = data;
    const reducida = data.map((p) => ({
      codigo: p.codigo,
      nombre: p.nombre,
      precioCosto: p.precioCosto,
      precioVenta: p.precioVenta,
      cantidadUnidadesSueltas: p.cantidadUnidadesSueltas,
      enPromocion: p.enPromocion || false,
    }));
    localStorage.setItem("stock", JSON.stringify(reducida));
  });

  socket.on("importacionOk", (info) => {
    importando.value = false;
    mensajeIO.value = `✅ Importación OK (${info.modo}): ${info.total} productos`;
    setTimeout(() => (mensajeIO.value = ""), 4000);
  });

  socket.on("errorStock", (err) => {
    importando.value = false;
    mensajeIO.value = `❌ ${err.msg || "Error"}`;
    setTimeout(() => (mensajeIO.value = ""), 4000);
  });

  socket.on("lotesActualizados", (data) => {
    lotes.value = data;
  });

  socket.on("bultosActualizados", (data) => {
    bultos.value = data;
  });

  const cache = localStorage.getItem("stock");
  if (cache) {
    try {
      stockSupervisor.value = JSON.parse(cache);
    } catch (e) {
      console.error("Error leyendo localStorage:", e);
    }
  }
});

watch([rentabilidadEstandar, rentabilidadPromocion], () => {
  localStorage.setItem(
    "configRentabilidad",
    JSON.stringify({
      estandar: rentabilidadEstandar.value,
      promocion: rentabilidadPromocion.value,
    })
  );
});
</script>

<template>
  <div class="p-4 max-w-6xl mx-auto">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h2 class="text-2xl font-bold">📦 Supervisor de Stock</h2>
        <p class="text-sm text-gray-400 mt-1">
          Total productos: {{ stockSupervisor.length }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <!-- Rentabilidad -->
        <div class="flex flex-wrap items-center gap-3 bg-surface-900/80 p-3 rounded-xl border border-surface-700">
          <div class="flex items-center gap-2">
            <label class="text-xs text-gray-400 whitespace-nowrap">Rentabilidad estándar</label>
            <select
              v-model.number="rentabilidadEstandar"
              class="bg-surface-950 border border-surface-700 text-white text-sm rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-blue-500"
            >
              <option v-for="op in opcionesRentabilidad" :key="op" :value="op">
                {{ op }}%
              </option>
            </select>
          </div>
          <!-- <div class="flex items-center gap-2">
            <label class="text-xs text-gray-400 whitespace-nowrap">En promoción</label>
            <select
              v-model.number="rentabilidadPromocion"
              class="bg-surface-950 border border-surface-700 text-white text-sm rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-blue-500"
            >
              <option v-for="op in opcionesRentabilidad" :key="op" :value="op">
                {{ op }}%
              </option>
            </select>
          </div> -->
          <!-- Export / Import -->
          <div class="flex flex-wrap items-center gap-2 bg-surface-900/80 p-2 rounded-xl border border-surface-700">
            <button
              @click="exportarJSON"
              class="px-3 py-1.5 text-sm rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition flex items-center gap-1.5"
              title="Exportar JSON"
            >
              <i class="fa-solid fa-file-export"></i>
              JSON
            </button>
            <button
              @click="exportarExcel"
              class="px-3 py-1.5 text-sm rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white transition flex items-center gap-1.5"
              title="Exportar Excel"
            >
              <i class="fa-solid fa-file-excel"></i>
              Excel
            </button>
            <button
              @click="abrirSelectorImport"
              :disabled="importando"
              class="px-3 py-1.5 text-sm rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white transition flex items-center gap-1.5"
              title="Importar JSON"
            >
              <i class="fa-solid fa-file-import"></i>
              {{ importando ? "Importando..." : "Importar" }}
            </button>
            <input
              ref="inputImportRef"
              type="file"
              accept=".json,application/json"
              class="hidden"
              @change="onArchivoImportado"
            />
          </div>
        </div>

      </div>
    </div>

    <!-- Mensaje de importación -->
    <div
      v-if="mensajeIO"
      class="mb-4 px-4 py-2 rounded-lg text-sm"
      :class="mensajeIO.startsWith('✅') ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-700' : 'bg-red-900/40 text-red-300 border border-red-700'"
    >
      {{ mensajeIO }}
    </div>

    <!-- Input código / búsqueda -->
    <div class="mb-6">
      <input
        v-model="codigoInput"
        @keyup.enter="manejarCodigo"
        class="border border-slate-500 p-3 rounded-lg w-full text-black dark:text-white bg-white dark:bg-surface-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        placeholder="Escaneá un código, o escribí para buscar por código/nombre"
        autofocus
      />
    </div>

    <!-- Tabla -->
    <div class="overflow-x-auto rounded-lg border border-surface-700">
      <table class="w-full bg-surface-800/50">
        <thead class="bg-surface-900 text-center text-sm">
          <tr>
            <th class="p-3">Código</th>
            <th class="p-3">Producto</th>
            <!-- <th class="p-3 text-center">Lotes</th>
            <th class="p-3 text-center">Promo</th> -->
            <th class="p-3 text-center">Stock</th>
            <th class="p-3 text-right">Costo</th>
            <th class="p-3 text-right">Venta</th>
            <th class="p-3 text-right">Ganancia</th>
            <th class="p-3 text-right">Margen</th>
            <th class="p-3 text-center">Acciones</th>
          </tr>
        </thead>
        <tbody class="text-gray-300 text-sm">
          <tr
            v-for="p in filteredStock"
            :key="p.codigo"
            class="border-t border-surface-700 hover:bg-surface-800/70 transition"
            :class="{ 'bg-amber-900/20': p.enPromocion }"
          >
            <td class="p-3 font-mono text-sm">{{ p.codigo }}</td>
            <td class="p-3 font-medium">{{ p.nombre }}</td>
            <!-- <td class="p-3">
              <div class="flex items-center justify-center gap-1 flex-wrap">
                <button
                  v-for="lote in lotesDeProducto(p.codigo)"
                  :key="lote.id"
                  @click="verDetalleLote(lote)"
                  :class="colorSemaforo(diasParaVencer(lote.fechaVencimiento))"
                  class="w-4 h-4 rounded-sm hover:scale-125 transition-transform"
                  :title="`Lote ${lote.id} — vence ${lote.fechaVencimiento} — ${lote.cantidadActual}/${lote.unidadesContenidas} u. — clic para ver detalle`"
                ></button>
                <button
                  @click="abrirNuevoBulto(); bultoFormulario.unidadAsignada = p.codigo"
                  class="w-4 h-4 rounded-sm border border-dashed border-surface-500 hover:border-brand-400 text-[10px] flex items-center justify-center text-surface-400 hover:text-brand-400 transition"
                  title="Dar de alta un bulto para este producto"
                >+</button>
              </div>
            </td>
            <td class="p-3 text-center">
              <span
                v-if="p.enPromocion"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/20 text-amber-300 border border-amber-500/40"
              >
                <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                Promo
              </span>
              <span
                v-else
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-600/50 text-slate-400"
              >
                <span class="w-2 h-2 rounded-full bg-slate-500"></span>
                Normal
              </span>
            </td> -->
            <td class="p-3 text-center">
              <span :class="p.cantidadUnidadesSueltas <= 5 ? 'text-red-400 font-bold' : ''">
                {{ p.cantidadUnidadesSueltas }}
              </span>
            </td>
            <td class="p-3 text-right text-gray-300">{{ formatMoney(p.precioCosto) }}</td>
            <td class="p-3 text-right font-semibold">{{ formatMoney(p.precioVenta) }}</td>
            <td class="p-3 text-right text-green-400">
              {{ formatMoney((p.precioVenta || 0) - (p.precioCosto || 0)) }}
            </td>
            <td class="p-3 text-right">
              <span
                :class="
                  colorMargen(
                    p.precioCosto
                      ? ((p.precioVenta - p.precioCosto) / p.precioCosto) * 100
                      : 0
                  )
                "
              >
                {{
                  p.precioCosto
                    ? (((p.precioVenta - p.precioCosto) / p.precioCosto) * 100).toFixed(1)
                    : "0.0"
                }}%
              </span>
            </td>
            <td class="p-3 text-center space-x-2 flex">
              <button
                @click="editarProducto(p)"
                class="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-white rounded text-sm"
                title="Editar"
              >
                <i class="fa-solid fa-pencil"></i>
              </button>
              <button
                @click="eliminarProducto(p.codigo)"
                class="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded text-sm"
                title="Eliminar"
              >
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </td>
          </tr>
          <tr v-if="filteredStock.length === 0">
            <td colspan="10" class="p-8 text-center text-gray-400">
              {{
                stockSupervisor.length === 0
                  ? "No hay productos cargados. Escaneá un código para empezar."
                  : "Sin resultados para esa búsqueda."
              }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Lista de Bultos -->
    <div class="mt-8">
      <div class="flex items-center justify-between mb-3">
        <div>
          <h3 class="text-lg font-bold flex items-center gap-2">
            <i class="fa-solid fa-barcode text-violet-400"></i>
            Bultos dados de alta
          </h3>
          <p class="text-xs text-gray-400 mt-0.5">
            Escaneá el código de un bulto en el buscador de arriba para recibir mercadería, o
            editalo desde acá.
          </p>
        </div>
        <button
          @click="abrirNuevoBulto()"
          class="shrink-0 px-3 py-1.5 text-sm rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition flex items-center gap-1.5"
        >
          <i class="fa-solid fa-plus"></i>
          Nuevo Bulto
        </button>
      </div>

      <div class="overflow-x-auto rounded-lg border border-surface-700">
        <table class="w-full bg-surface-800/50">
          <thead class="bg-surface-900 text-left text-sm">
            <tr>
              <th class="p-3">Código</th>
              <th class="p-3">Nombre</th>
              <th class="p-3">Producto asignado</th>
              <th class="p-3 text-right">Unidades / bulto</th>
              <th class="p-3 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="b in filteredBultos"
              :key="b.codigo"
              class="border-t border-surface-700 hover:bg-surface-800/70 transition"
            >
              <td class="p-3 font-mono text-sm">{{ b.codigo }}</td>
              <td class="p-3 font-medium">{{ b.nombre }}</td>
              <td class="p-3 font-mono text-sm text-gray-300">{{ b.unidadAsignada }}</td>
              <td class="p-3 text-right">{{ b.unidadesPorBulto }}</td>
              <td class="p-3 text-center space-x-2">
                <button
                  @click="editarBulto(b)"
                  class="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-white rounded text-sm"
                  title="Editar"
                >
                  <i class="fa-solid fa-pencil"></i>
                </button>
                <button
                  @click="eliminarBulto(b.codigo)"
                  class="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded text-sm"
                  title="Eliminar"
                >
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </td>
            </tr>
            <tr v-if="filteredBultos.length === 0">
              <td colspan="5" class="p-6 text-center text-gray-400 text-sm">
                {{
                  bultos.length === 0
                    ? "Todavía no diste de alta ningún bulto."
                    : "Sin resultados para esa búsqueda."
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- MODAL ÚNICO: el contenido cambia según tipoModal -->
    <div
      v-if="modalAbierto"
      class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      @click.self="cerrarModal"
    >
      <div
        class="bg-surface-900 rounded-xl shadow-2xl w-full max-w-md relative border border-surface-700 max-h-[90vh] overflow-y-auto animate-scale-in"
      >
        <div class="p-6">

          <!-- ===== SELECTOR: código nuevo, ¿qué es? ===== -->
          <template v-if="tipoModal === 'selector'">
            <h2 class="text-xl font-bold mb-1">🔍 Código nuevo</h2>
            <p class="text-xs text-gray-400 mb-1">
              No encontramos <span class="font-mono text-gray-300">{{ codigoPendiente }}</span>
              en el sistema. ¿Qué estás cargando?
            </p>
            <p class="text-xs text-gray-500 mb-5">Elegí una categoría para continuar.</p>

            <div class="space-y-3 mb-2">
              <button
                @click="elegirCategoria('producto')"
                class="w-full flex items-center gap-3 p-3.5 rounded-lg border border-surface-700 bg-surface-950/50 hover:border-brand-400 hover:bg-surface-950 transition text-left"
              >
                <span class="w-9 h-9 rounded-lg bg-brand-600/20 flex items-center justify-center text-brand-400">
                  <i class="fa-solid fa-tag"></i>
                </span>
                <span>
                  <span class="block font-medium">Producto unitario</span>
                  <span class="block text-xs text-gray-400">Se vende suelto en Caja</span>
                </span>
              </button>

              <button
                @click="elegirCategoria('bulto')"
                class="w-full flex items-center gap-3 p-3.5 rounded-lg border border-surface-700 bg-surface-950/50 hover:border-violet-400 hover:bg-surface-950 transition text-left"
              >
                <span class="w-9 h-9 rounded-lg bg-violet-600/20 flex items-center justify-center text-violet-400">
                  <i class="fa-solid fa-barcode"></i>
                </span>
                <span>
                  <span class="block font-medium">Bulto / Caja</span>
                  <span class="block text-xs text-gray-400">Contiene varias unidades de un producto</span>
                </span>
              </button>

              <button
                @click="elegirCategoria('lote')"
                class="w-full flex items-center gap-3 p-3.5 rounded-lg border border-surface-700 bg-surface-950/50 hover:border-emerald-400 hover:bg-surface-950 transition text-left"
              >
                <span class="w-9 h-9 rounded-lg bg-emerald-600/20 flex items-center justify-center text-emerald-400">
                  <i class="fa-solid fa-box"></i>
                </span>
                <span>
                  <span class="block font-medium">Recepción de lote</span>
                  <span class="block text-xs text-gray-400">Ingreso de mercadería de un bulto existente</span>
                </span>
              </button>
            </div>

            <div class="flex justify-end mt-4">
              <button
                @click="cerrarModal"
                class="px-4 py-2 rounded-lg bg-surface-700 hover:bg-surface-600 transition"
              >
                Cancelar
              </button>
            </div>
          </template>

          <!-- ===== PRODUCTO (alta / edición) ===== -->
          <template v-else-if="tipoModal === 'producto'">
            <h2 class="text-xl font-bold mb-5">
              {{ modoEdicion ? "Editar Producto" : "Nuevo Producto / Agregar Stock" }}
            </h2>

            <div class="mb-4">
              <label class="block text-sm text-gray-300 mb-1">Código</label>
              <input
                v-model="productoFormulario.codigo"
                class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white"
                readonly
              />
            </div>

            <div class="mb-4">
              <label class="block text-sm text-gray-300 mb-1">Nombre del producto</label>
              <input
                v-model="productoFormulario.nombre"
                class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white focus:ring-2 focus:ring-blue-500"
                placeholder="Ej: Coca Cola 500ml"
              />
            </div>

            <!-- Semáforo promoción -->
            <div class="mb-5 p-3 rounded-lg border border-surface-700 bg-surface-950/50">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <div
                    class="w-4 h-4 rounded-full transition-all"
                    :class="
                      productoFormulario.enPromocion
                        ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]'
                        : 'bg-slate-500'
                    "
                  ></div>
                  <div>
                    <p class="text-sm font-medium">
                      {{ productoFormulario.enPromocion ? "En promoción" : "Precio normal" }}
                    </p>
                    <p class="text-xs text-gray-400">
                      {{
                        productoFormulario.enPromocion
                          ? `Usa rentabilidad de promoción (${rentabilidadPromocion}%)`
                          : `Usa rentabilidad estándar (${rentabilidadEstandar}%)`
                      }}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  @click="productoFormulario.enPromocion = !productoFormulario.enPromocion"
                  class="relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none"
                  :class="productoFormulario.enPromocion ? 'bg-amber-500' : 'bg-slate-600'"
                >
                  <span
                    class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform"
                    :class="productoFormulario.enPromocion ? 'translate-x-6' : 'translate-x-1'"
                  ></span>
                </button>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4 mb-3">
              <div>
                <label class="block text-sm text-gray-300 mb-1">Precio de Costo</label>
                <input
                  v-model.number="productoFormulario.precioCosto"
                  type="number"
                  min="0"
                  step="0.01"
                  class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white"
                />
              </div>
              <div>
                <label class="block text-sm text-gray-300 mb-1">Precio de Venta</label>
                <input
                  v-model.number="productoFormulario.precioVenta"
                  type="number"
                  min="0"
                  step="0.01"
                  class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white"
                />
              </div>
            </div>

            <div class="mb-4">
              <button
                type="button"
                @click="aplicarPrecioSugerido"
                class="w-full text-sm py-2 rounded-lg border border-blue-500/50 text-blue-300 hover:bg-blue-500/10 transition flex items-center justify-center gap-2"
              >
                <i class="fa-solid fa-magic"></i>
                Aplicar precio sugerido:
                <strong>{{ formatMoney(precioVentaSugerido) }}</strong>
                <span class="text-xs opacity-70">
                  ({{ productoFormulario.enPromocion ? rentabilidadPromocion : rentabilidadEstandar }}%)
                </span>
              </button>
            </div>

            <div class="bg-surface-950/70 rounded-lg p-3 mb-4 text-sm">
              <div class="flex justify-between mb-1">
                <span class="text-gray-400">Ganancia unitaria:</span>
                <span class="font-semibold text-green-400">{{ formatMoney(gananciaUnitaria) }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-400">Margen actual:</span>
                <span :class="['font-semibold', colorMargen(margenPorcentaje)]">
                  {{ margenPorcentaje.toFixed(1) }}%
                </span>
              </div>
            </div>

            <div class="mb-4">
              <label class="block text-sm text-gray-300 mb-1">
                Unidades a {{ modoEdicion ? "agregar / restar" : "cargar" }}
              </label>
              <input
                v-model.number="unidadesAAgregar"
                type="number"
                class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white"
                placeholder="0"
              />
              <p class="text-xs text-gray-400 mt-1">
                Podés poner números negativos para restar stock
              </p>
            </div>

            <div class="text-sm text-gray-300 mb-6 space-y-1">
              <p>
                Stock actual:
                <span class="font-medium text-white">
                  {{ productoFormulario.cantidadUnidadesSueltas || 0 }}
                </span>
              </p>
              <p>
                Nuevo total:
                <span class="font-bold text-blue-400">
                  {{
                    (productoFormulario.cantidadUnidadesSueltas || 0) +
                    (Number(unidadesAAgregar) || 0)
                  }}
                </span>
              </p>
            </div>

            <div class="flex justify-end gap-3">
              <button
                @click="cerrarModal"
                class="px-4 py-2 rounded-lg bg-surface-700 hover:bg-surface-600 transition"
              >
                Cancelar
              </button>
              <button
                @click="guardarEnStock"
                class="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white font-medium transition"
              >
                Guardar
              </button>
            </div>
          </template>

          <!-- ===== BULTO (alta de catálogo) ===== -->
          <template v-else-if="tipoModal === 'bulto'">
            <h2 class="text-xl font-bold mb-1">
              {{ modoEdicionBulto ? "✏️ Editar Bulto" : "📋 Nuevo Bulto" }}
            </h2>
            <p class="text-xs text-gray-400 mb-5">
              Se da de alta una sola vez. Después, escaneando este código entrás directo a
              registrar la cantidad recibida.
            </p>

            <div class="mb-4">
              <label class="block text-sm text-gray-300 mb-1">Código de barras del bulto</label>
              <input
                v-model="bultoFormulario.codigo"
                :readonly="modoEdicionBulto"
                :class="modoEdicionBulto ? 'opacity-60 cursor-not-allowed' : ''"
                class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white"
                placeholder="Escaneá o escribí el código de la caja/paquete"
              />
            </div>

            <div class="mb-4">
              <label class="block text-sm text-gray-300 mb-1">Nombre del bulto</label>
              <input
                v-model="bultoFormulario.nombre"
                class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white"
                placeholder="Ej: Caja x24 Coca-Cola 500ml"
              />
            </div>

            <div class="mb-4">
              <label class="block text-sm text-gray-300 mb-1">
                Producto unitario que contiene (código)
              </label>
              <input
                v-model="bultoFormulario.unidadAsignada"
                class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white"
                placeholder="Código del producto que vende Caja"
              />
            </div>

            <div class="mb-6">
              <label class="block text-sm text-gray-300 mb-1">Unidades por bulto</label>
              <input
                v-model.number="bultoFormulario.unidadesPorBulto"
                type="number"
                min="0"
                class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white"
                placeholder="Ej: 24"
              />
            </div>

            <div class="flex justify-end gap-3">
              <button
                @click="cerrarModal"
                class="px-4 py-2 rounded-lg bg-surface-700 hover:bg-surface-600 transition"
              >
                Cancelar
              </button>
              <button
                @click="guardarBulto"
                class="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-medium transition"
              >
                Guardar Bulto
              </button>
            </div>
          </template>

          <!-- ===== LOTE (recepción de mercadería) ===== -->
          <template v-else-if="tipoModal === 'lote'">
            <h2 class="text-xl font-bold mb-5">📦 Recibir Lote</h2>

            <div class="mb-4">
              <label class="block text-sm text-gray-300 mb-1">Código del bulto</label>
              <select
                v-model="loteFormulario.codigoBulto"
                class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white"
              >
                <option value="" disabled>Elegí un bulto...</option>
                <option v-for="b in bultos" :key="b.codigo" :value="b.codigo">
                  {{ b.nombre }} ({{ b.unidadesPorBulto }} u. → {{ b.unidadAsignada }})
                </option>
              </select>
              <p v-if="!bultos.length" class="text-xs text-amber-400 mt-1">
                No hay bultos dados de alta todavía. Cargá uno primero.
              </p>
            </div>

            <div class="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label class="block text-sm text-gray-300 mb-1">Cantidad de bultos</label>
                <input
                  v-model.number="loteFormulario.cantidadBultos"
                  type="number"
                  min="1"
                  class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white"
                />
              </div>
              <div>
                <label class="block text-sm text-gray-300 mb-1">Costo total</label>
                <input
                  v-model.number="loteFormulario.costoLote"
                  type="number"
                  min="0"
                  step="0.01"
                  class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white"
                />
              </div>
            </div>

            <div class="bg-surface-950/70 rounded-lg p-3 mb-4 text-sm space-y-1">
              <div class="flex justify-between">
                <span class="text-gray-400">Unidades que ingresan:</span>
                <span class="font-semibold text-white">{{ unidadesContenidasPreview }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-400">Precio unitario (auto):</span>
                <span class="font-semibold text-green-400">{{ formatMoney(precioUnitarioLote) }}</span>
              </div>
            </div>

            <div class="mb-6">
              <label class="block text-sm text-gray-300 mb-1">Fecha de vencimiento</label>
              <input
                v-model="loteFormulario.fechaVencimiento"
                type="date"
                class="w-full border border-surface-700 p-2.5 rounded-lg bg-surface-950 text-white"
              />
            </div>

            <div class="flex justify-end gap-3">
              <button
                @click="cerrarModal"
                class="px-4 py-2 rounded-lg bg-surface-700 hover:bg-surface-600 transition"
              >
                Cancelar
              </button>
              <button
                @click="guardarLote"
                class="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white font-medium transition"
              >
                Guardar Lote
              </button>
            </div>
          </template>

          <!-- ===== DETALLE DE LOTE ===== -->
          <template v-else-if="tipoModal === 'detalleLote' && loteDetalle">
            <h2 class="text-xl font-bold mb-1">🧾 Detalle del Lote</h2>
            <p class="text-xs text-gray-400 mb-5 font-mono">{{ loteDetalle.id }}</p>

            <div class="space-y-3 mb-5">
              <div class="flex justify-between items-center p-3 rounded-lg bg-surface-950/50 border border-surface-700">
                <span class="text-sm text-gray-400">Bulto de origen</span>
                <span class="text-sm font-medium text-right">
                  {{ bultoDeLote(loteDetalle)?.nombre || "—" }}
                </span>
              </div>
              <div class="flex justify-between items-center p-3 rounded-lg bg-surface-950/50 border border-surface-700">
                <span class="text-sm text-gray-400">Producto asignado</span>
                <span class="text-sm font-mono">{{ loteDetalle.unidadAsignada }}</span>
              </div>
              <div class="flex justify-between items-center p-3 rounded-lg bg-surface-950/50 border border-surface-700">
                <span class="text-sm text-gray-400">Unidades restantes</span>
                <span class="text-sm font-semibold">
                  {{ loteDetalle.cantidadActual }} / {{ loteDetalle.unidadesContenidas }}
                </span>
              </div>
              <div class="flex justify-between items-center p-3 rounded-lg bg-surface-950/50 border border-surface-700">
                <span class="text-sm text-gray-400">Costo total del lote</span>
                <span class="text-sm font-semibold">{{ formatMoney(loteDetalle.costoLote) }}</span>
              </div>
              <div class="flex justify-between items-center p-3 rounded-lg bg-surface-950/50 border border-surface-700">
                <span class="text-sm text-gray-400">Precio unitario</span>
                <span class="text-sm font-semibold text-green-400">
                  {{ formatMoney(loteDetalle.precioUnitario) }}
                </span>
              </div>
              <div class="flex justify-between items-center p-3 rounded-lg bg-surface-950/50 border border-surface-700">
                <span class="text-sm text-gray-400">Vencimiento</span>
                <span class="flex items-center gap-2 text-sm font-semibold">
                  <span
                    class="w-3 h-3 rounded-sm"
                    :class="colorSemaforo(diasParaVencer(loteDetalle.fechaVencimiento))"
                  ></span>
                  {{ loteDetalle.fechaVencimiento }}
                  <span class="text-xs text-gray-400">
                    ({{ diasParaVencer(loteDetalle.fechaVencimiento) }} días)
                  </span>
                </span>
              </div>
            </div>

            <div class="flex justify-end gap-3">
              <button
                @click="cerrarModal"
                class="px-4 py-2 rounded-lg bg-surface-700 hover:bg-surface-600 transition"
              >
                Cerrar
              </button>
              <button
                @click="eliminarLote(loteDetalle.id)"
                class="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium transition"
              >
                <i class="fa-solid fa-trash-can mr-1.5"></i>
                Eliminar Lote
              </button>
            </div>
          </template>

        </div>
      </div>
    </div>
  </div>
</template>