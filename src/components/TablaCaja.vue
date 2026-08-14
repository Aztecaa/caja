<script setup>
import { ref, computed } from "vue";

const props = defineProps({
  tickets: { type: Array, required: true },
  eliminarTicket: { type: Function, required: true },
  limpiarTickets: { type: Function, required: true },
  imprimirTicket: { type: Function, required: true }, // ← agregar
});

const ticketSeleccionado = ref(null);

const efectivos = computed(() =>
  props.tickets.filter(t => t.metodoPago === "efectivo")
);
// Clasificar tickets por método de pago (tickets completos)
const transferencias = computed(() =>
  props.tickets.filter((t) => t.metodoPago === "transferencia"),
);
const qrs = computed(() => props.tickets.filter((t) => t.metodoPago === "qr"));
const debitosMC = computed(() =>
  props.tickets.filter((t) => t.metodoPago === "debitomc"),
);
const debitosVS = computed(() =>
  props.tickets.filter((t) => t.metodoPago === "debitovs"),
);
const ctactes = computed(() =>
  props.tickets.filter((t) => t.metodoPago === "ctacte"),
);

// Totales
const sumaEfectivo = computed(() =>
  efectivos.value.reduce((acc, t) => acc + t.total, 0).toFixed(2)
);
const sumaTransf = computed(() =>
  transferencias.value.reduce((acc, t) => acc + t.total, 0).toFixed(2),
);
const sumaQR = computed(() =>
  qrs.value.reduce((acc, t) => acc + t.total, 0).toFixed(2),
);
const sumaDebMc = computed(() =>
  debitosMC.value.reduce((acc, t) => acc + t.total, 0).toFixed(2),
);
const sumaDebVS = computed(() =>
  debitosVS.value.reduce((acc, t) => acc + t.total, 0).toFixed(2),
);
const sumaCtactes = computed(() =>
  ctactes.value.reduce((acc, t) => acc + t.total, 0).toFixed(2),
);

// Modal detalle
function abrirDetalle(ticket) {
  ticketSeleccionado.value = ticket;
}
function cerrarDetalle() {
  ticketSeleccionado.value = null;
}
</script>

<template>
  <div class="flex justify-center mt-5 gap-5 w-11/12 mb-5 items-start">
    <!-- TABLA PRINCIPAL -->
    <div class="w-10/12 max-h-screen overflow-y-auto rounded-lg border border-surface-700">
      <table class="w-full table-fixed bg-surface-800/50 border-collapse">
        <thead>
          <tr class="grid grid-cols-6 text-sm bg-surface-900 text-left">
            <th class="p-3">Efectivo</th>
            <th class="p-3">Transf</th>
            <th class="p-3">QR</th>
            <th class="p-3">Débito MC</th>
            <th class="p-3">Débito VS</th>
            <th class="p-3">Cuenta Cte</th>
          </tr>
        </thead>
        <tbody>
          <tr class="grid grid-cols-6 text-2xl border-t border-surface-700">
            <!-- EFECTIVO -->
            <td
              class="p-3 break-words max-h-[calc(100vh-200px)] overflow-y-auto border-r border-surface-700 last:border-r-0">
              <div v-for="t in efectivos" :key="t.id" class="flex justify-between items-center gap-2 min-w-0">
                <button class="text-left flex-1 hover:underline hover:text-blue-400 transition"
                  @click="abrirDetalle(t)">
                  ${{ t.total.toFixed(2) }}
                </button>
                <button class="shrink-0 text-red-600 hover:text-red-400 transition" @click="props.eliminarTicket(t.id)">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </td>
            <!-- TRANSF -->
            <td
              class="p-3 break-words max-h-[calc(100vh-200px)] overflow-y-auto border-r border-surface-700 last:border-r-0 bg-tablecolor2">
              <div v-for="t in transferencias" :key="t.id" class="flex justify-between items-center gap-2 min-w-0">
                <button class="text-left flex-1 hover:underline hover:text-blue-400 transition"
                  @click="abrirDetalle(t)">
                  ${{ t.total.toFixed(2) }}
                </button>
                <button class="shrink-0 text-red-600 hover:text-red-400 transition" @click="props.eliminarTicket(t.id)">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </td>

            <!-- QR -->
            <td
              class="p-3 break-words max-h-[calc(100vh-200px)] overflow-y-auto border-r border-surface-700 last:border-r-0">
              <div v-for="t in qrs" :key="t.id" class="flex justify-between items-center gap-2 min-w-0 bg-tablecolor2">
                <button class="text-left flex-1 hover:underline hover:text-blue-400 transition"
                  @click="abrirDetalle(t)">
                  ${{ t.total.toFixed(2) }}
                </button>
                <button class="shrink-0 text-red-600 hover:text-red-400 transition" @click="props.eliminarTicket(t.id)">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </td>

            <!-- DÉBITO MC -->
            <td
              class="p-3 break-words max-h-[calc(100vh-200px)] overflow-y-auto border-r border-surface-700 last:border-r-0 bg-tablecolor2">
              <div v-for="t in debitosMC" :key="t.id" class="flex justify-between items-center gap-2 min-w-0">
                <button class="text-left flex-1 hover:underline hover:text-blue-400 transition"
                  @click="abrirDetalle(t)">
                  ${{ t.total.toFixed(2) }}
                </button>
                <button class="shrink-0 text-red-600 hover:text-red-400 transition" @click="props.eliminarTicket(t.id)">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </td>

            <!-- DÉBITO VS -->
            <td
              class="p-3 break-words max-h-[calc(100vh-200px)] overflow-y-auto border-r border-surface-700 last:border-r-0">
              <div class="shrink-0 text-red-600 hover:text-red-400 transition" v-for="t in debitosVS" :key="t.id">
                <button class="text-left flex-1 hover:underline hover:text-blue-400 transition"
                  @click="abrirDetalle(t)">
                  ${{ t.total.toFixed(2) }}
                </button>
                <button class="shrink-0 text-red-600 hover:text-red-400 transition" @click="props.eliminarTicket(t.id)">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </td>

            <!-- CTA CTE -->
            <td
              class="p-3 break-words max-h-[calc(100vh-200px)] overflow-y-auto border-r border-surface-700 last:border-r-0 bg-tablecolor2">
              <div v-for="t in ctactes" :key="t.id" class="flex justify-between items-center gap-2 min-w-0">
                <button class="text-left flex-1 hover:underline hover:text-blue-400 transition"
                  @click="abrirDetalle(t)">
                  ${{ t.total.toFixed(2) }}
                </button>
                <button @click="props.eliminarTicket(t.id)">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- MODAL DETALLE -->
    <div v-if="ticketSeleccionado" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div class="bg-surface-900 rounded-xl shadow-2xl w-full max-w-3xl p-6 relative border border-surface-700">
        <button @click="cerrarDetalle"
          class="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-lg bg-red-700 hover:bg-red-400 text-white transition">
          ✖
        </button>
        <h3 class="text-lg font-semibold mb-4">
          🧾 Detalle Ticket #{{ ticketSeleccionado.id }}
        </h3>

        <table class="w-full border-collapse rounded-lg overflow-hidden border border-surface-700">
          <thead class="bg-surface-900 text-left text-sm">
            <tr>
              <th class="p-3 text-center w-1/12">Cantidad</th>
              <th class="p-3">Producto</th>
              <th class="p-3">Precio</th>
              <th class="p-3">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in ticketSeleccionado.items" :key="item.codigo"
              class="border-surface-700 hover:bg-surface-800/70 transition">
              <td class="p-3 text-center w-1/12">{{ item.cantidad }}</td>
              <td class="p-3">{{ item.nombre }}</td>
              <td class="p-3">${{ item.precio.toFixed(2) }}</td>
              <td class="p-3">
                ${{ (item.precio * item.cantidad).toFixed(2) }}
              </td>
            </tr>
          </tbody>
          <tfoot class="bg-surface-900/80 font-semibold border-t border-surface-700">
            <tr>
              <td colspan="3" class="p-3 text-right text-gray-300">Total:</td>
              <td class="p-3 text-blue-400 font-bold">
                ${{ ticketSeleccionado.total.toFixed(2) }}
              </td>
            </tr>
          </tfoot>
        </table>
        <div class="mt-6 flex justify-center">
          <button @click="props.imprimirTicket(ticketSeleccionado)" :disabled="imprimiendo"
            class="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition flex items-center gap-2 disabled:opacity-60">
            <i class="fa-solid fa-print"></i>
            {{ imprimiendo ? 'Imprimiendo...' : 'Imprimir Ticket' }}
          </button>
        </div>
      </div>
    </div>

    <!-- TOTALES -->
    <div class="w-2/12 max-h-screen overflow-y-auto rounded-lg border border-surface-700">
      <table class="w-full table-fixed bg-surface-800/50 border-collapse">
        <thead>
          <tr>
            <th class="p-3 text-center bg-surface-900 text-sm">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="p-3 border-t border-surface-700 text-gray-300">
              Efectivo: ${{ sumaEfectivo }}
            </td>
          </tr>
          <tr>
            <td class="p-3 border-t border-surface-700 text-gray-300">
              Transf: ${{ sumaTransf }}
            </td>
          </tr>
          <tr>
            <td class="p-3 border-t border-surface-700 text-gray-300">
              QR: ${{ sumaQR }}
            </td>
          </tr>
          <tr>
            <td class="p-3 border-t border-surface-700 text-gray-300">
              Deb MC: ${{ sumaDebMc }}
            </td>
          </tr>
          <tr>
            <td class="p-3 border-t border-surface-700 text-gray-300">
              Deb VS: ${{ sumaDebVS }}
            </td>
          </tr>
          <tr>
            <td class="p-3 border-t border-surface-700 text-gray-300">
              Cta cte: ${{ sumaCtactes }}
            </td>
          </tr>
        </tbody>
      </table>

      <div class="mt-4 flex justify-center">
        <button @click="props.limpiarTickets"
          class="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white transition flex items-center gap-1.5 mb-4">
          🧹 Borrar todo
        </button>
      </div>
    </div>
  </div>
</template>
