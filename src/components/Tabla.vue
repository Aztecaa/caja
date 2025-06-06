<script setup>
import { ref, onMounted, watch, computed } from "vue";
import deleteIcon from "../assets/deleteIcon.svg";
import * as XLSX from "xlsx";

const now = new Date();
const day = String(now.getDate()).padStart(2, '0');
const month = String(now.getMonth() + 1).padStart(2, '0'); // Meses comienzan en 0
const year = String(now.getFullYear()).slice(-2); // Solo los dos últimos dígitos

const hour = now.getHours();
const minutes = now.getMinutes();

const letra = (hour < 15 || (hour === 15 && minutes < 30)) ? 'M' : 'T';
const fileName = `${day}-${month}-${year}${letra}.xlsx`;

const inputGeneral = ref("");

const provs = ref([]);
const transferencias = ref([]);
const qrs = ref([]);
const debitosMC = ref([]);
const debitosVS = ref([]);
const ctactes = ref([]);

const listasPorTipo = {
  T: transferencias,
  Q: qrs,
  M: debitosMC,
  V: debitosVS,
  CC: ctactes,
};

const showModal = ref(false);
const ErrorMessage = ref(false)
const errorVisible = ref(false);

const sumaTransf = crearSuma(transferencias);
const sumaQR = crearSuma(qrs);
const sumaDebMc = crearSuma(debitosMC);
const sumaDebVS = crearSuma(debitosVS);
const sumaCtactes = crearSuma(ctactes);

//Nueva funcion de sumas
function crearSuma(lista) {
  return computed(() => lista.value.reduce((acc, val) => acc + val, 0));
}

// NUEVO: función para exportar datos a Excel
function exportarAExcel() {
  const data = [
    ["Nombre Proveedor", "Monto", "Transferencias", "QR", "Débito MC", "Débito VS", "Cuenta Cte"],
  ];

  const maxLength = Math.max(
    provs.value.length,
    transferencias.value.length,
    qrs.value.length,
    debitosMC.value.length,
    debitosVS.value.length,
    ctactes.value.length
  );

  for (let i = 0; i < maxLength; i++) {
    data.push([
      provs.value[i]?.nombre || "",
      provs.value[i]?.monto || "",
      transferencias.value[i] || "",
      qrs.value[i] || "",
      debitosMC.value[i] || "",
      debitosVS.value[i] || "",
      ctactes.value[i] || "",
    ]);
  }

  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Tabla");
  XLSX.writeFile(wb, fileName);
}

// CARGAR DATOS DE LOCALSTORAGE
function cargarDatos() {
  const storedData = JSON.parse(localStorage.getItem("tablaDatos"));
  if (storedData) {
    transferencias.value = storedData.transferencias || [];
    qrs.value = storedData.qrs || [];
    debitosMC.value = storedData.debitosMC || [];
    debitosVS.value = storedData.debitosVS || [];
    ctactes.value = storedData.ctactes || [];
    provs.value = (storedData.provs || []).map((prov) => ({
      monto: prov.monto || 0,
      nombre: prov.nombre || "",
    }));
  }
}

// GUARDAR DATOS EN LOCALSTORAGE
function guardarEnLocalStorage() {
  localStorage.setItem(
    "tablaDatos",
    JSON.stringify({
      transferencias: transferencias.value,
      qrs: qrs.value,
      debitosMC: debitosMC.value,
      debitosVS: debitosVS.value,
      ctactes: ctactes.value,
      provs: provs.value,
    })
  );
}

// AGREGAR DATO
function agregarDato() {
  const regex = /^(T|Q|M|V|CC|P)\s+(\d+)$/i;
  const match = inputGeneral.value.match(regex);

  if (!match) {
    ErrorMessage.value = true;
    errorVisible.value = true;

    setTimeout(() => {
      errorVisible.value = false;
    }, 2000);

    setTimeout(() => {
      ErrorMessage.value = false;
    }, 3000);
    inputGeneral.value = "";
    return;
  }

  const tipo = match[1].toUpperCase();
  const monto = Number(match[2]);

  if (tipo === "P") {
    provs.value.push({ monto, nombre: "" });
  } else if (listasPorTipo[tipo]) {
    listasPorTipo[tipo].value.push(monto);
  } else {
    console.error("Tipo desconocido:", tipo);
  }

  guardarEnLocalStorage();
  inputGeneral.value = "";
}

function actualizarNombre(index, nuevoNombre) {
  provs.value[index].nombre = nuevoNombre;
  guardarEnLocalStorage();
}

function eliminarDato(lista, index) {
  lista.splice(index, 1);
}

function eliminarTodo() {
  transferencias.value = [];
  qrs.value = [];
  debitosMC.value = [];
  debitosVS.value = [];
  ctactes.value = [];
  provs.value = [];
  localStorage.removeItem("tablaDatos");
  showModal.value = false;
}

function confirmarEliminarTodo() {
  showModal.value = true;
}

watch(
  [transferencias, qrs, debitosMC, debitosVS, ctactes, provs],
  guardarEnLocalStorage,
  { deep: true }
);

onMounted(cargarDatos);
</script>


<!-- -------------------------------------------------------- -->


<template>
  <section class="flex justify-center gap-2">
    <div class="text-center">
      <label class="block" for="inputGeneral">Monto</label>
      <!-- Input Agregar Dato -->
      <input class="p-1 rounded-md text-black h-8" id="inputGeneral" type="text" v-model="inputGeneral"
        @keyup.enter="agregarDato" placeholder="T,Q,M,V,CC,P + (monto)" />
    </div>
    <div v-if="ErrorMessage" :class="[
      'absolute left-1/2 transform -translate-x-1/2 mt-2 bg-red-500 text-white text-sm px-4 py-2 rounded shadow z-50 transition-opacity duration-1000',
      errorVisible ? 'opacity-100' : 'opacity-0'
    ]">
      No se agrego el dato
    </div>
    <!-- Botón para exportar a Excel -->
    <button class="bottom-1 left-1 px-4 py-2 self-end h-8 bg-lime-700 hover:bg-lime-800 text-white rounded-md"
      @click="exportarAExcel">
      Exportar a Excel
    </button>
  </section>

  <!-- TABLA DE INFORACION -->

  <div class="flex justify-center mt-5 gap-2 w-full mb-5">
    <div class="w-3/4">
      <table class="w-full bg-slate-600">
        <thead>
          <tr class="grid grid-cols-6">
            <th class="p-2 border-r-2 border-[#242424]">Pago Prov</th>
            <th class="p-2">Transf</th>
            <th class="p-2 bg-slate-700">QR</th>
            <th class="p-2">Debito MC</th>
            <th class="p-2 bg-slate-700">Debito VS</th>
            <th class="p-2">Cuenta cte</th>
          </tr>
        </thead>
        <tbody>
          <tr class="grid grid-cols-6">
            <td class="p-2 border-r-2 border-[#242424]">
              <div class="flex flex-col gap-1">
                <div v-for="(item, index) in provs" :key="'prov + index' + index" class="flex flex-col">
                  <div class="flex justify-between items-center">
                    {{ item.monto }}
                    <div class="flex">
                      <input class="relative -bottom-[2px]" type="checkbox" :id="index" :value="index" />
                      <button @click="eliminarDato(provs, index)">
                        <img :src="deleteIcon" alt="Eliminar icono" />
                      </button>
                    </div>
                  </div>
                  <div class="text-black">
                    <input v-if="item" class="w-full p-1" type="text" v-model="item.nombre"
                      @input="actualizarNombre(index, item.nombre)" placeholder="Nombre del pago" />
                  </div>
                </div>
              </div>
            </td>
            <td class="p-2">
              <div class="flex flex-col gap-1">
                <div v-for="(valor, index) in transferencias" :key="'t' + index"
                  class="flex justify-between items-center">
                  {{ valor }}
                  <div class="flex">
                    <input class="relative -bottom-[2px]" type="checkbox" :id="index" :value="index" />
                    <button @click="eliminarDato(transferencias, index)">
                      <img :src="deleteIcon" alt="Eliminar icono" />
                    </button>
                  </div>
                </div>
              </div>
            </td>
            <td class="p-2 bg-slate-700">
              <div class="flex flex-col gap-1">
                <div v-for="(valor, index) in qrs" :key="'q' + index" class="flex justify-between items-center">
                  {{ valor }}
                  <div class="flex">
                    <input class="rela  tive -bottom-[2px]" type="checkbox" :id="index" :value="index" />
                    <button @click="eliminarDato(qrs, index)">
                      <img :src="deleteIcon" alt="Eliminar icono" />
                    </button>
                  </div>
                </div>
              </div>
            </td>
            <td class="p-2">
              <div class="flex flex-col gap-1">
                <div v-for="(valor, index) in debitosMC" :key="'dmc' + index" class="flex justify-between items-center">
                  {{ valor }}
                  <div class="flex">
                    <input class="relative -bottom-[2px]" type="checkbox" :id="index" />
                    <button @click="eliminarDato(debitosMC, index)">
                      <img :src="deleteIcon" alt="Eliminar icono" />
                    </button>
                  </div>
                </div>
              </div>
            </td>
            <td class="p-2 bg-slate-700">
              <div class="flex flex-col gap-1">
                <div v-for="(valor, index) in debitosVS" :key="'dvs' + index" class="flex justify-between items-center">
                  {{ valor }}
                  <div class="flex">
                    <input class="relative -bottom-[2px]" type="checkbox" :id="index" />
                    <button @click="eliminarDato(debitosVS, index)">
                      <img :src="deleteIcon" alt="Eliminar icono" />
                    </button>
                  </div>
                </div>
              </div>
            </td>
            <td class="p-2">
              <div class="flex flex-col gap-1">
                <div v-for="(valor, index) in ctactes" :key="'ctactes' + index"
                  class="flex justify-between items-center">
                  {{ valor }}
                  <div class="flex">
                    <input class="relative -bottom-[2px]" type="checkbox" :id="index" />
                    <button @click="eliminarDato(ctactes, index)">
                      <img :src="deleteIcon" alt="Eliminar icono" />
                    </button>
                  </div>
                </div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="w-fit">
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
          <tr>
            <td class="p-2">Cta cte: {{ sumaCtactes }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <!-- BOTON BORRAR INFORMACION -->
    <div v-if="showModal" class="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50">
      <div class="bg-white p-5 rounded-md text-center">
        <p class="text-black">
          Borras todo?
        </p>
        <div class="mt-4">
          <button @click="eliminarTodo" class="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md">
            Si
          </button>
          <button @click="showModal = false" class="px-4 py-2 bg-gray-300 text-black rounded-md ml-2">
            No
          </button>
        </div>
      </div>
    </div>
    <button class="fixed bottom-1 right-1" @click="confirmarEliminarTodo">
      <svg class="w-6 h-6 text-black hover:text-red-600 transition-colors duration-200"
        xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round"
          d="M18.122 17.645a7.185 7.185 0 0 1-2.656 2.495 7.06 7.06 0 0 1-3.52.853 6.617 6.617 0 0 1-3.306-.718 6.73 6.73 0 0 1-2.54-2.266c-2.672-4.57.287-8.846.887-9.668A4.448 4.448 0 0 0 8.07 6.31 4.49 4.49 0 0 0 7.997 4c1.284.965 6.43 3.258 5.525 10.631 1.496-1.136 2.7-3.046 2.846-6.216 1.43 1.061 3.985 5.462 1.754 9.23Z" />
      </svg>
    </button>
  </div>
</template>
