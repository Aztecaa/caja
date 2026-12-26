<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { io } from "socket.io-client";
import { VITE_API_URL, VITE_SOCKET_URL } from "../config.js";

const token = localStorage.getItem("token") || "";
const hoy = new Date();
const fechaLocal = `${hoy.getFullYear()}-${String(hoy.getMonth()+1).padStart(2,"0")}-${String(hoy.getDate()).padStart(2,"0")}`;
const desde = ref(fechaLocal);
const hasta = ref(fechaLocal);
const tickets = ref([]);
const dashboard = ref({ tickets: 0, efectivo: 0, qr: 0, total: 0 });
const turno = ref(null);
const turnos = ref([]);
const ticketDetalle = ref(null);
const ticketAAnular = ref(null);
const anulando = ref(false);
const borrador = ref(null);
const cargando = ref(false);
const error = ref("");
const socket = io(VITE_SOCKET_URL || VITE_API_URL.replace("/api", ""), {
  transports: ["websocket"], auth: { token }, reconnectionAttempts: 5,
});

const ticketsActivos = computed(() => tickets.value.filter(t => !t.anulada));
const fechaHora = (valor) => valor ? new Date(valor).toLocaleString("es-AR") : "—";
const dinero = (valor) => Number(valor || 0).toLocaleString("es-AR", { style: "currency", currency: "ARS" });

async function api(path, options = {}) {
  const res = await fetch(`${VITE_API_URL}/caja${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.msg || "No se pudo completar la operación");
  return data;
}

async function cargar() {
  cargando.value = true;
  error.value = "";
  try {
    const q = new URLSearchParams({ desde: desde.value, hasta: hasta.value, limite: "2000" });
    const [t, d, c, h] = await Promise.all([
      api(`/tickets?${q}`), api(`/dashboard?desde=${desde.value}&hasta=${hasta.value}`), api("/turno"), api("/turnos")
    ]);
    tickets.value = t.tickets || [];
    dashboard.value = d.dashboard || dashboard.value;
    turno.value = c.turno || null;
    turnos.value = h.turnos || [];
  } catch (e) { error.value = e.message; }
  finally { cargando.value = false; }
}

function anular(ticket) {
  ticketAAnular.value = ticket;
}

async function confirmarAnulacion() {
  if (!ticketAAnular.value || anulando.value) return;
  anulando.value = true;
  try {
    await api(`/tickets/${ticketAAnular.value.id}/anular`, { method: "POST" });
    ticketAAnular.value = null;
    await cargar();
  } catch (e) { error.value = e.message; }
  finally { anulando.value = false; }
}

async function cambiarMetodo(ticket, metodoPago) {
  if (ticket.metodo_pago === metodoPago) return;
  try { await api(`/tickets/${ticket.id}/metodo`, { method: "PATCH", body: JSON.stringify({ metodoPago }) }); await cargar(); }
  catch (e) { error.value = e.message; await cargar(); }
}

async function abrirCaja() {
  const raw = prompt("Monto de apertura en efectivo (ARS):", "0");
  if (raw === null) return;
  const montoApertura = Number(raw.replace(",", "."));
  if (!Number.isFinite(montoApertura) || montoApertura < 0) return alert("Ingresá un monto válido.");
  try { await api("/turno/abrir", { method: "POST", body: JSON.stringify({ montoApertura }) }); await cargar(); }
  catch (e) { error.value = e.message; }
}

async function cerrarCaja() {
  const raw = prompt("Monto contado al cierre (ARS):", "0");
  if (raw === null) return;
  const montoCierre = Number(raw.replace(",", "."));
  if (!Number.isFinite(montoCierre) || montoCierre < 0) return alert("Ingresá un monto válido.");
  if (!confirm("¿Confirmás el cierre de caja?")) return;
  try { await api("/turno/cerrar", { method: "POST", body: JSON.stringify({ montoCierre }) }); await cargar(); }
  catch (e) { error.value = e.message; }
}

onMounted(() => {
  cargar();
  socket.on("kioscoBorradorActualizado", (data) => { borrador.value = data; });
  socket.on("ticketsActualizados", cargar);
});
onUnmounted(() => {
  socket.off("kioscoBorradorActualizado");
  socket.off("ticketsActualizados");
  socket.disconnect();
});
</script>

<template>
  <main class="max-w-7xl mx-auto p-4 text-white">
    <header class="flex flex-wrap items-center justify-between gap-3 mb-5">
      <div>
        <h1 class="text-2xl font-bold">Tickets y gestión de caja</h1>
        <p class="text-sm text-gray-400">Panel de supervisión · registros centralizados</p>
      </div>
      <div class="flex gap-2">
        <button v-if="!turno" @click="abrirCaja" class="rounded-lg bg-emerald-600 px-4 py-2">Abrir caja</button>
        <button v-else @click="cerrarCaja" class="rounded-lg bg-rose-600 px-4 py-2">Cerrar caja</button>
        <button @click="cargar" class="rounded-lg bg-slate-700 px-4 py-2" :disabled="cargando">Actualizar</button>
      </div>
    </header>

    <div v-if="error" class="mb-4 rounded-lg bg-rose-900/60 p-3 text-rose-100">{{ error }}</div>

    <section class="mb-5 rounded-xl border border-slate-700 bg-slate-900/70 p-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-semibold">Estado de caja</h2>
          <p v-if="turno" class="text-sm text-emerald-300">Abierta por {{ turno.abierto_por }} · {{ fechaHora(turno.apertura_en) }} · Apertura: {{ dinero(turno.monto_apertura) }}</p>
          <p v-else class="text-sm text-amber-300">No hay un turno abierto.</p>
        </div>
        <span v-if="turno" class="rounded-full bg-emerald-900 px-3 py-1 text-xs">ABIERTA</span>
        <span v-else class="rounded-full bg-slate-700 px-3 py-1 text-xs">CERRADA</span>
      </div>
    </section>

    <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
      <div class="rounded-xl border border-slate-700 bg-slate-900 p-4"><p class="text-sm text-gray-400">Tickets válidos</p><p class="text-2xl font-bold">{{ dashboard.tickets || 0 }}</p></div>
      <div class="rounded-xl border border-slate-700 bg-slate-900 p-4"><p class="text-sm text-gray-400">Efectivo</p><p class="text-2xl font-bold">{{ dinero(dashboard.efectivo) }}</p></div>
      <div class="rounded-xl border border-slate-700 bg-slate-900 p-4"><p class="text-sm text-gray-400">QR</p><p class="text-2xl font-bold">{{ dinero(dashboard.qr) }}</p></div>
      <div class="rounded-xl border border-slate-700 bg-slate-900 p-4"><p class="text-sm text-gray-400">Total del período</p><p class="text-2xl font-bold text-sky-300">{{ dinero(dashboard.total) }}</p></div>
    </section>

    <section v-if="borrador" class="mb-5 rounded-xl border border-sky-700 bg-sky-950/40 p-4">
      <div class="flex flex-wrap justify-between gap-2 mb-3">
        <div><h2 class="font-semibold">Kiosco · actividad en tiempo real</h2><p class="text-sm text-sky-200">{{ borrador.usuario }} · actualizado {{ fechaHora(borrador.actualizadoEn) }}</p></div>
        <strong class="text-sky-200">{{ dinero(borrador.total) }}</strong>
      </div>
      <p v-if="!borrador.items?.length" class="text-sm text-gray-400">El carrito de kiosco está vacío.</p>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-sm"><thead><tr class="text-left text-gray-400"><th class="p-2">Código</th><th class="p-2">Producto</th><th class="p-2">Cant.</th><th class="p-2 text-right">Subtotal</th></tr></thead>
          <tbody><tr v-for="item in borrador.items" :key="item.codigo" class="border-t border-sky-900"><td class="p-2">{{ item.codigo }}</td><td class="p-2">{{ item.nombre }}</td><td class="p-2">{{ item.cantidad }}</td><td class="p-2 text-right">{{ dinero(item.cantidad * item.precio) }}</td></tr></tbody>
        </table>
      </div>
    </section>

    <section class="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
      <div class="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div><h2 class="text-lg font-semibold">Registro de tickets</h2><p class="text-sm text-gray-400">Los anulados permanecen visibles y tachados.</p></div>
        <div class="flex flex-wrap gap-2 items-end">
          <label class="text-xs text-gray-400">Desde<input v-model="desde" type="date" class="mt-1 block rounded bg-slate-800 p-2 text-white" /></label>
          <label class="text-xs text-gray-400">Hasta<input v-model="hasta" type="date" class="mt-1 block rounded bg-slate-800 p-2 text-white" /></label>
          <button @click="cargar" class="rounded-lg bg-blue-600 px-4 py-2">Filtrar</button>
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[850px] text-sm">
          <thead class="bg-slate-800 text-left"><tr><th class="p-3">N.º</th><th class="p-3">Fecha y hora</th><th class="p-3">Usuario</th><th class="p-3">Importe</th><th class="p-3">Fila / cobro</th><th class="p-3">Estado</th><th class="p-3">Detalle / acciones</th></tr></thead>
          <tbody>
            <tr v-for="t in tickets" :key="t.id" :class="t.anulada ? 'border-t border-slate-700 text-gray-500 line-through opacity-60' : 'border-t border-slate-700'">
              <td class="p-3">#{{ t.id }}</td><td class="p-3">{{ fechaHora(t.creada_en) }}</td><td class="p-3">{{ t.usuario }}</td><td class="p-3 font-semibold">{{ dinero(t.total) }}</td>
              <td class="p-3">
                <select :disabled="t.anulada" :value="t.metodo_pago" @change="cambiarMetodo(t, $event.target.value)" class="rounded bg-slate-800 p-2 text-white">
                  <option value="efectivo">Efectivo</option><option value="qr">QR</option>
                </select>
              </td>
              <td class="p-3">{{ t.anulada ? `ANULADO · ${fechaHora(t.anulada_en)}` : 'Válido' }}</td>
              <td class="p-3 no-underline">
                <button @click="ticketDetalle = t" class="mr-2 rounded bg-slate-700 px-3 py-1.5">Ver</button>
                <button v-if="!t.anulada" @click="anular(t)" class="rounded bg-rose-700 px-3 py-1.5 hover:bg-rose-600">Tachar</button>
                <span v-else class="text-xs">Conservado</span>
              </td>
            </tr>
            <tr v-if="!tickets.length"><td colspan="7" class="p-8 text-center text-gray-400">No hay tickets en este período.</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="mt-5 rounded-xl border border-slate-700 bg-slate-900/70 p-4">
      <h2 class="mb-3 text-lg font-semibold">Historial de aperturas y cierres</h2>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[700px] text-sm">
          <thead class="bg-slate-800 text-left"><tr><th class="p-3">Turno</th><th class="p-3">Apertura</th><th class="p-3">Responsable</th><th class="p-3">Cierre</th><th class="p-3">Responsable</th><th class="p-3">Estado</th></tr></thead>
          <tbody>
            <tr v-for="c in turnos" :key="c.id" class="border-t border-slate-700">
              <td class="p-3">#{{ c.id }}</td>
              <td class="p-3">{{ fechaHora(c.apertura_en) }} · {{ dinero(c.monto_apertura) }}</td>
              <td class="p-3">{{ c.abierto_por }}</td>
              <td class="p-3">{{ c.cierre_en ? fechaHora(c.cierre_en) + ' · ' + dinero(c.monto_cierre) : '—' }}</td>
              <td class="p-3">{{ c.cerrado_por || '—' }}</td>
              <td class="p-3">{{ c.estado.toUpperCase() }}</td>
            </tr>
            <tr v-if="!turnos.length"><td colspan="6" class="p-5 text-center text-gray-400">Todavía no hay aperturas ni cierres registrados.</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <div v-if="ticketAAnular" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4" @click.self="ticketAAnular = null">
      <div class="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <h2 class="text-lg font-bold">Confirmar anulación</h2>
        <p class="my-3 text-sm text-gray-300">¿Querés tachar el ticket #{{ ticketAAnular.id }}? Se conservará con su fecha, hora y detalle, pero dejará de contar en los totales.</p>
        <div class="flex justify-end gap-2">
          <button @click="ticketAAnular = null" class="rounded bg-slate-700 px-4 py-2">Cancelar</button>
          <button @click="confirmarAnulacion" :disabled="anulando" class="rounded bg-rose-700 px-4 py-2 disabled:opacity-50">{{ anulando ? 'Procesando…' : 'Sí, tachar ticket' }}</button>
        </div>
      </div>
    </div>

    <div v-if="ticketDetalle" class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" @click.self="ticketDetalle = null">
      <div class="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5">
        <div class="mb-4 flex items-center justify-between gap-3">
          <div><h2 class="text-xl font-bold">Ticket #{{ ticketDetalle.id }}</h2><p class="text-sm text-gray-400">{{ fechaHora(ticketDetalle.creada_en) }} · {{ ticketDetalle.usuario }}</p></div>
          <button @click="ticketDetalle = null" class="rounded bg-slate-700 px-3 py-2">Cerrar</button>
        </div>
        <table class="w-full text-sm">
          <thead class="bg-slate-800 text-left"><tr><th class="p-2">Cant.</th><th class="p-2">Producto</th><th class="p-2">Precio</th><th class="p-2">Subtotal</th></tr></thead>
          <tbody><tr v-for="(item, i) in ticketDetalle.items || []" :key="i" class="border-t border-slate-700"><td class="p-2">{{ item.cantidad }}</td><td class="p-2">{{ item.nombre }}</td><td class="p-2">{{ dinero(item.precio) }}</td><td class="p-2">{{ dinero(item.cantidad * item.precio) }}</td></tr></tbody>
        </table>
        <p class="mt-4 text-right text-lg font-bold">Total: {{ dinero(ticketDetalle.total) }}</p>
        <p class="mt-1 text-right text-sm text-gray-400">Cobro: {{ ticketDetalle.metodo_pago }} · {{ ticketDetalle.anulada ? 'ANULADO' : 'VÁLIDO' }}</p>
      </div>
    </div>
  </main>
</template>
