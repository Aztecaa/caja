<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { io } from "socket.io-client";
import { VITE_API_URL } from "../config.js";
import Chat from "../components/Chat.vue"; // ✅ chat importado acá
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
  }))
);
const totalCarrito = computed(() =>
  carrito.value
    .reduce((acc, p) => acc + p.precio * p.cantidad, 0)
    .toFixed(2)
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
  // Puede ser tanto la tecla "+" como el numpad "+"
  if (e.key === "+" || e.code === "NumpadAdd") {
    e.preventDefault(); // evita que meta "+"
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
    0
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
  <div class="w-8/12 p-4 mx-auto">
    <h2 class="text-xl font-bold mb-4">🛒 Caja - Ventas</h2>
    <div class="flex items-center gap-2">
      <input v-model="codigoCaja" @keyup.enter="manejarCodigoCaja" class="border p-2 rounded w-full text-black dark:text-white"
        placeholder="Escanea código (PageDown = multiplicador)" />
      <span class="w-10 border p-2 rounded">x{{ multiplicador }}</span>
      <select v-model="metodoPago" class="border p-2 rounded text-black dark:text-white">
        <option value="transferencia">Transferencia</option>
        <option value="qr">QR</option>
        <option value="debitomc">Débito MC</option>
        <option value="debitovs">Débito VS</option>
        <option value="ctacte">Cuenta Corriente</option>
      </select>
    </div>

    <table class="w-full border-collapse border bg-slate-600 mt-4">
      <thead>
        <tr class="bg-slate-700 font-semibold">
          <td colspan="4" class="p-2 text-right">Total: ${{ totalCarrito }}</td>
        </tr>
        <tr>
          <th class="border p-2">Nombre</th>
          <th class="border p-2">Cantidad</th>
          <th class="border p-2">Precio unidad</th>
          <th class="border p-2">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="p in carritoConTotales" :key="p.codigo">
          <td class="border p-2">{{ p.nombre }}</td>
          <td class="border p-2">{{ p.cantidad }}</td>
          <td class="border p-2">${{ p.precio.toFixed(2) }}</td>
          <td class="border p-2">${{ (p.precio * p.cantidad).toFixed(2) }}</td>
        </tr>
      </tbody>
    </table>

    <div class="mt-4 flex justify-end gap-2">
      <button @click="confirmarVenta" class="px-4 py-2 bg-green-600 text-white rounded">
        ✅ Confirmar Venta
      </button>
    </div>

    <div class="mt-6 flex justify-end">
      <button @click="mostrarTabla = true" class="px-4 py-2 bg-blue-600 text-white rounded-md">
        📊 Ver Tickets
      </button>
    </div>

    <!-- MODAL CON TABLA -->
    <div v-if="mostrarTabla" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-slate-700 rounded-lg shadow-lg w-11/12 max-w-6xl h-[90vh] overflow-y-auto p-4 relative">
        <!-- BOTÓN CERRAR -->
        <button @click="mostrarTabla = false" class="absolute top-2 right-2 text-black hover:text-jonasred1">
          ✖
        </button>

        <!-- Incrusto tabla -->
        <TablaCaja :tickets="tickets" :eliminarTicket="eliminarTicket" :limpiarTickets="limpiarTickets" />
      </div>
    </div>

    <!-- ✅ Chat burbuja en Caja -->
    <Chat />
  </div>
</template>
