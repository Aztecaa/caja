<script setup>
import { ref, computed, onMounted, watch } from 'vue';

const codigoBarras = ref('');
const productos = ref([]);
const showModal = ref(false);
const productoNuevo = ref({ codigo: '', nombre: '', precio: 0, cantidad: 1, unidades: 1 });
const showSegCaja = ref(false)

// Total por fila
const productosConTotales = computed(() =>
    productos.value.map(p => ({
        ...p,
        total: (p.precio * p.cantidad).toFixed(2)
    }))
);

// Total general
const totalGeneral = computed(() =>
    productos.value.reduce((acc, p) => acc + (p.precio * p.cantidad), 0).toFixed(2)
);

const showSegCaj = ref(false)

function showCaja() {
    showSegCaj.value = !showSegCaj;
}


function escanearCodigo() {
    const codigo = codigoBarras.value.trim();
    if (!codigo) return;

    const productoExistente = productos.value.find(p => p.codigo === codigo);
    if (productoExistente) {
        productoExistente.cantidad++;
    } else {
        productoNuevo.value = { codigo, nombre: '', precio: 0, cantidad: 1 };
        showModal.value = true;
    }
    codigoBarras.value = '';
}

function guardarProducto() {
    productos.value.push({ ...productoNuevo.value });
    showModal.value = false;
    guardarEnLocalStorage();
}

function eliminarProducto(index) {
    productos.value.splice(index, 1);
}

function guardarEnLocalStorage() {
    localStorage.setItem('productos', JSON.stringify(productos.value));
}

function cargarDesdeLocalStorage() {
    const data = localStorage.getItem('productos');
    if (data) {
        productos.value = JSON.parse(data);
    }
}

onMounted(cargarDesdeLocalStorage);
watch(productos, guardarEnLocalStorage, { deep: true });
</script>

<template>
    <div class="p-4 space-y-4 max-w-3xl mx-auto bg-color:--bg-color1">
        <input v-model="codigoBarras" @keyup.enter="escanearCodigo"
            class="border p-2 rounded w-full text-black dark:text-white"
            placeholder="Escanea o escribe un código de barras" />

        <table class="w-full border-collapse border bg-slate-600">
            <thead class="bg-slate-600">
                <tr>
                    <th class="border p-2">Nombre</th>
                    <th class="border p-2">Cantidad</th>
                    <th class="border p-2">unidades</th>
                    <th class="border p-2">Precio bulto</th>
                    <th class="border p-2">Precio unidad</th>
                    <th class="border p-2">Total</th>
                    <th class="border p-2">Acciones</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="(producto, index) in productosConTotales" :key="producto.codigo">
                    <td class="border p-2">{{ producto.nombre }}</td>
                    <td class="border p-2">{{ producto.cantidad }}</td>
                    <td class="border p-2">{{ producto.unidades }}</td>
                    <td class="border p-2">${{ producto.precio.toFixed(2) }}</td>
                    <td class="border p-2">${{ producto.precio.toFixed(2) / producto.unidades }}</td>
                    <td class="border p-2">${{ producto.total }}</td>
                    <td class="border p-2">
                        <button @click="eliminarProducto(index)" class="text-jonasred1 hover:underline">Eliminar</button>
                    </td>
                </tr>
            </tbody>
            <tfoot>
                <tr class="bg-slate-600 font-semibold">
                    <td colspan="3" class="p-2 text-right">Total General:</td>
                    <td class="p-2">${{ totalGeneral }}</td>
                    <td></td>
                </tr>
            </tfoot>
        </table>

        <!-- Modal -->
        <div v-if="showModal" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
            <div class="bg-slate-600 p-6 rounded shadow w-80">
                <h2 class="text-xl font-bold mb-4">Nuevo producto</h2>
                <div class="mb-2">
                    <label class="block text-sm text-withe">Nombre:</label>
                    <input v-model="productoNuevo.nombre" class="border p-1 w-full rounded text-black" />
                </div>
                <div class="mb-2">
                    <label class="block text-sm text-withe light:text-black">Precio (bulto):</label>
                    <input v-model.number="productoNuevo.precio" type="number"
                        class="border p-1 w-full rounded text-black" />
                </div>
                <div class="mb-2">
                    <label class="block text-sm text-withe">Cantidad:</label>
                    <input v-model.number="productoNuevo.cantidad" type="number"
                        class="border p-1 w-full rounded text-black" />
                </div>
                <div class="mb-2">
                    <label class="block text-sm text-withe">Unidades:</label>
                    <input v-model.number="productoNuevo.unidades" type="number"
                        class="border p-1 w-full rounded text-black" />
                </div>
                <div class="flex justify-end gap-2">
                    <button @click="showModal = false" class="text-gray-500">Cancelar</button>
                    <button @click="guardarProducto" class="bg-blue-600 text-white px-4 py-1 rounded">Guardar</button>
                </div>
            </div>
        </div>
    </div>
</template>
