<script setup>
import { ref, onMounted, watch, computed } from 'vue'
import * as XLSX from 'xlsx'
import Chat from '../components/Chat.vue'

const inputGeneral = ref('')
const provs = ref([])
const transferencias = ref([])
const qrs = ref([])
const debitosMC = ref([])
const debitosVS = ref([])
const ctactes = ref([])

// === MODAL DE CONFIRMACIÓN CON CONTADOR ===
const modal = ref({
    show: false,
    message: '',
    onConfirm: null,
    countdown: 3,
    canConfirm: false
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
    }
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
            provs: provs.value
        })
    )
}

// === OPERACIONES ===
function agregarDato() {
    const regex = /^(T|Q|M|V|CC|P)\s+(\d+)$/i
    const match = inputGeneral.value.match(regex)

    if (match) {
        const tipo = match[1].toUpperCase()
        const monto = Number(match[2])

        switch (tipo) {
            case 'T': transferencias.value.push(monto); break
            case 'Q': qrs.value.push(monto); break
            case 'M': debitosMC.value.push(monto); break
            case 'V': debitosVS.value.push(monto); break
            case 'CC': ctactes.value.push(monto); break
            case 'P': provs.value.push({ monto, nombre: '' }); break
            default: console.error('Tipo desconocido:', tipo)
        }
        guardarEnLocalStorage()
    } else {
        abrirModal('❌ No se cargó el dato')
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
        localStorage.removeItem('tablaDatos')
    })
}

// === EXPORTAR ===
function exportarExcel() {
    const maxLength = Math.max(
        provs.value.length,
        transferencias.value.length,
        qrs.value.length,
        debitosMC.value.length,
        debitosVS.value.length,
        ctactes.value.length
    )

    const hojaDatos = []

    for (let i = 0; i < maxLength; i++) {
        hojaDatos.push({
            'Pago Prov': provs.value[i]?.monto || '',
            Nombre: provs.value[i]?.nombre || '',
            Transf: transferencias.value[i] || '',
            QR: qrs.value[i] || '',
            'Débito MC': debitosMC.value[i] || '',
            'Débito VS': debitosVS.value[i] || '',
            'Cta Cte': ctactes.value[i] || ''
        })
    }

    const ws = XLSX.utils.json_to_sheet(hojaDatos)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Pagos')
    XLSX.writeFile(wb, 'datos_tabla.xlsx')
}

watch([transferencias, qrs, debitosMC, debitosVS, ctactes, provs], guardarEnLocalStorage, { deep: true })
onMounted(cargarDatos)
</script>

<template>
<section class="flex justify-center gap-2">
    <div class="text-center">
        <label class="block" for="inputGeneral">Monto</label>
        <input class="p-1 rounded-md text-black dark:text-white" id="inputGeneral" type="text"
            v-model="inputGeneral" @keyup.enter="agregarDato" placeholder="T,Q,M,V,CC,P + (monto)" />
    </div>
    <button @click="exportarExcel" class="bottom-1 bg-green-600 hover:bg-green-700 text-white self-end px-4 py-2 rounded-md h-8">
        <i class="fa-solid fa-file-excel"></i>
    </button>
    <button class="bottom-1 bg-red-600 hover:bg-red-700 text-white self-end px-4 py-2 rounded-md h-8" @click="confirmarEliminarTodo">
        <i class="fa-solid fa-trash-can"></i>
    </button>
</section>

<div class="flex justify-center mt-5 gap-2 w-full mb-5">
    <!-- TABLA PRINCIPAL -->
    <div class="w-3/4">
        <table class="w-full bg-slate-800">
            <thead>
                <tr class="grid grid-cols-6">
                    <th class="p-2 border-r-2 bg-slate-700 border-[#242424]">Pago Prov</th>
                    <th class="p-2">Transf</th>
                    <th class="p-2 bg-slate-700">QR</th>
                    <th class="p-2">Debito MC</th>
                    <th class="p-2 bg-slate-700">Debito VS</th>
                    <th class="p-2">Cuenta cte</th>
                </tr>
            </thead>
            <tbody>
                <tr class="grid grid-cols-6">
                    <!-- PROVS -->
                    <td class="p-2 border-r-2 bg-slate-700 border-[#242424]">
                        <div class="flex flex-col gap-1">
                            <div v-for="(item, index) in provs" :key="'prov' + index" class="flex flex-col">
                                <div class="flex justify-between items-center">
                                    {{ item.monto }}
                                    <button @click="confirmarEliminarDato(provs, index)">
                                        <i class="fa-solid fa-trash-can"></i>
                                    </button>
                                </div>
                                <input class="w-full p-1 text-black dark:text-white" type="text"
                                    v-model="item.nombre" @input="actualizarNombre(index, item.nombre)" placeholder="Nombre del pago" />
                            </div>
                        </div>
                    </td>

                    <!-- TRANSF -->
                    <td class="p-2">
                        <div v-for="(valor, index) in transferencias" :key="'t' + index" class="flex justify-between items-center">
                            {{ valor }}
                            <button @click="confirmarEliminarDato(transferencias, index)">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </td>

                    <!-- QR -->
                    <td class="p-2 bg-slate-700">
                        <div v-for="(valor, index) in qrs" :key="'q' + index" class="flex justify-between items-center">
                            {{ valor }}
                            <button @click="confirmarEliminarDato(qrs, index)">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </td>

                    <!-- DÉBITO MC -->
                    <td class="p-2">
                        <div v-for="(valor, index) in debitosMC" :key="'dmc' + index" class="flex justify-between items-center">
                            {{ valor }}
                            <button @click="confirmarEliminarDato(debitosMC, index)">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </td>

                    <!-- DÉBITO VS -->
                    <td class="p-2 bg-slate-700">
                        <div v-for="(valor, index) in debitosVS" :key="'dvs' + index" class="flex justify-between items-center">
                            {{ valor }}
                            <button @click="confirmarEliminarDato(debitosVS, index)">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </td>

                    <!-- CTA CTE -->
                    <td class="p-2">
                        <div v-for="(valor, index) in ctactes" :key="'ctactes' + index" class="flex justify-between items-center">
                            {{ valor }}
                            <button @click="confirmarEliminarDato(ctactes, index)">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>

    <!-- TOTALES -->
    <div class="w-max">
        <table class="bg-slate-700 w-full">
            <thead>
                <tr><th class="p-2 text-center">Total</th></tr>
            </thead>
            <tbody>
                <tr><td class="p-2">Transf: {{ sumaTransf }}</td></tr>
                <tr><td class="p-2">QR: {{ sumaQR }}</td></tr>
                <tr><td class="p-2">Deb MC: {{ sumaDebMc }}</td></tr>
                <tr><td class="p-2">Deb VS: {{ sumaDebVS }}</td></tr>
                <tr><td class="p-2">Cta cte: {{ sumaCtactes }}</td></tr>
            </tbody>
        </table>
    </div>
</div>

<!-- MODAL -->
<div v-if="modal.show" class="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50">
    <div class="bg-white p-5 rounded-md text-center max-w-sm">
        <p class="text-black mb-4">{{ modal.message }}</p>
        <div class="flex justify-center gap-4">
            <button
                @click="aceptarModal"
                :disabled="!modal.canConfirm"
                class="px-4 py-2 bg-red-600 text-white rounded-md disabled:opacity-50"
            >
                Confirmar <span v-if="!modal.canConfirm">({{ modal.countdown }})</span>
            </button>
            <button @click="cancelarModal" class="px-4 py-2 bg-gray-400 text-white rounded-md">Cancelar</button>
        </div>
    </div>
</div>

<Chat />
</template>
