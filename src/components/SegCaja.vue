<script>
import { ref } from "vue";

const inputSegCaj = ref("");

const comprasSegCaj = ref[[]];

const showSegCaj = ref(false);

function showCaja() {
  showSegCaj.value = !showSegCaj;
}

function cargarCompra() {
  const storedData = JSON.parse(localStorage.getItem("SegCajDatos"));
  if (storedData) {
    comprasSegCaj.value = (storedData.comprasSegCaj || []).map((prov) => ({
      categoria: prov.categoria || "",
      monto: prov.monto || 0,
    }));
  }
}

function guardarEnLocalStorage() {
  localStorage.setItem(
    "SegCajaDatos",
    JSON.stringify({
      comprasSegCaj: comprasSegCaj.value,
    })
  );
}

function agregarSegCajDato() {
  const regex = /^(T|Q|M|V|CC|P)\s+(\d+)$/i;
  const match = inputGeneral.value.match(regex);

  if (match) {
    const tipo = match[1].toUpperCase();
    const monto = Number(match[2]);

    switch (tipo) {
      case "T":
        transferencias.value.push(monto);
        break;
      case "Q":
        qrs.value.push(monto);
        break;
      case "M":
        debitosMC.value.push(monto);
        break;
      case "V":
        debitosVS.value.push(monto);
        break;
      case "CC":
        ctactes.value.push(monto);
        break;
      case "P":
        provs.value.push({ monto, nombre: "" });
        break;
      default:
        console.error("Tipo desconocido:", tipo);
    }
    guardarEnLocalStorage();
  } else {
    showModalDel.value = true;
  }
  inputGeneral.value = "";
}
</script>

<template>
  <div class="relative">
    <button class="absolute left-5 w-10 bg-slate-100" @click="showCaja()">
      <
    </button>
  </div>
  <div v-if="showSegCaj">
    <input
      class="p-1 rounded-md text-black"
      id="inputGeneral"
      type="text"
      v-model="inputGeneral"
      @keyup.enter="agregarSegCajDato"
      placeholder="T,Q,M,V,CC,P + (monto)"
    />
  </div>
</template>
