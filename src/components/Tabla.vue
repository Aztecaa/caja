<script setup>
import { ref, onMounted } from 'vue';
import deleteIcon from '../assets/deleteIcon.svg';
import totalDeleteIcon from '../assets/totalDeleteIcon.svg'

const inputGeneral = ref('');

const transferencias = ref([])
const qrs = ref([])
const debitosMC = ref([])
const debitosVS = ref([])

const sumaTransf = ref(0)
const sumaQR = ref(0)
const sumaDebMc = ref(0)
const sumaDebVS = ref(0)

const showModal = ref(false);

onMounted(() => {
    const storedData = JSON.parse(localStorage.getItem('tablaDatos'));
    if (storedData) {
        transferencias.value = storedData.transferencias || [];
        qrs.value = storedData.qrs || [];
        debitosMC.value = storedData.debitosMC || [];
        debitosVS.value = storedData.debitosVS || [];
        sumar();
    }
});

function guardarEnLocalStorage() {
    localStorage.setItem(
        'tablaDatos',
        JSON.stringify({
            transferencias: transferencias.value,
            qrs: qrs.value,
            debitosMC: debitosMC.value,
            debitosVS: debitosVS.value
        })
    );
}

function agregarDato() {
    const regex = /^(T|Q|M|V)\s+(\d+)$/i;
    const match = inputGeneral.value.match(regex);

    if (match) {
        const tipo = match[1].toUpperCase();
        const monto = Number(match[2]);

        switch (tipo) {
            case 'T':
                transferencias.value.push(monto);
                break;
            case 'Q':
                qrs.value.push(monto);
                break;
            case 'M':
                debitosMC.value.push(monto);
                break;
            case 'V':
                debitosVS.value.push(monto);
                break;
            default:
                console.error('Tipo desconocido:', tipo);
        }
        sumar();
        guardarEnLocalStorage();
    } else {
        console.error('Entrada no válida. Formato: "T 100", "Q 100", "M 100" o "V 100"');
    }
    inputGeneral.value = '';
}

function sumar() {
    sumaTransf.value = transferencias.value.reduce((acc, val) => acc + val, 0);
    sumaQR.value = qrs.value.reduce((acc, val) => acc + val, 0);
    sumaDebMc.value = debitosMC.value.reduce((acc, val) => acc + val, 0);
    sumaDebVS.value = debitosVS.value.reduce((acc, val) => acc + val, 0);
}

function eliminarDato(lista, index) {
    lista.splice(index, 1)
    sumar()
}

function eliminarTodo() {
    transferencias.value = [];
    qrs.value = [];
    debitosMC.value = [];
    debitosVS.value = [];
    sumar();
    localStorage.removeItem('tablaDatos'); // Borra el almacenamiento al eliminar todo
    showModal.value = false; // Cierra el modal
}

function confirmarEliminarTodo() {
    showModal.value = true;
}
</script>

<template>
    <section class="flex justify-center gap-2">
        <button class="absolute top-1 left-1" @click="confirmarEliminarTodo">
            <img :src="totalDeleteIcon" alt="">
        </button>
        <div class="text-center">
            <label class="block" for="inputGeneral">Monto</label>
            <input class="p-1 rounded-md text-black" id="inputGeneral" type="text" v-model="inputGeneral"
                @keyup.enter="agregarDato" placeholder="T,Q,M,V + (monto)" />
        </div>
    </section>

    <div class="flex justify-center mt-5 gap-2 w-full">
        <div class="w-3/4">
            <table class="w-full bg-slate-600">
                <thead>
                    <tr class="grid grid-cols-4">
                        <th class="p-2">Transf</th>
                        <th class="p-2 bg-slate-700">QR</th>
                        <th class="p-2">Debito MC</th>
                        <th class="p-2 bg-slate-700">Debito VS</th>
                    </tr>
                </thead>
                <tbody>
                    <tr class="grid grid-cols-4">
                        <td class="p-2">
                            <div class="flex flex-col gap-1">
                                <div v-for="(valor, index) in transferencias" :key="'t' + index"
                                    class="flex justify-between items-center">
                                    {{ valor }}
                                    <button @click="eliminarDato(transferencias, index)">
                                        <img :src="deleteIcon" alt="Eliminar icono" />
                                    </button>
                                </div>
                            </div>
                        </td>
                        <td class="p-2 bg-slate-700">
                            <div class="flex flex-col gap-1">
                                <div v-for="(valor, index) in qrs" :key="'q' + index"
                                    class="flex justify-between items-center">
                                    {{ valor }}
                                    <button @click="eliminarDato(qrs, index)">
                                        <img :src="deleteIcon" alt="Eliminar icono" />
                                    </button>
                                </div>
                            </div>
                        </td>
                        <td class="p-2">
                            <div class="flex flex-col gap-1">
                                <div v-for="(valor, index) in debitosMC" :key="'dmc' + index"
                                    class="flex justify-between items-center">
                                    {{ valor }}
                                    <button @click="eliminarDato(debitosMC, index)">
                                        <img :src="deleteIcon" alt="Eliminar icono" />
                                    </button>
                                </div>
                            </div>
                        </td>
                        <td class="p-2 bg-slate-700">
                            <div class="flex flex-col gap-1">
                                <div v-for="(valor, index) in debitosVS" :key="'dvs' + index"
                                    class="flex justify-between items-center">
                                    {{ valor }}
                                    <button @click="eliminarDato(debitosVS, index)">
                                        <img :src="deleteIcon" alt="Eliminar icono" />
                                    </button>
                                </div>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <div class="w-1/4">
            <table class="bg-slate-600 w-full">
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
                </tbody>
            </table>
        </div>

        <div v-if="showModal" class="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50">
            <div class="bg-white p-5 rounded-md text-center">
                <p class="text-black">¿Estás seguro de que deseas eliminar todos los datos?</p>
                <div class="mt-4">
                    <button @click="eliminarTodo" class="px-4 py-2 bg-slate-600 hover:bg-slate-700 text-white rounded-md">Confirmar</button>
                    <button @click="showModal = false"
                        class="px-4 py-2 bg-gray-300 text-black rounded-md ml-2">Cancelar</button>
                </div>
            </div>
        </div>
    </div>
</template>
<style></style>
