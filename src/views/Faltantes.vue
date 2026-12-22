<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { VITE_API_URL } from '../config.js'
import { useUserStore } from '../stores/user.js'
const store = useUserStore()
const items = ref([]), loading = ref(true), error = ref(''), editando = ref(null), minimo = ref(0), modoConfig = ref(false)
let timer
async function cargar() {
  try {
    const endpoint = modoConfig.value && store.isSupervisor ? '/faltantes/configuracion' : '/faltantes'
    const r = await fetch(`${VITE_API_URL}${endpoint}`, { headers: { Authorization: `Bearer ${store.token}` } })
    if (r.status === 401) throw new Error('Sesión vencida. Volvé a iniciar sesión.')
    if (!r.ok) throw new Error('No se pudieron consultar los faltantes')
    items.value = await r.json(); error.value = ''
  } catch(e) { error.value = e.message } finally { loading.value = false }
}
function editar(p) { editando.value = p.codigo; minimo.value = p.stockMinimo }
async function guardar(codigo) {
  try {
    const r = await fetch(`${VITE_API_URL}/faltantes/${encodeURIComponent(codigo)}/minimo`, { method:'PUT', headers:{'Content-Type':'application/json', Authorization:`Bearer ${store.token}`}, body:JSON.stringify({stockMinimo:Number(minimo.value)}) })
    const data = await r.json(); if (!r.ok) throw new Error(data.msg || 'No se pudo guardar')
    editando.value = null; await cargar()
  } catch(e) { error.value = e.message }
}
onMounted(() => { cargar(); timer = setInterval(cargar, 15000) })
onUnmounted(() => clearInterval(timer))
</script>
<template>
  <main class="max-w-5xl mx-auto p-4 text-slate-900 dark:text-white">
    <div class="flex items-center justify-between gap-3 mb-5"><div><h1 class="text-2xl font-bold">Faltantes</h1><p class="text-sm opacity-70">Productos con stock actual inferior al mínimo configurado.</p></div><div class="flex gap-2"><button v-if="store.isSupervisor" @click="modoConfig=!modoConfig; cargar()" class="px-4 py-2 rounded bg-blue-700 text-white">{{ modoConfig ? 'Ver faltantes' : 'Configurar mínimos' }}</button><button @click="cargar" class="px-4 py-2 rounded bg-slate-800 text-white">Actualizar</button></div></div>
    <p v-if="error" class="p-3 mb-3 rounded bg-red-100 text-red-800">{{ error }}</p>
    <p v-if="modoConfig" class="text-sm mb-3 opacity-70">Configuración: ajustá el mínimo de cada producto. Los productos con stock inferior al mínimo aparecerán en la lista de Faltantes.</p>
    <p v-if="loading" class="p-4">Cargando…</p>
    <div v-else-if="!items.length" class="p-6 rounded border text-center">No hay faltantes por el momento.</div>
    <div v-else class="overflow-x-auto rounded border"><table class="w-full text-sm"><thead><tr class="text-left bg-slate-100 dark:bg-slate-800"><th class="p-3">Código</th><th class="p-3">Producto</th><th class="p-3">Stock actual</th><th class="p-3">Stock mínimo</th><th v-if="store.isSupervisor && modoConfig" class="p-3">Acción</th></tr></thead><tbody><tr v-for="p in items" :key="p.codigo" class="border-t"><td class="p-3">{{ p.codigo }}</td><td class="p-3">{{ p.nombre }}</td><td class="p-3 font-bold" :class="p.cantidadUnidadesSueltas < p.stockMinimo ? 'text-red-600' : ''">{{ p.cantidadUnidadesSueltas }}</td><td class="p-3"><template v-if="editando === p.codigo"><input v-model.number="minimo" type="number" min="0" step="0.001" class="w-24 border rounded p-1 text-black" /></template><template v-else>{{ p.stockMinimo }}</template></td><td v-if="store.isSupervisor && modoConfig" class="p-3"><template v-if="editando === p.codigo"><button @click="guardar(p.codigo)" class="mr-2 text-green-700">Guardar</button><button @click="editando=null">Cancelar</button></template><button v-else @click="editar(p)" class="text-blue-600">Cambiar mínimo</button></td></tr></tbody></table></div>
    <p class="text-xs opacity-60 mt-3">La lista se actualiza automáticamente cada 15 segundos.</p>
  </main>
</template>
