<script setup>
import { ref, onMounted, watch, computed, nextTick } from 'vue'
import { useUserStore } from '../stores/user.js'
import { io } from "socket.io-client";
import Chat from '../components/Chat.vue'
import * as XLSX from 'xlsx'
import { VITE_API_URL } from "../config.js";

console.log("Conectando a Socket.IO en:", VITE_API_URL)
const socket = io(VITE_API_URL, {
    transports: ["websocket", "polling"],
    withCredentials: true,
})

const inputGeneral = ref('')
const provs = ref([])
const transferencias = ref([])
const qrs = ref([])
const debitosMC = ref([])
const debitosVS = ref([])
const ctactes = ref([])

const refsColumnas = {
    provs: ref(null),
    transferencias: ref(null),
    qrs: ref(null),
    debitosMC: ref(null),
    debitosVS: ref(null),
    ctactes: ref(null)
}

const loadingExcel = ref(false)
const toastMessage = ref('')
const showToast = ref(false)

// === MODAL DE CONFIRMACIÓN CON CONTADOR ===
const modal = ref({
    show: false,
    message: '',
    onConfirm: null,
    countdown: 3,
    canConfirm: false
})

const postnets = ref([
    { nombre: "Parodi", total: 0, numero: '', utilizado: false, limite: 0, alertado: false },
    { nombre: "Redolfi", total: 0, numero: '', utilizado: false, limite: 0, alertado: false },
    { nombre: "Mercado Pago", total: 0, numero: '', utilizado: false, limite: 0, alertado: false }
])
const postnetSeleccionado = ref("Parodi")

// UI-local bindings para número / límite / usado (sin romper la referencia a postnets)
const limitePostnet = ref(0)
const utilizadoPostnet = ref(false)

const currentPostnet = computed(() => postnets.value.find(p => p.nombre === postnetSeleccionado.value) || postnets.value[0])

function registrarEnPostnet(monto) {
    const postnet = postnets.value.find(p => p.nombre === postnetSeleccionado.value)
    if (!postnet) return

    postnet.total += monto
    const limite = Number(postnet.limite || limitePostnet.value) || 0

    // 🟩 Solo aplicamos la verificación si hay un límite válido
    if (limite > 0) {
        if (postnet.ultimoAviso === undefined) {
            postnet.ultimoAviso = 0
        }

        // 🧩 Si supera el límite, avisamos cada cierto salto
        if (postnet.total >= limite) {
            const diferencia = postnet.total - postnet.ultimoAviso
            const saltoMinimo = 200 // cada cuánto se vuelve a alertar

            if (postnet.ultimoAviso === 0 || diferencia >= saltoMinimo) {
                postnet.ultimoAviso = postnet.total

                const userStore = useUserStore()
                socket.emit('alertaPostnet', {
                    postnet: postnet.nombre,
                    total: postnet.total,
                    limite,
                    user: userStore.userName || ''
                })

                toastMessage.value = `${postnet.nombre} superó el límite (${postnet.total} / ${limite})`
                showToast.value = true
                setTimeout(() => (showToast.value = false), 5000)
            }
        } else {
            // 🔄 Si vuelve por debajo del límite, reiniciamos el aviso
            postnet.ultimoAviso = 0
        }
    }

    guardarEnLocalStorage()
}

const totalPostnetSeleccionado = computed(() => {
    const postnet = postnets.value.find(p => p.nombre === postnetSeleccionado.value)
    return postnet ? postnet.total : 0
})

let timer = null

function abrirModal(message, action = null) {
    modal.value = {
        show: true,
        message,
        onConfirm: action,
        countdown: 3,
        canConfirm: false
    }

    timer = setInterval(() => {
        modal.value.countdown -= 1
        if (modal.value.countdown <= 0) {
            modal.value.canConfirm = true
            clearInterval(timer)
        }
    }, 1000)
}

function cancelarModal() {
    modal.value.show = false
    clearInterval(timer)
}

function aceptarModal() {
    if (!modal.value.canConfirm) return
    if (modal.value.onConfirm) modal.value.onConfirm()
    modal.value.show = false
    clearInterval(timer)
}

// === SUMAS ===
const sumaTransf = computed(() => transferencias.value.reduce((acc, val) => acc + val, 0))
const sumaQR = computed(() => qrs.value.reduce((acc, val) => acc + val, 0))
const sumaDebMc = computed(() => debitosMC.value.reduce((acc, val) => acc + val, 0))
const sumaDebVS = computed(() => debitosVS.value.reduce((acc, val) => acc + val, 0))
const sumaCtactes = computed(() => ctactes.value.reduce((acc, val) => acc + val, 0))

// === STORAGE ===
function cargarDatos() {
    const storedData = JSON.parse(localStorage.getItem('tablaDatos'))
    if (storedData) {
        transferencias.value = storedData.transferencias || []
        qrs.value = storedData.qrs || []
        debitosMC.value = storedData.debitosMC || []
        debitosVS.value = storedData.debitosVS || []
        ctactes.value = storedData.ctactes || []
        provs.value = (storedData.provs || []).map(prov => ({
            monto: prov.monto || 0,
            nombre: prov.nombre || ''
        }))
        postnets.value = (storedData.postnets || postnets.value).map(p => ({
            nombre: p.nombre || '',
            total: p.total || 0,
            numero: p.numero || '',
            utilizado: p.utilizado || false,
            limite: p.limite || 0,
            alertado: p.alertado || false
        }))
    }

    const storedPostnetEnUso = JSON.parse(localStorage.getItem('postnetEnUso'))
    if (storedPostnetEnUso) {
        const p = postnets.value.find(pp => pp.nombre === storedPostnetEnUso.nombre)
        if (p) {
            postnetSeleccionado.value = p.nombre
            // preferimos el valor guardado en el objeto postnet; si no existe usamos el storedPostnetEnUso.limite
            limitePostnet.value = Number(p.limite) || Number(storedPostnetEnUso.limite) || 0
            utilizadoPostnet.value = !!p.utilizado
        }
    }
}

function scrollToBottom(refElemento) {
    if (!refElemento?.value) return
    nextTick(() => {
        const el = refElemento.value
        el.scrollTop = el.scrollHeight
    })
}

function guardarEnLocalStorage() {
    localStorage.setItem(
        'tablaDatos',
        JSON.stringify({
            transferencias: transferencias.value,
            qrs: qrs.value,
            debitosMC: debitosMC.value,
            debitosVS: debitosVS.value,
            ctactes: ctactes.value,
            provs: provs.value,
            postnets: postnets.value
        })
    )
}

function guardarPostnetEnUso() {
    const p = postnets.value.find(p => p.nombre === postnetSeleccionado.value)
    if (!p) {
        localStorage.removeItem('postnetEnUso')
        return
    }
    localStorage.setItem('postnetEnUso', JSON.stringify({
        nombre: p.nombre || '',
        limite: Number(p.limite || limitePostnet.value) || 0
    }))
}

// === OPERACIONES ===
function agregarDato() {
    const regex = /^(T|Q|M|V|CC|P)\s+(\d+)$/i
    const match = inputGeneral.value.match(regex)

    if (match) {
        const tipo = match[1].toUpperCase()
        const monto = Number(match[2])

        switch (tipo) {
            case 'T': transferencias.value.push(monto), scrollToBottom(refsColumnas.transferencias); break
            case 'Q': qrs.value.push(monto); registrarEnPostnet(monto), scrollToBottom(refsColumnas.qrs); break
            case 'M': debitosMC.value.push(monto); registrarEnPostnet(monto), scrollToBottom(refsColumnas.debitosMC); break
            case 'V': debitosVS.value.push(monto); registrarEnPostnet(monto), scrollToBottom(refsColumnas.debitosVS); break
            case 'CC': ctactes.value.push(monto), scrollToBottom(refsColumnas.ctactes); break
            case 'P': provs.value.push({ monto, nombre: '' }), scrollToBottom(refsColumnas.provs); break
            default: console.error('Tipo desconocido:', tipo)
        }
        guardarEnLocalStorage()
    } else {
        abrirModal('No se cargó el dato')
    }
    inputGeneral.value = ''
}

function actualizarNombre(index, nuevoNombre) {
    provs.value[index].nombre = nuevoNombre
    guardarEnLocalStorage()
}

// === ELIMINAR CON MODAL ===
function confirmarEliminarDato(lista, index) {
    abrirModal(
        `¿Seguro que quieres eliminar este item? "${lista[index].monto || lista[index]}"`,
        () => {
            lista.splice(index, 1)
            guardarEnLocalStorage()
        }
    )
}

function confirmarEliminarTodo() {
    abrirModal('⚠️ ¿Seguro que queres borrar todo?', () => {
        transferencias.value = []
        qrs.value = []
        debitosMC.value = []
        debitosVS.value = []
        ctactes.value = []
        provs.value = []
        postnets.value = postnets.value.map(p => ({ ...p, total: 0, numero: '', utilizado: false, limite: 0, alertado: false }))
        localStorage.removeItem('tablaDatos')
        localStorage.removeItem('postnetEnUso')
    })
}


// === EXPORTAR EXCEL === (sin cambios funcionales, solo se conserva)
async function exportarExcel() {
    loadingExcel.value = true;
    try {
        const maxLength = Math.max(
            provs.value.length,
            transferencias.value.length,
            qrs.value.length,
            debitosMC.value.length,
            debitosVS.value.length,
            ctactes.value.length
        );

        const hojaDatos = [];
        for (let i = 0; i < maxLength; i++) {
            hojaDatos.push({
                'Pago Prov': provs.value[i]?.monto || '',
                Nombre: provs.value[i]?.nombre || '',
                Transf: transferencias.value[i] || '',
                QR: qrs.value[i] || '',
                'Débito MC': debitosMC.value[i] || '',
                'Débito VS': debitosVS.value[i] || '',
                'Cta Cte': ctactes.value[i] || ''
            });
        }

        const userStore = useUserStore();
        const user = userStore.userName;
        const fecha = new Date().toISOString().split('T')[0];

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(hojaDatos);
        XLSX.utils.book_append_sheet(wb, ws, 'Pagos');

        const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        const file = new File([excelBuffer], `${user}_${fecha}.xlsx`, {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        });

        const formData = new FormData();
        formData.append('file', file, `${user}_${fecha}.xlsx`);
        formData.append('user', user);
        formData.append('fecha', fecha);

        XLSX.writeFile(wb, `${user}_${fecha}.xlsx`);

        const res = await fetch(`${VITE_API_URL}/report`, {
            method: 'POST',
            body: formData
        });

        const data = await res.json();
        console.log("Status:", res.status, "Data recibida:", data);
        if (!res.ok) throw new Error(data.error || 'Error al enviar el correo');

        toastMessage.value = 'Correo enviado con éxito';
        showToast.value = true;
        setTimeout(() => showToast.value = false, 3000);

    } catch (err) {
        console.error("Error exportando Excel:", err);
        toastMessage.value = 'Error al enviar el correo';
        showToast.value = true;
        setTimeout(() => showToast.value = false, 3000);
    } finally {
        loadingExcel.value = false;
    }
}

// === WATCHERS ===
watch([transferencias, qrs, debitosMC, debitosVS, ctactes, provs, postnets], guardarEnLocalStorage, { deep: true })

watch(postnetSeleccionado, (nuevo) => {
    const p = postnets.value.find(p => p.nombre === nuevo)
    if (p) {
        p.total = 0
        p.alertado = false
        p.ultimoAviso = 0 // 🔁 reset aviso
        limitePostnet.value = Number(p.limite) || 0
    } else {
        limitePostnet.value = 0
    }

    guardarPostnetEnUso()
    guardarEnLocalStorage()
})

watch(limitePostnet, (nuevo) => {
    const p = postnets.value.find(p => p.nombre === postnetSeleccionado.value)
    if (p) {
        p.limite = nuevo
        p.ultimoAviso = 0 // 🔁 reset al cambiar el límite
        guardarEnLocalStorage()
    }
})

watch(postnets, () => {
    const p = postnets.value.find(p => p.nombre === postnetSeleccionado.value)
    if (p && p.total === 0) {
        localStorage.removeItem('postnetEnUso')
    }
}, { deep: true })

onMounted(() => {
    cargarDatos();

    // estado inicial
    socket.on("ticketsEstado", ({ pagos }) => {
        transferencias.value = pagos.transferencia || [];
        qrs.value = pagos.qr || [];
        debitosMC.value = pagos.debitoMC || [];
        debitosVS.value = pagos.debitoVS || [];
        ctactes.value = pagos.ctacte || [];
    });

    // cada ticket nuevo
    socket.on("ticketRegistrado", ({ ticket }) => {
        switch (ticket.metodoPago) {
            case "transferencia":
                transferencias.value.push(ticket.total);
                scrollToBottom(refsColumnas.transferencias);
                break;
            case "qr":
                qrs.value.push(ticket.total);
                registrarEnPostnet(ticket.total);
                scrollToBottom(refsColumnas.qrs);
                break;
            case "debitomc":
                debitosMC.value.push(ticket.total);
                registrarEnPostnet(ticket.total);
                scrollToBottom(refsColumnas.debitosMC);
                break;
            case "debitovs":
                debitosVS.value.push(ticket.total);
                registrarEnPostnet(ticket.total);
                scrollToBottom(refsColumnas.debitosVS);
                break;
            case "ctacte":
                ctactes.value.push(ticket.total);
                scrollToBottom(refsColumnas.ctactes);
                break;
        }
        guardarEnLocalStorage();
    });
});
</script>

<template>
    <section class="flex justify-center">
        <div class="flex gap-2">
            <div class="text-center">
                <label class="block" for="inputGeneral">Monto</label>
                <input class="p-1 rounded-md text-black dark:text-white" id="inputGeneral" type="text"
                    v-model="inputGeneral" @keyup.enter="agregarDato" placeholder="T,Q,M,V,CC,P + (monto)" />
            </div>
            <button @click="exportarExcel"
                class="bottom-1 bg-green-600 hover:bg-green-700 text-white self-end px-4 py-2 rounded-md h-8 flex items-center justify-center gap-2"
                :disabled="loadingExcel">
                <span v-if="!loadingExcel"><i class="fa-solid fa-file-excel"></i></span>
                <span v-else class="flex items-center gap-2">
                    <svg class="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none"
                        viewBox="0 0 24 24">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4">
                        </circle>
                        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                    </svg>
                </span>
            </button>
            <button class="bottom-1 bg-jonasred1 hover:bg-jonasred2 text-white self-end px-4 py-2 rounded-md h-8"
                @click="confirmarEliminarTodo">
                <i class="fa-solid fa-trash-can"></i>
            </button>
        </div>
    </section>

    <!-- rest of template unchanged (tabla, totales, modal, chat) -->

    <div class="flex justify-center mt-5 gap-5 w-11/12 mb-5">
        <!-- TABLA PRINCIPAL -->
        <div class="w-9/12 max-h-screen overflow-y-auto">
            <table class="w-full table-fixed bg-black border-collapse">
                <thead>
                    <tr class="grid grid-cols-6 text-sm">
                        <th class="p-2 border-r-2 bg-tablecolor2 border-[#242424]">Pago Prov</th>
                        <th class="p-2">Transf</th>
                        <th class="p-2 bg-tablecolor2">QR</th>
                        <th class="p-2">Debito MC</th>
                        <th class="p-2 bg-tablecolor2">Debito VS</th>
                        <th class="p-2">Cuenta cte</th>
                    </tr>
                </thead>
                <tbody>
                    <tr class="grid grid-cols-6 text-sm">
                        <!-- PROVS -->
                        <td :ref="refsColumnas.provs"
                            class="p-2 border-r-2 bg-tablecolor2 border-[#242424] break-words max-h-[calc(100vh-200px)] overflow-y-auto">
                            <div class="flex flex-col gap-1">
                                <div v-for="(item, index) in provs" :key="'prov' + index" class="flex flex-col min-w-0">
                                    <div class="flex justify-between items-center gap-2">
                                        <span class="break-all truncate">{{ item.monto }}</span>
                                        <button class="shrink-0 hover:text-jonasred2"
                                            @click="confirmarEliminarDato(provs, index)">
                                            <i class="fa-solid fa-trash-can"></i>
                                        </button>
                                    </div>
                                    <input class="w-full p-1 text-black dark:text-white break-words" type="text"
                                        v-model="item.nombre" @input="actualizarNombre(index, item.nombre)"
                                        placeholder="Nombre del pago" />
                                </div>
                            </div>
                        </td>

                        <!-- TRANSF -->
                        <td :ref="refsColumnas.transferencias"
                            class="p-2 break-words max-h-[calc(100vh-200px)] overflow-y-auto">
                            <div v-for="(valor, index) in transferencias" :key="'t' + index"
                                class="flex justify-between items-center gap-2 min-w-0">
                                <span class="break-all truncate">{{ valor }}</span>
                                <button class="shrink-0 hover:text-jonasred2"
                                    @click="confirmarEliminarDato(transferencias, index)">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            </div>
                        </td>

                        <!-- QR -->
                        <td :ref="refsColumnas.qrs"
                            class="p-2 bg-tablecolor2 break-words max-h-[calc(100vh-200px)] overflow-y-auto">
                            <div v-for="(valor, index) in qrs" :key="'q' + index"
                                class="flex justify-between items-center gap-2 min-w-0">
                                <span class="break-all truncate">{{ valor }}</span>
                                <button class="shrink-0 hover:text-jonasred2"
                                    @click="confirmarEliminarDato(qrs, index)">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            </div>
                        </td>

                        <!-- DÉBITO MC -->
                        <td :ref="refsColumnas.debitosMC"
                            class="p-2 break-words max-h-[calc(100vh-200px)] overflow-y-auto">
                            <div v-for="(valor, index) in debitosMC" :key="'dmc' + index"
                                class="flex justify-between items-center gap-2 min-w-0">
                                <span class="break-all truncate">{{ valor }}</span>
                                <button class="shrink-0 hover:text-jonasred2"
                                    @click="confirmarEliminarDato(debitosMC, index)">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            </div>
                        </td>

                        <!-- DÉBITO VS -->
                        <td :ref="refsColumnas.debitosVS"
                            class="p-2 bg-tablecolor2 break-words max-h-[calc(100vh-200px)] overflow-y-auto">
                            <div v-for="(valor, index) in debitosVS" :key="'dvs' + index"
                                class="flex justify-between items-center gap-2 min-w-0">
                                <span class="break-all truncate">{{ valor }}</span>
                                <button class="shrink-0 hover:text-jonasred2"
                                    @click="confirmarEliminarDato(debitosVS, index)">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            </div>
                        </td>

                        <!-- CTA CTE -->
                        <td :ref="refsColumnas.ctactes"
                            class="p-2 break-words max-h-[calc(100vh-200px)] overflow-y-auto">
                            <div v-for="(valor, index) in ctactes" :key="'ctactes' + index"
                                class="flex justify-between items-center gap-2 min-w-0">
                                <span class="break-all truncate">{{ valor }}</span>
                                <button class="shrink-0 hover:text-jonasred2"
                                    @click="confirmarEliminarDato(ctactes, index)">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <!-- TOTALES -->
        <div class="w-2/12">
            <table class="bg-tablecolor2 w-full">
                <thead>
                    <tr>
                        <th class="p-2 text-center">Total</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td class="p-2">Transf: {{ sumaTransf }}</td>
                    </tr>
                    <tr>
                        <td class="p-2">QR: {{ sumaQR }}</td>
                    </tr>
                    <tr>
                        <td class="p-2">Deb MC: {{ sumaDebMc }}</td>
                    </tr>
                    <tr>
                        <td class="p-2">Deb VS: {{ sumaDebVS }}</td>
                    </tr>
                    <tr>
                        <td class="p-2">Cta cte: {{ sumaCtactes }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>


    <!-- MODAL -->
    <div v-if="modal.show" class="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50">
        <div class="bg-white p-5 rounded-md text-center max-w-sm">
            <p class="text-black mb-4">{{ modal.message }}</p>
            <div class="flex justify-center gap-4">
                <button @click="aceptarModal" :disabled="!modal.canConfirm"
                    class="px-4 py-2 bg-red-600 text-white rounded-md disabled:opacity-50">
                    Confirmar <span v-if="!modal.canConfirm">({{ modal.countdown }})</span>
                </button>
                <button @click="cancelarModal" class="px-4 py-2 bg-gray-400 text-white rounded-md">Cancelar</button>
            </div>
        </div>
    </div>
    <transition name="fade">
        <div v-show="showToast"
            class="fixed top-5 right-5 bg-green-600 text-white px-4 py-2 rounded-md shadow-lg z-50 transition-opacity duration-500">
            {{ toastMessage }}
        </div>
    </transition>

    <section class="fixed bottom-4 left-4 z-50 gap-2 text-white">
        <div class="flex">
            <div class="relative ml-2 self-center">
                <select v-model="postnetSeleccionado" class="rounded-md bg-transparent focus:bg-jonasblue3">
                    <option value="">Seleccione un postnet</option>
                    <option v-for="p in postnets" :key="p.nombre" :value="p.nombre">
                        {{ p.nombre }}
                    </option>
                </select>
                <span class="text-center text-sm ml-2">Total: {{ totalPostnetSeleccionado }}</span>
            </div>
            <div class="relative ml-2 self-center" v-if="postnetSeleccionado">
                <label for="limitePostnet" class="text-center text-sm">Límite:</label>
                <input id="limitePostnet" type="number" v-model.number="limitePostnet" placeholder="Ej: 5000"
                    class="p-1 rounded-md bg-transparent w-16 ml-1" />
            </div>
        </div>
    </section>
    <Chat />
</template>
