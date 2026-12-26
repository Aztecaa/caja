<script setup>
import { ref, computed } from "vue";

const props = defineProps({
  tickets: { type: Array, required: true },
  eliminarTicket: { type: Function, required: true },
  cambiarMetodoTicket: { type: Function, required: true },
  imprimirTicket: { type: Function, required: true },
});

const ticketSeleccionado = ref(null);
const ticketAAnular = ref(null);
const procesando = ref(false);
const errorAnulacion = ref("");
const efectivos = computed(() => props.tickets.filter(t => t.metodoPago === "efectivo"));
const qrs = computed(() => props.tickets.filter(t => t.metodoPago === "qr"));
const suma = (lista) => lista.filter(t => !t.anulada).reduce((acc, t) => acc + Number(t.total || 0), 0).toFixed(2);
const fechaHora = (valor) => valor ? new Date(valor).toLocaleString("es-AR") : "—";

function abrirDetalle(ticket) { ticketSeleccionado.value = ticket; }
function cerrarDetalle() { ticketSeleccionado.value = null; }
async function confirmarAnulacion() {
  if (!ticketAAnular.value || procesando.value) return;
  procesando.value = true;
  errorAnulacion.value = "";
  try {
    await props.eliminarTicket(ticketAAnular.value.id);
    ticketAAnular.value = null;
  } catch (error) {
    errorAnulacion.value = error.message || "No se pudo anular el ticket";
  } finally { procesando.value = false; }
}
</script>

<template>
  <div class="w-full space-y-4 text-white">
    <div class="flex flex-wrap justify-between gap-3 items-center">
      <div><h2 class="text-xl font-bold">Tabla de caja</h2><p class="text-sm text-gray-400">Los tickets anulados se conservan en el historial.</p></div>
      <div class="flex gap-4 text-sm"><span>Efectivo: <b>{{ suma(efectivos) }}</b></span><span>QR: <b>{{ suma(qrs) }}</b></span></div>
    </div>
    <div class="overflow-x-auto rounded-lg border border-surface-700">
      <table class="w-full min-w-[760px] border-collapse bg-surface-800/50 text-sm">
        <thead class="bg-surface-900 text-left"><tr><th class="p-3">Ticket</th><th class="p-3">Fecha y hora</th><th class="p-3">Importe</th><th class="p-3">Fila / cobro</th><th class="p-3">Estado</th><th class="p-3">Acciones</th></tr></thead>
        <tbody>
          <tr v-for="t in [...tickets].slice().reverse()" :key="t.ticketId || t.id" :class="t.anulada ? 'border-t border-surface-700 text-gray-500' : 'border-t border-surface-700'">
            <td class="p-3" :class="t.anulada ? 'line-through' : ''">#{{ t.ventaId || t.id }}</td>
            <td class="p-3" :class="t.anulada ? 'line-through' : ''">{{ fechaHora(t.creadaEn || t.fecha || t.timestamp) }}</td>
            <td class="p-3 font-semibold" :class="t.anulada ? 'line-through' : ''">${{ Number(t.total || 0).toFixed(2) }}</td>
            <td class="p-3">
              <select :value="t.metodoPago" :disabled="t.anulada || !t.sincronizado" @change="props.cambiarMetodoTicket(t.id, $event.target.value)" class="rounded bg-surface-950 p-2 text-white disabled:opacity-50">
                <option value="efectivo">Efectivo</option><option value="qr">QR</option>
              </select>
            </td>
            <td class="p-3"><span v-if="t.anulada" class="line-through">ANULADO · {{ fechaHora(t.anuladaEn) }}</span><span v-else-if="!t.sincronizado" class="text-amber-300">Pendiente de sincronizar</span><span v-else class="text-emerald-300">Válido</span></td>
            <td class="p-3 whitespace-nowrap">
              <button @click="abrirDetalle(t)" class="rounded bg-slate-700 px-3 py-1.5 mr-1">Ver</button>
              <button v-if="!t.anulada" :disabled="!t.sincronizado" @click="ticketAAnular = t" class="rounded bg-rose-700 px-3 py-1.5 disabled:opacity-40">Anular</button>
            </td>
          </tr>
          <tr v-if="!tickets.length"><td colspan="6" class="p-6 text-center text-gray-400">Todavía no hay tickets.</td></tr>
        </tbody>
      </table>
    </div>

    <div v-if="ticketAAnular" class="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4" @click.self="ticketAAnular = null">
      <div class="w-full max-w-md rounded-xl border border-slate-600 bg-slate-900 p-6 shadow-2xl">
        <h3 class="text-lg font-bold">Confirmar anulación</h3>
        <p class="my-3 text-sm text-gray-300">¿Querés tachar el ticket #{{ ticketAAnular.ventaId || ticketAAnular.id }}? No se borrará: quedará guardado en el historial y dejará de contar en los totales.</p>
        <p v-if="errorAnulacion" class="mb-3 text-sm text-rose-300">{{ errorAnulacion }}</p>
        <div class="flex justify-end gap-2"><button @click="ticketAAnular = null" class="rounded bg-slate-700 px-4 py-2">Cancelar</button><button @click="confirmarAnulacion" :disabled="procesando" class="rounded bg-rose-700 px-4 py-2 disabled:opacity-50">{{ procesando ? 'Procesando…' : 'Sí, tachar ticket' }}</button></div>
      </div>
    </div>

    <div v-if="ticketSeleccionado" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" @click.self="cerrarDetalle">
      <div class="bg-surface-900 rounded-xl shadow-2xl w-full max-w-3xl p-6 relative border border-surface-700 text-white">
        <button @click="cerrarDetalle" class="absolute top-3 right-3 rounded-lg bg-red-700 px-3 py-1">✖</button>
        <h3 class="text-lg font-semibold mb-1">🧾 Detalle Ticket #{{ ticketSeleccionado.ventaId || ticketSeleccionado.id }}</h3>
        <p class="mb-4 text-sm text-gray-400">{{ fechaHora(ticketSeleccionado.creadaEn || ticketSeleccionado.fecha) }} · {{ ticketSeleccionado.metodoPago?.toUpperCase() }}</p>
        <table class="w-full border-collapse overflow-hidden rounded-lg border border-surface-700"><thead class="bg-surface-900 text-left text-sm"><tr><th class="p-3">Cantidad</th><th class="p-3">Producto</th><th class="p-3">Precio</th><th class="p-3">Subtotal</th></tr></thead>
          <tbody><tr v-for="(item, i) in ticketSeleccionado.items || []" :key="item.codigo || i" class="border-t border-surface-700"><td class="p-3 text-center">{{ item.cantidad }}</td><td class="p-3">{{ item.nombre }}</td><td class="p-3">${{ Number(item.precio).toFixed(2) }}</td><td class="p-3">${{ (item.precio * item.cantidad).toFixed(2) }}</td></tr></tbody>
          <tfoot class="bg-surface-900/80 font-semibold border-t border-surface-700"><tr><td colspan="3" class="p-3 text-right">Total:</td><td class="p-3 text-blue-400">${{ Number(ticketSeleccionado.total).toFixed(2) }}</td></tr></tfoot>
        </table>
        <div class="mt-6 flex justify-center"><button @click="props.imprimirTicket(ticketSeleccionado)" class="rounded-lg bg-blue-600 px-5 py-2.5">Imprimir Ticket</button></div>
      </div>
    </div>
  </div>
</template>
