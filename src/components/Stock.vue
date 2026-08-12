<script setup>
import { ref, computed, watch, onMounted } from "vue";
import { io } from "socket.io-client";
import { VITE_API_URL } from "../config.js";

const socket = io(VITE_API_URL.replace("/api", ""));

const stockSupervisor = ref([]);
const mostrarModal = ref(false);
const productoFormulario = ref({});
const codigoInput = ref("");
const unidadesAAgregar = ref(0);
const modoEdicion = ref(false);
const bloqueadoSugerencia = ref(false);

const rentabilidadEstandar = ref(40);
const rentabilidadPromocion = ref(20);
const opcionesRentabilidad = [15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100];

// Import / Export
const inputImportRef = ref(null);
const importando = ref(false);
const mensajeIO = ref("");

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

  const existente = stockSupervisor.value.find((p) => p.codigo === codigo);
  bloqueadoSugerencia.value = true;

  if (existente) {
    modoEdicion.value = true;
    productoFormulario.value = {
      codigo: existente.codigo,
      nombre: existente.nombre || "",
      precioCosto: Number(existente.precioCosto) || 0,
      precioVenta: Number(existente.precioVenta) || 0,
      cantidadUnidadesSueltas: Number(existente.cantidadUnidadesSueltas) || 0,
      enPromocion: !!existente.enPromocion,
    };
  } else {
    modoEdicion.value = false;
    productoFormulario.value = {
      codigo,
      nombre: "",
      precioCosto: 0,
      precioVenta: 0,
      cantidadUnidadesSueltas: 0,
      enPromocion: false,
    };
  }

  unidadesAAgregar.value = 0;
  mostrarModal.value = true;
  codigoInput.value = "";

  setTimeout(() => {
    bloqueadoSugerencia.value = false;
  }, 50);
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
  mostrarModal.value = false;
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
  mostrarModal.value = true;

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
function exportarJSON() {
  const base = VITE_API_URL.replace(/\/api\/?$/, "");
  window.open(`${base}/api/stock/export/json`, "_blank");
}

function exportarExcel() {
  const base = VITE_API_URL.replace(/\/api\/?$/, "");
  window.open(`${base}/api/stock/export/excel`, "_blank");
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

onMounted(() => {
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
        <div class="flex flex-wrap items-center gap-3 bg-slate-800/80 p-3 rounded-xl border border-slate-600">
          <div class="flex items-center gap-2">
            <label class="text-xs text-gray-400 whitespace-nowrap">Rentabilidad estándar</label>
            <select
              v-model.number="rentabilidadEstandar"
              class="bg-slate-900 border border-slate-600 text-white text-sm rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-blue-500"
            >
              <option v-for="op in opcionesRentabilidad" :key="op" :value="op">
                {{ op }}%
              </option>
            </select>
          </div>
          <div class="flex items-center gap-2">
            <label class="text-xs text-gray-400 whitespace-nowrap">En promoción</label>
            <select
              v-model.number="rentabilidadPromocion"
              class="bg-slate-900 border border-slate-600 text-white text-sm rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-blue-500"
            >
              <option v-for="op in opcionesRentabilidad" :key="op" :value="op">
                {{ op }}%
              </option>
            </select>
          </div>
        </div>

        <!-- Export / Import -->
        <div class="flex flex-wrap items-center gap-2 bg-slate-800/80 p-2 rounded-xl border border-slate-600">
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
            class="px-3 py-1.5 text-sm rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition flex items-center gap-1.5"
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

    <!-- Mensaje de importación -->
    <div
      v-if="mensajeIO"
      class="mb-4 px-4 py-2 rounded-lg text-sm"
      :class="mensajeIO.startsWith('✅') ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-700' : 'bg-red-900/40 text-red-300 border border-red-700'"
    >
      {{ mensajeIO }}
    </div>

    <!-- Input código -->
    <div class="mb-6">
      <input
        v-model="codigoInput"
        @keyup.enter="manejarCodigo"
        class="border border-slate-500 p-3 rounded-lg w-full text-black dark:text-white bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
        placeholder="Escanea o escribe un código de barras y presiona Enter"
        autofocus
      />
    </div>

    <!-- Tabla -->
    <div class="overflow-x-auto rounded-lg border border-slate-600">
      <table class="w-full bg-slate-700/50">
        <thead class="bg-slate-800 text-left text-sm">
          <tr>
            <th class="p-3">Código</th>
            <th class="p-3">Producto</th>
            <th class="p-3 text-center">Promo</th>
            <th class="p-3 text-right">Stock</th>
            <th class="p-3 text-right">Costo</th>
            <th class="p-3 text-right">Venta</th>
            <th class="p-3 text-right">Ganancia</th>
            <th class="p-3 text-right">Margen</th>
            <th class="p-3 text-center">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="p in stockSupervisor"
            :key="p.codigo"
            class="border-t border-slate-600 hover:bg-slate-700/70 transition"
            :class="{ 'bg-amber-900/20': p.enPromocion }"
          >
            <td class="p-3 font-mono text-sm">{{ p.codigo }}</td>
            <td class="p-3 font-medium">{{ p.nombre }}</td>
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
            </td>
            <td class="p-3 text-right">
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
            <td class="p-3 text-center space-x-2">
              <button
                @click="editarProducto(p)"
                class="px-2.5 py-1.5 bg-yellow-500 hover:bg-yellow-600 text-white rounded text-sm"
                title="Editar"
              >
                <i class="fa-solid fa-pencil"></i>
              </button>
              <button
                @click="eliminarProducto(p.codigo)"
                class="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded text-sm"
                title="Eliminar"
              >
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </td>
          </tr>
          <tr v-if="stockSupervisor.length === 0">
            <td colspan="9" class="p-8 text-center text-gray-400">
              No hay productos cargados. Escaneá un código para empezar.
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal -->
    <div
      v-if="mostrarModal"
      class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
    >
      <div
        class="bg-slate-800 rounded-xl shadow-2xl w-full max-w-md relative border border-slate-600 max-h-[90vh] overflow-y-auto"
      >
        <div class="p-6">
          <h2 class="text-xl font-bold mb-5">
            {{ modoEdicion ? "Editar Producto" : "Nuevo Producto / Agregar Stock" }}
          </h2>

          <div class="mb-4">
            <label class="block text-sm text-gray-300 mb-1">Código</label>
            <input
              v-model="productoFormulario.codigo"
              class="w-full border border-slate-600 p-2.5 rounded-lg bg-slate-900 text-white"
              readonly
            />
          </div>

          <div class="mb-4">
            <label class="block text-sm text-gray-300 mb-1">Nombre del producto</label>
            <input
              v-model="productoFormulario.nombre"
              class="w-full border border-slate-600 p-2.5 rounded-lg bg-slate-900 text-white focus:ring-2 focus:ring-blue-500"
              placeholder="Ej: Coca Cola 500ml"
            />
          </div>

          <!-- Semáforo promoción -->
          <div class="mb-5 p-3 rounded-lg border border-slate-600 bg-slate-900/50">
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
                class="w-full border border-slate-600 p-2.5 rounded-lg bg-slate-900 text-white"
              />
            </div>
            <div>
              <label class="block text-sm text-gray-300 mb-1">Precio de Venta</label>
              <input
                v-model.number="productoFormulario.precioVenta"
                type="number"
                min="0"
                step="0.01"
                class="w-full border border-slate-600 p-2.5 rounded-lg bg-slate-900 text-white"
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

          <div class="bg-slate-900/70 rounded-lg p-3 mb-4 text-sm">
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
              class="w-full border border-slate-600 p-2.5 rounded-lg bg-slate-900 text-white"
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
              @click="mostrarModal = false"
              class="px-4 py-2 rounded-lg bg-slate-600 hover:bg-slate-500 transition"
            >
              Cancelar
            </button>
            <button
              @click="guardarEnStock"
              class="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium transition"
            >
              Guardar
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>