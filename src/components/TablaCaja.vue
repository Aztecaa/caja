<script setup>
import { ref, computed } from "vue";

const props = defineProps({
    tickets: { type: Array, required: true },
    eliminarTicket: { type: Function, required: true },
    limpiarTickets: { type: Function, required: true }
});

const ticketSeleccionado = ref(null);

// Clasificar tickets por método de pago (tickets completos)
const transferencias = computed(() =>
    props.tickets.filter(t => t.metodoPago === "transferencia")
);
const qrs = computed(() =>
    props.tickets.filter(t => t.metodoPago === "qr")
);
const debitosMC = computed(() =>
    props.tickets.filter(t => t.metodoPago === "debitomc")
);
const debitosVS = computed(() =>
    props.tickets.filter(t => t.metodoPago === "debitovs")
);
const ctactes = computed(() =>
    props.tickets.filter(t => t.metodoPago === "ctacte")
);

// Totales
const sumaTransf = computed(() =>
    transferencias.value.reduce((acc, t) => acc + t.total, 0).toFixed(2)
);
const sumaQR = computed(() =>
    qrs.value.reduce((acc, t) => acc + t.total, 0).toFixed(2)
);
const sumaDebMc = computed(() =>
    debitosMC.value.reduce((acc, t) => acc + t.total, 0).toFixed(2)
);
const sumaDebVS = computed(() =>
    debitosVS.value.reduce((acc, t) => acc + t.total, 0).toFixed(2)
);
const sumaCtactes = computed(() =>
    ctactes.value.reduce((acc, t) => acc + t.total, 0).toFixed(2)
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
    <div class="flex justify-center mt-5 gap-5 w-11/12 mb-5">
        <!-- TABLA PRINCIPAL -->
        <div class="w-10/12 max-h-screen overflow-y-auto">
            <table class="w-full table-fixed bg-black border-collapse">
                <thead>
                    <tr class="grid grid-cols-5 text-sm">
                        <th class="p-2">Transf</th>
                        <th class="p-2 bg-tablecolor2">QR</th>
                        <th class="p-2">Débito MC</th>
                        <th class="p-2 bg-tablecolor2">Débito VS</th>
                        <th class="p-2">Cuenta Cte</th>
                    </tr>
                </thead>
                <tbody>
                    <tr class="grid grid-cols-5 text-2xl">
                        <!-- TRANSF -->
                        <td class="p-2 break-words max-h-[calc(100vh-200px)] overflow-y-auto">
                            <div v-for="t in transferencias" :key="t.id"
                                class="flex justify-between items-center gap-2 min-w-0">
                                <button class="text-left flex-1 hover:underline" @click="abrirDetalle(t)">
                                    ${{ t.total.toFixed(2) }}
                                </button>
                                <button class="shrink-0 hover:text-jonasred2" @click="props.eliminarTicket(t.id)">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            </div>
                        </td>

                        <!-- QR -->
                        <td class="p-2 bg-tablecolor2 break-words max-h-[calc(100vh-200px)] overflow-y-auto">
                            <div v-for="t in qrs" :key="t.id" class="flex justify-between items-center gap-2 min-w-0">
                                <button class="text-left flex-1 hover:underline" @click="abrirDetalle(t)">
                                    ${{ t.total.toFixed(2) }}
                                </button>
                                <button class="shrink-0 hover:text-jonasred2" @click="props.eliminarTicket(t.id)">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            </div>
                        </td>

                        <!-- DÉBITO MC -->
                        <td class="p-2 break-words max-h-[calc(100vh-200px)] overflow-y-auto">
                            <div v-for="t in debitosMC" :key="t.id"
                                class="flex justify-between items-center gap-2 min-w-0">
                                <button class="text-left flex-1 hover:underline" @click="abrirDetalle(t)">
                                    ${{ t.total.toFixed(2) }}
                                </button>
                                <button class="shrink-0 hover:text-jonasred2" @click="props.eliminarTicket(t.id)">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            </div>
                        </td>

                        <!-- DÉBITO VS -->
                        <td class="p-2 bg-tablecolor2 break-words max-h-[calc(100vh-200px)] overflow-y-auto">
                            <div v-for="t in debitosVS" :key="t.id"
                                class="flex justify-between items-center gap-2 min-w-0">
                                <button class="text-left flex-1 hover:underline" @click="abrirDetalle(t)">
                                    ${{ t.total.toFixed(2) }}
                                </button>
                                <button class="shrink-0 hover:text-jonasred2" @click="props.eliminarTicket(t.id)">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            </div>
                        </td>

                        <!-- CTA CTE -->
                        <td class="p-2 break-words max-h-[calc(100vh-200px)] overflow-y-auto">
                            <div v-for="t in ctactes" :key="t.id"
                                class="flex justify-between items-center gap-2 min-w-0">
                                <button class="text-left flex-1 hover:underline" @click="abrirDetalle(t)">
                                    ${{ t.total.toFixed(2) }}
                                </button>
                                <button class="shrink-0 hover:text-jonasred2" @click="props.eliminarTicket(t.id)">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <!-- MODAL DETALLE -->
        <div v-if="ticketSeleccionado"
            class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div class="bg-slate-600 rounded-lg shadow-lg w-10/12 max-w-3xl p-6 relative">
                <button @click="cerrarDetalle" class="absolute top-2 right-2 hover:text-red-600">✖</button>
                <h3 class="text-lg font-semibold mb-4">🧾 Detalle Ticket #{{ ticketSeleccionado.id }}</h3>

                <table class="w-full border-collapse border">
                    <thead class="bg-slate-800">
                        <tr>
                            <th class="border p-2 text-center w-1/12">Cantidad</th>
                            <th class="border p-2">Producto</th>
                            <th class="border p-2">Precio</th>
                            <th class="border p-2">Subtotal</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in ticketSeleccionado.items" :key="item.codigo">
                            <td class="border p-2 text-center w-1/12">{{ item.cantidad }}</td>
                            <td class="border p-2">{{ item.nombre }}</td>
                            <td class="border p-2">${{ item.precio.toFixed(2) }}</td>
                            <td class="border p-2">${{ (item.precio * item.cantidad).toFixed(2) }}</td>
                        </tr>
                    </tbody>
                    <tfoot class="bg-slate-600 font-semibold">
                        <tr>
                            <td colspan="3" class="border p-2 text-right">Total:</td>
                            <td class="border p-2">${{ ticketSeleccionado.total.toFixed(2) }}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>

        <!-- TOTALES -->
        <div>
            <table class="bg-tablecolor2 w-full">
                <thead>
                    <tr>
                        <th class="p-2 text-center">Total</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td class="p-2">Transf: ${{ sumaTransf }}</td>
                    </tr>
                    <tr>
                        <td class="p-2">QR: ${{ sumaQR }}</td>
                    </tr>
                    <tr>
                        <td class="p-2">Deb MC: ${{ sumaDebMc }}</td>
                    </tr>
                    <tr>
                        <td class="p-2">Deb VS: ${{ sumaDebVS }}</td>
                    </tr>
                    <tr>
                        <td class="p-2">Cta cte: ${{ sumaCtactes }}</td>
                    </tr>
                </tbody>
            </table>

            <div class="mt-4 flex justify-center">
                <button @click="props.limpiarTickets" class="px-4 py-2 bg-red-700 text-white rounded">
                    🧹 Borrar todo
                </button>
            </div>
        </div>
    </div>
</template>
