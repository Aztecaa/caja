<!-- NAVBAR -->
<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'

const router = useRouter()
const store = useUserStore()
const userName = ref('')
const rol = ref('')

onMounted(() => {
    userName.value = localStorage.getItem('userName') || ''
    rol.value = localStorage.getItem('rol') || ''
})

const cerrarSesion = () => {
    store.clearUser()
    router.push('/login')
}
</script>

<template>
    <section class="sticky top-0 w-full bg-black text-white px-4 py-2 flex justify-between items-center">
        <ul class="flex gap-4">
            <li v-if="store.rol === 'employee'"><router-link class="hover:text-jonasblue1" to="/">Caja</router-link></li>
            <li v-if="store.isSupervisor"><router-link class="hover:text-jonasblue1" to="/tickets">Tickets y cierres</router-link></li>
            <li v-if="store.rol === 'faltantes' || store.isSupervisor"><router-link class="hover:text-jonasblue1" to="/faltantes">Faltantes</router-link></li>
            <li v-if="store.isSupervisor"><router-link class="hover:text-jonasblue1" to="/stock">Stock</router-link></li>
        </ul>

        <div class="flex items-center gap-4">
            <span v-if="store.userName" class="text-sm">Hola! {{ store.userName }}</span>
            <button v-if="store.userName" @click="cerrarSesion"
                class="bg-jonasred1 hover:bg-jonasred2 text-white px-3 py-1 rounded">
                <i class="fa-solid fa-arrow-right-from-bracket"></i>
            </button>
        </div>
    </section>
</template>
