<script setup>
import { ref } from 'vue';
import deleteIcon from '../assets/deleteIcon.svg';

const transf = ref(null)
const qr = ref(null)
const debMC = ref(null)
const debVS = ref(null)

const transferencias = ref([])
const qrs = ref([])
const debitosMC = ref([])
const debitosVS = ref([])

const sumaTransf = ref(0)
const sumaQR = ref(0)
const sumaDebMc = ref(0)
const sumaDebVS = ref(0)

function agregarDato() {
    if (transf.value) transferencias.value.push(Number(transf.value));
    if (qr.value) qrs.value.push(Number(qr.value));
    if (debMC.value) debitosMC.value.push(Number(debMC.value));
    if (debVS.value) debitosVS.value.push(Number(debVS.value));

    transf.value = qr.value = debMC.value = debVS.value = null;

    sumar()
}

function eliminarDato(columna, index) {
    if (!Array.isArray(columna.value)) {
        console.error('Columna no es un array válido:', columna.value);
        return;
    }

    columna.value.splice(index, 1);

    sumar();
}

function sumar() {
    sumaTransf.value = transferencias.value.reduce((acc, val) => acc + val, 0);
    sumaQR.value = qrs.value.reduce((acc, val) => acc + val, 0);
    sumaDebMc.value = debitosMC.value.reduce((acc, val) => acc + val, 0);
    sumaDebVS.value = debitosVS.value.reduce((acc, val) => acc + val, 0);
}

</script>

<template>
    <section class="flex justify-center gap-2">
        <div class="text-center">
            <label class="block" for="t">Transf</label>
            <input id="t" type="number" v-model="transf" @keyup.enter="agregarDato" />
        </div>
        <div class="text-center">
            <label class="block" for="qr">QR</label>
            <input id="qr" type="number" v-model="qr" @keyup.enter="agregarDato" />
        </div>
        <div class="text-center">
            <label class="block" for="debMC">Debito MC</label>
            <input id="debMc" type="number" v-model="debMC" @keyup.enter="agregarDato" />
        </div>
        <div class="text-center">
            <label class="block" for="debVS">Debito VS</label>
            <input id="debVS" type="number" v-model="debVS" @keyup.enter="agregarDato" />
        </div>
    </section>

    <div class="flex justify-center mt-5 gap-2">
        <table class="bg-slate-600">
            <thead>
                <tr>
                    <th>Transf</th>
                    <th>QR</th>
                    <th>Debito MC</th>
                    <th>Debito VS</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>
                        <div class="flex flex-col items-start">
                            <div class="flex justify-between w-full" v-for="(valor, index) in transferencias"
                                :key="'t' + index">
                                {{ valor }}
                                <button @click="eliminarDato(transferencias, index)">
                                    <img :src="deleteIcon" alt="Eliminar icono" />
                                </button>
                            </div>
                        </div>
                    </td>
                    <td>
                        <div class="flex flex-col items-start">
                            <div class="flex items-center justify-between flex-grow" v-for="(valor, index) in qrs"
                                :key="'q' + index">
                                {{ valor }}
                                <button @click="eliminarDato(qrs, index)">
                                    <img :src="deleteIcon" alt="Eliminar icono" />
                                </button>
                            </div>
                        </div>
                    </td>
                    <td>
                        <div class="flex flex-col items-start">
                            <div class="flex items-center justify-between" v-for="(valor, index) in debitosMC"
                                :key="'dmc' + index">
                                {{ valor }}
                                <button @click="eliminarDato(debitosMC, index)">
                                    <img :src="deleteIcon" alt="Eliminar icono" />
                                </button>
                            </div>
                        </div>
                    </td>
                    <td>
                        <div class="flex flex-col items-start">
                            <div class="flex items-center justify-between" v-for="(valor, index) in debitosVS"
                                :key="'dvs' + index">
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

        <table class="bg-slate-600 flex flex-col px-2 w-2/12">
            <thead class="self-center">
                <th>Total</th>
            </thead>
            <tbody>
                <tr class="flex flex-col text-left">
                    <td>Transf: {{ sumaTransf }}</td>
                    <td>QR: {{ sumaQR }}</td>
                    <td>Deb MC: {{ sumaDebMc }}</td>
                    <td>Deb VS: {{ sumaDebVS }}</td>
                </tr>
            </tbody>
        </table>
    </div>
</template>
<style></style>
