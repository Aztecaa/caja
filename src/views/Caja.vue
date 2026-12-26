<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from "vue";
import { io } from "socket.io-client";
import { useRouter } from "vue-router";
import { useUserStore } from "../stores/user.js";
import { VITE_API_URL } from "../config.js";
import TablaCaja from "../components/TablaCaja.vue";

const mostrarTabla = ref(false);

const router = useRouter();
const userStore = useUserStore();

const socket = io(VITE_API_URL.replace("/api", ""), {
  transports: ["websocket"],
  auth: { token: localStorage.getItem("token") },
  reconnectionAttempts: 5,
  reconnectionDelay: 1500,
});

// Estado
const stockCaja = ref([]);
const carrito = ref([]);
const tickets = ref(JSON.parse(localStorage.getItem("tickets") || "[]").map((t) => ({
  ...t,
  creadaEn: t.creadaEn || (Number.isFinite(Number(t.id)) ? new Date(Number(t.id)).toISOString() : new Date().toISOString()),
  anulada: Boolean(t.anulada),
})));
const codigoCaja = ref("");
const multiplicador = ref(1);
const metodoPago = ref("efectivo");
const mostrarModalConfirmacion = ref(false);
const imprimiendo = ref(false);

// Foco y eliminación con confirmación
const inputCodigo = ref(null);
const botonConfirmar = ref(null);
const codigoPorEliminar = ref(null);
let timerEliminar = null;

// Totales
const carritoConTotales = computed(() =>
  carrito.value.map((p) => ({
    ...p,
    total: (p.precio * p.cantidad).toFixed(2),
  })),
);
const totalCarrito = computed(() =>
  carrito.value.reduce((acc, p) => acc + p.precio * p.cantidad, 0).toFixed(2),
);

// Comparte el carrito en curso con la pantalla de supervisión.
watch(carrito, (items) => {
  if (userStore.rol === "employee" && socket.connected) {
    socket.emit("actualizarBorradorCaja", {
      items: items.map(({ codigo, nombre, cantidad, precio }) => ({ codigo, nombre, cantidad, precio })),
    });
  }
}, { deep: true });

// Conexiones
onMounted(() => {
  const stored = JSON.parse(localStorage.getItem("tickets"));
  if (stored) tickets.value = stored;
  socket.on("stockActualizado", (data) => (stockCaja.value = data));
  socket.on("connect", () => {
    socket.emit("actualizarBorradorCaja", { items: carrito.value });
  });
  // Si la conexión se cayó (por ejemplo Render dormido), reenvía las ventas pendientes
  socket.on("connect", () => {
    tickets.value
      .filter((t) => t.ticketId && t.sincronizado === false)
      .forEach(enviarVenta);
  });
  socket.on("connect_error", (err) => {
    if (err.message === "No autenticado") {
      userStore.clearUser();
      router.push("/login");
    }
  });
  window.addEventListener("keydown", manejarTeclado);
  window.addEventListener("click", devolverFoco);
  window.addEventListener("focus", enfocarInput);
  enfocarInput();
});
onUnmounted(() => {
  if (userStore.rol === "employee") socket.emit("actualizarBorradorCaja", { items: [] });
  socket.off("stockActualizado");
  socket.off("connect");
  socket.disconnect();
  window.removeEventListener("keydown", manejarTeclado);
  window.removeEventListener("click", devolverFoco);
  window.removeEventListener("focus", enfocarInput);
  clearTimeout(timerEliminar);
});

// Foco permanente en el input del scanner
const hayModalAbierto = computed(
  () => mostrarModalConfirmacion.value || mostrarTabla.value,
);

function esCampoEditable(el) {
  return !!el && ["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName);
}

function enfocarInput() {
  if (hayModalAbierto.value) return;
  nextTick(() => inputCodigo.value?.focus());
}

// Un click fuera de un campo devuelve el foco al scanner
function devolverFoco(e) {
  if (!esCampoEditable(e.target)) enfocarInput();
}

watch(mostrarModalConfirmacion, (abierto) => {
  if (abierto) nextTick(() => botonConfirmar.value?.focus());
  else enfocarInput();
});
watch(mostrarTabla, (abierto) => {
  if (!abierto) enfocarInput();
});

// Enter vacío = botón "Confirmar Venta". Enter con código = agrega al carrito.
function manejarEnter() {
  if (codigoCaja.value.trim()) return manejarCodigoCaja();
  if (carrito.value.length) abrirModalConfirmacion();
}

function manejarTeclado(e) {
  if (mostrarModalConfirmacion.value) {
    if (e.key === "Escape") mostrarModalConfirmacion.value = false;
    return;
  }
  if (mostrarTabla.value) return;

  manejarMultiplicador(e);

  if (e.key === "Escape" && codigoPorEliminar.value !== null) {
    return cancelarEliminar();
  }

  const el = document.activeElement;
  if (esCampoEditable(el) && el !== inputCodigo.value) return;

  if (e.key === "Enter") {
    if (e.repeat) return;
    if (el && el.tagName === "BUTTON") return; // el botón enfocado hace lo suyo
    e.preventDefault();
    manejarEnter();
    return;
  }

  // Si el foco se perdió, el primer caracter del scanner lo recupera
  if (
    el !== inputCodigo.value &&
    e.key.length === 1 &&
    !e.ctrlKey && !e.metaKey && !e.altKey
  ) {
    inputCodigo.value?.focus();
  }
}

// Escaneo / venta
function venderEnCaja(codigo) {
  codigoCaja.value = "";
  const productoStock = stockCaja.value.find((p) => p.codigo === codigo);
  if (!productoStock) return alert("⚠️ No hay stock de este producto");
  if (productoStock.cantidadUnidadesSueltas < multiplicador.value)
    return alert("⚠️ No hay suficientes unidades en stock");

  const enCarrito = carrito.value.find((p) => p.codigo === codigo);
  if (enCarrito) enCarrito.cantidad += multiplicador.value;
  else
    carrito.value.push({
      codigo: productoStock.codigo,
      nombre: productoStock.nombre,
      precio: productoStock.precio,
      cantidad: multiplicador.value,
    });

  multiplicador.value = 1;
}
function manejarCodigoCaja() {
  if (codigoCaja.value.trim()) venderEnCaja(codigoCaja.value.trim());
}

function manejarMultiplicador(e) {
  if (e.code === "PageDown") {
    const numero = parseInt(codigoCaja.value, 10);
    if (!isNaN(numero) && numero > 0) {
      multiplicador.value = numero;
      codigoCaja.value = "";
    }
  }
}

function abrirModalConfirmacion() {
  if (!carrito.value.length) return alert("No hay productos en el carrito");
  mostrarModalConfirmacion.value = true;
}

// Identificador único del ticket: permite reenviarlo sin que el servidor lo cuente dos veces
function nuevoTicketId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Manda la venta al servidor y marca el ticket como sincronizado cuando éste confirma
function enviarVenta(ticket) {
  socket.emit(
    "confirmarVenta",
    {
      ticketId: ticket.ticketId,
      metodoPago: ticket.metodoPago,
      items: ticket.items,
    },
    (res) => {
      if (res?.ok) {
        const t = tickets.value.find((x) => x.ticketId === ticket.ticketId);
        if (t) {
          t.sincronizado = true;
          t.ventaId = res.ventaId;
          t.creadaEn = t.creadaEn || new Date().toISOString();
          localStorage.setItem("tickets", JSON.stringify(tickets.value));
        }
      } else {
        alert(
          "⚠️ La venta no se pudo registrar en el servidor. Se va a reintentar sola; si el aviso se repite, avisale al supervisor.",
        );
      }
    },
  );
}

// Confirmar venta
function confirmarVenta(imprimir = false) {
  if (!carrito.value.length) return alert("No hay productos en el carrito");

  for (let item of carrito.value) {
    const prod = stockCaja.value.find((p) => p.codigo === item.codigo);
    if (!prod || prod.cantidadUnidadesSueltas < item.cantidad)
      return alert(`⚠️ No hay suficiente stock de ${item.nombre}`);
  }

  const total = carrito.value.reduce(
    (acc, i) => acc + i.cantidad * i.precio,
    0,
  );

  const ticket = {
    id: Date.now(),
    ticketId: nuevoTicketId(),
    ventaId: null,
    creadaEn: new Date().toISOString(),
    anulada: false,
    sincronizado: false,
    metodoPago: metodoPago.value,
    items: carrito.value.map((i) => ({ ...i })),
    total,
  };

  tickets.value.push(ticket);
  localStorage.setItem("tickets", JSON.stringify(tickets.value));
  enviarVenta(ticket);

  carrito.value = [];
  limpiarEliminar();
  mostrarModalConfirmacion.value = false;

  if (imprimir) {
    imprimirTicket(ticket);
  }
}

function imprimirTicket(ticket) {
  if (imprimiendo.value) return;
  imprimiendo.value = true;
  console.log("🖨️ Iniciando impresión del ticket:", ticket.id);

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "none";
  iframe.style.visibility = "hidden";
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow.document;

  const itemsHtml = ticket.items
    .map(
      (item) => `
      <tr>
        <td style="text-align:left">${item.cantidad} x ${item.nombre}</td>
        <td style="text-align:right">$${(item.precio * item.cantidad).toFixed(2)}</td>
      </tr>`
    )
    .join("");

  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Ticket #${ticket.id}</title>
        <style>
          body { font-family: monospace; font-size: 13px; margin: 12px; width: 280px; }
          h2 { text-align: center; margin: 0 0 8px 0; }
          table { width: 100%; border-collapse: collapse; }
          td { padding: 3px 0; }
          .total { font-weight: bold; border-top: 1px dashed #000; margin-top: 10px; padding-top: 6px; }
          .metodo { text-align: center; margin-top: 12px; }
        </style>
      </head>
      <body>
        <h2>TICKET DE VENTA</h2>
        <p style="text-align:center">#${ticket.id}</p>
        <table>${itemsHtml}</table>
        <div class="total">TOTAL: $${Number(ticket.total).toFixed(2)}</div>
        <div class="metodo">Método: ${ticket.metodoPago.toUpperCase()}</div>
        <p style="text-align:center; margin-top:18px">¡Gracias por su compra!</p>
      </body>
    </html>
  `);
  doc.close();

  iframe.onload = () => {
    console.log("✅ Iframe listo, abriendo diálogo de impresión...");

    setTimeout(() => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        console.log("📄 Diálogo de impresión abierto");
      } catch (err) {
        console.error("❌ Error al imprimir:", err);
        alert("No se pudo abrir el diálogo de impresión");
      } finally {
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
          imprimiendo.value = false;
          enfocarInput();
          console.log("🧹 Impresión finalizada");
        }, 1500);
      }
    }, 300);
  };
}

function quitarDelCarrito(codigo) {
  carrito.value = carrito.value.filter((p) => p.codigo !== codigo);
}

// Eliminar con confirmación: 3 segundos para decidir, si no, se cancela
function limpiarEliminar() {
  clearTimeout(timerEliminar);
  codigoPorEliminar.value = null;
}
function pedirEliminar(codigo) {
  clearTimeout(timerEliminar);
  codigoPorEliminar.value = codigo;
  timerEliminar = setTimeout(cancelarEliminar, 3000);
}
function cancelarEliminar() {
  limpiarEliminar();
  enfocarInput();
}
function confirmarEliminar(codigo) {
  limpiarEliminar();
  quitarDelCarrito(codigo);
  enfocarInput();
}

function reiniciarTicket() {
  limpiarEliminar();
  carrito.value = [];
  multiplicador.value = 1;
  codigoCaja.value = "";
}

function eliminarTicket(id) {
  const ticket = tickets.value.find((t) => t.id === id);
  if (!ticket || ticket.anulada || !ticket.ventaId) return Promise.reject(new Error("El ticket todavía no está sincronizado"));
  return new Promise((resolve, reject) => {
    socket.emit("anularTicketCaja", { ventaId: ticket.ventaId }, (res) => {
      if (!res?.ok) return reject(new Error(res?.msg || "No se pudo anular el ticket"));
      ticket.anulada = true;
      ticket.anuladaEn = new Date().toISOString();
      localStorage.setItem("tickets", JSON.stringify(tickets.value));
      resolve(true);
    });
  });
}

function cambiarMetodoTicket(id, metodoPagoNuevo) {
  const ticket = tickets.value.find((t) => t.id === id);
  if (!ticket || ticket.anulada || !ticket.ventaId || ticket.metodoPago === metodoPagoNuevo) return;
  socket.emit("cambiarMetodoTicketCaja", { ventaId: ticket.ventaId, metodoPago: metodoPagoNuevo }, (res) => {
    if (!res?.ok) return alert(res?.msg || "No se pudo cambiar el medio de pago");
    ticket.metodoPago = metodoPagoNuevo;
    localStorage.setItem("tickets", JSON.stringify(tickets.value));
  });
}
</script>

<template>
  <div class="p-4 max-w-6xl mx-auto">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h2 class="text-2xl font-bold">🛒 Caja - Ventas</h2>
        <p class="text-sm text-gray-400 mt-1">
          Productos en el carrito: {{ carrito.length }}
        </p>
      </div>
    </div>

    <!-- Input código + multiplicador + método de pago -->
    <div class="flex flex-wrap items-center gap-3 bg-surface-900/80 p-3 rounded-xl border border-surface-700 mb-6">
      <input ref="inputCodigo" v-model="codigoCaja" autofocus autocomplete="off"
        class="h-12 border border-slate-500 px-3 rounded-lg flex-1 min-w-[220px] text-black dark:text-white bg-white dark:bg-surface-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
        placeholder="Escaneá código (Enter vacío = confirmar venta, PageDown = multiplicador)" />
      <span
        class="h-12 flex items-center justify-center px-4 bg-surface-950 border border-surface-700 rounded-lg text-sm font-medium text-blue-300 whitespace-nowrap">
        x{{ multiplicador }}
      </span>
    </div>

    <!-- Tabla carrito -->
    <div class="overflow-x-auto rounded-lg border border-surface-700">
      <table class="w-full bg-surface-800/50">
        <thead class="bg-surface-900 text-left text-sm">
          <tr>
            <th class="p-3">Cantidad</th>
            <th class="p-3">Producto</th>
            <th class="p-3 text-right">Precio unidad</th>
            <th class="p-3 text-right">Subtotal</th>
            <th class="p-3 text-center">Quitar</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in carritoConTotales" :key="p.codigo"
            class="border-t border-surface-700 hover:bg-surface-800/70 transition">
            <td class="p-3">{{ p.cantidad }}</td>
            <td class="p-3 font-medium">{{ p.nombre }}</td>
            <td class="p-3 text-right text-gray-300">
              ${{ p.precio.toFixed(2) }}
            </td>
            <td class="p-3 text-right font-semibold">${{ p.total }}</td>
            <td class="p-3 text-center">
              <div v-if="codigoPorEliminar === p.codigo" class="inline-flex flex-col items-stretch gap-1" role="alert">
                <div class="flex items-center justify-center gap-2">
                  <span class="text-sm text-rose-300 whitespace-nowrap">¿Eliminar?</span>
                  <button @click="confirmarEliminar(p.codigo)"
                    class="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded text-sm transition">
                    Sí
                  </button>
                  <button @click="cancelarEliminar"
                    class="px-2.5 py-1.5 bg-surface-700 hover:bg-surface-600 text-white rounded text-sm transition">
                    No
                  </button>
                </div>
                <div class="h-1 w-full bg-surface-700 rounded overflow-hidden">
                  <div class="barra-3s h-full bg-rose-500"></div>
                </div>
              </div>
              <button v-else @click="pedirEliminar(p.codigo)"
                class="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded text-sm transition"
                title="Quitar del carrito" aria-label="Quitar del carrito">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </td>
          </tr>
          <tr v-if="carrito.length === 0">
            <td colspan="5" class="p-8 text-center text-gray-400">
              No hay productos en el carrito. Escaneá un código para empezar.
            </td>
          </tr>
        </tbody>
        <tfoot v-if="carrito.length">
          <tr class="border-t border-surface-700 bg-surface-900/80">
            <td colspan="4" class="p-3 text-right font-semibold text-gray-300">
              Total
            </td>
            <td class="p-3 text-right text-lg font-bold text-blue-400">
              ${{ totalCarrito }}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>

    <!-- Acciones -->
    <div class="mt-6 flex flex-wrap justify-end gap-3">
      <button @click="abrirModalConfirmacion"
        class="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition flex items-center gap-1.5">
        <i class="fa-solid fa-check"></i>
        Confirmar Venta
      </button>
      <button @click="mostrarTabla = true"
        class="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition flex items-center gap-1.5">
        <i class="fa-solid fa-receipt"></i>
        Ver Tickets
      </button>
      <button @click="reiniciarTicket"
        class="px-4 py-2 rounded-lg bg-surface-700 hover:bg-surface-600 text-white transition flex items-center gap-1.5">
        <i class="fa-solid fa-rotate-left"></i>
        Reiniciar
      </button>
    </div>

    <div v-if="mostrarModalConfirmacion" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div class="bg-surface-900 rounded-xl shadow-2xl w-full max-w-md p-6 relative border border-surface-700">
        <button @click="mostrarModalConfirmacion = false"
          class="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-lg bg-surface-800 hover:bg-slate-600 text-white transition">
          ✖
        </button>

        <h3 class="text-xl font-bold mb-4">Confirmar Venta</h3>

        <p class="text-3xl font-bold text-blue-400 mb-6 text-center">
          ${{ totalCarrito }}
        </p>

        <div class="mb-6">
          <label class="block text-sm text-gray-400 mb-2">Método de pago</label>
          <select v-model="metodoPago"
            class="w-full h-12 bg-surface-950 border border-surface-700 text-white text-sm rounded-lg px-3 focus:outline-none focus:ring-2 focus:ring-brand-500 autofocus">
            <option value="efectivo">Efectivo</option>
            <option value="qr">QR</option>
          </select>
        </div>

        <div class="flex flex-col gap-3">
          <button ref="botonConfirmar" @click="confirmarVenta(true)" :disabled="imprimiendo"
            class="w-full px-4 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed">
            <i class="fa-solid fa-print"></i>
            {{ imprimiendo ? 'Imprimiendo...' : 'Confirmar e Imprimir' }}
          </button> 
          <button @click="confirmarVenta(false)"
            class="w-full px-4 py-3 rounded-lg bg-surface-700 hover:bg-surface-600 text-white transition">
            Solo Confirmar
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL CON TABLA -->
    <div v-if="mostrarTabla" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div
        class="bg-surface-900 rounded-xl shadow-2xl w-full max-w-6xl h-[90vh] overflow-y-auto relative border border-surface-700 p-4">
        <button @click="mostrarTabla = false"
          class="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-lg bg-surface-800 hover:bg-slate-600 text-white transition">
          ✖
        </button>
        <TablaCaja :tickets="tickets" :eliminarTicket="eliminarTicket"
          :cambiarMetodoTicket="cambiarMetodoTicket" :imprimirTicket="imprimirTicket" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.barra-3s {
  animation: cuenta-regresiva 3s linear forwards;
}
@keyframes cuenta-regresiva {
  from { width: 100%; }
  to { width: 0; }
}
</style>
