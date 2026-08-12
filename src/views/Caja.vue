<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { io } from "socket.io-client";
import { VITE_API_URL } from "../config.js";
import TablaCaja from "../components/TablaCaja.vue";

const mostrarTabla = ref(false);

const socket = io(VITE_API_URL.replace("/api", ""));

// Estado
const stockCaja = ref([]);
const carrito = ref([]);
const tickets = ref(JSON.parse(localStorage.getItem("tickets") || "[]"));
const codigoCaja = ref("");
const multiplicador = ref(1);
const metodoPago = ref("transferencia");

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

// Conexiones
onMounted(() => {
  const stored = JSON.parse(localStorage.getItem("tickets"));
  if (stored) tickets.value = stored;
  socket.on("stockActualizado", (data) => (stockCaja.value = data));
  window.addEventListener("keydown", manejarMultiplicador, handleKeydown);
});
onUnmounted(() => {
  socket.off("stockActualizado");
  window.removeEventListener("keydown", manejarMultiplicador, handleKeydown);
});

// Escaneo / venta
function venderEnCaja(codigo) {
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
  codigoCaja.value = "";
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

function handleKeydown(e) {
  if (e.key === "+" || e.code === "NumpadAdd") {
    e.preventDefault();
    confirmarVenta();
  }
}

// Confirmar venta
function confirmarVenta() {
  if (!carrito.value.length) return alert("No hay productos en el carrito");

  for (let item of carrito.value) {
    const prod = stockCaja.value.find((p) => p.codigo === item.codigo);
    if (!prod || prod.cantidadUnidadesSueltas < item.cantidad)
      return alert(`⚠️ No hay suficiente stock de ${item.nombre}`);
  }

  socket.emit("confirmarVenta", carrito.value);

  const total = carrito.value.reduce(
    (acc, i) => acc + i.cantidad * i.precio,
    0,
  );

  const ticket = {
    id: Date.now(),
    metodoPago: metodoPago.value,
    items: [...carrito.value],
    total,
  };

  tickets.value.push(ticket);
  localStorage.setItem("tickets", JSON.stringify(tickets.value));

  carrito.value = [];
}

function quitarDelCarrito(codigo) {
  carrito.value = carrito.value.filter((p) => p.codigo !== codigo);
}

function reiniciarTicket() {
  carrito.value = [];
  multiplicador.value = 1;
  codigoCaja.value = "";
}

// Eliminar ticket
function eliminarTicket(id) {
  tickets.value = tickets.value.filter((t) => t.id !== id);
  localStorage.setItem("tickets", JSON.stringify(tickets.value));
}

function limpiarTickets() {
  if (confirm("¿Seguro que quieres borrar todos los tickets?")) {
    tickets.value = [];
    localStorage.removeItem("tickets");
  }
}
</script>

<template>
  <div class="p-4 max-w-6xl mx-auto">
    <!-- Header -->
    <div
      class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6"
    >
      <div>
        <h2 class="text-2xl font-bold">🛒 Caja - Ventas</h2>
        <p class="text-sm text-gray-400 mt-1">
          Productos en el carrito: {{ carrito.length }}
        </p>
      </div>
    </div>

    <!-- Input código + multiplicador + método de pago -->
    <div
      class="flex flex-wrap items-center gap-3 bg-slate-800/80 p-3 rounded-xl border border-slate-600 mb-6"
    >
      <input
        v-model="codigoCaja"
        @keyup.enter="manejarCodigoCaja"
        class="h-12 border border-slate-500 px-3 rounded-lg flex-1 min-w-[220px] text-black dark:text-white bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
        placeholder="Escanea código (PageDown = multiplicador)"
      />
      <span
        class="h-12 flex items-center justify-center px-4 bg-slate-900 border border-slate-600 rounded-lg text-sm font-medium text-blue-300 whitespace-nowrap"
      >
        x{{ multiplicador }}
      </span>
      <select
        v-model="metodoPago"
        class="h-12 bg-slate-900 border border-slate-600 text-white text-sm rounded-lg px-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <option value="transferencia">Transferencia</option>
        <option value="qr">QR</option>
        <option value="debitomc">Débito MC</option>
        <option value="debitovs">Débito VS</option>
        <option value="ctacte">Cuenta Corriente</option>
      </select>
    </div>

    <!-- Tabla carrito -->
    <div class="overflow-x-auto rounded-lg border border-slate-600">
      <table class="w-full bg-slate-700/50">
        <thead class="bg-slate-800 text-left text-sm">
          <tr>
            <th class="p-3">Cantidad</th>
            <th class="p-3">Producto</th>
            <th class="p-3 text-right">Precio unidad</th>
            <th class="p-3 text-right">Subtotal</th>
            <th class="p-3 text-center">Quitar</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="p in carritoConTotales"
            :key="p.codigo"
            class="border-t border-slate-600 hover:bg-slate-700/70 transition"
          >
            <td class="p-3">{{ p.cantidad }}</td>
            <td class="p-3 font-medium">{{ p.nombre }}</td>
            <td class="p-3 text-right text-gray-300">
              ${{ p.precio.toFixed(2) }}
            </td>
            <td class="p-3 text-right font-semibold">${{ p.total }}</td>
            <td class="p-3 text-center">
              <button
                @click="quitarDelCarrito(p.codigo)"
                class="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded text-sm transition"
                title="Quitar del carrito"
              >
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
          <tr class="border-t border-slate-600 bg-slate-800/80">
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
      <button
        @click="confirmarVenta"
        class="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition flex items-center gap-1.5"
      >
        <i class="fa-solid fa-check"></i>
        Confirmar Venta
      </button>
      <button
        @click="mostrarTabla = true"
        class="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition flex items-center gap-1.5"
      >
        <i class="fa-solid fa-receipt"></i>
        Ver Tickets
      </button>
      <button
        @click="reiniciarTicket"
        class="px-4 py-2 rounded-lg bg-slate-600 hover:bg-slate-500 text-white transition flex items-center gap-1.5"
      >
        <i class="fa-solid fa-rotate-left"></i>
        Reiniciar
      </button>
    </div>

    <!-- MODAL CON TABLA -->
    <div
      v-if="mostrarTabla"
      class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
    >
      <div
        class="bg-slate-800 rounded-xl shadow-2xl w-full max-w-6xl h-[90vh] overflow-y-auto relative border border-slate-600 p-4"
      >
        <button
          @click="mostrarTabla = false"
          class="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-lg bg-slate-700 hover:bg-slate-600 text-white transition"
        >
          ✖
        </button>
        <TablaCaja
          :tickets="tickets"
          :eliminarTicket="eliminarTicket"
          :limpiarTickets="limpiarTickets"
        />
      </div>
    </div>
  </div>
</template>
