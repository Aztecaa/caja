<script setup>
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useUserStore } from '../stores/user'
import { VITE_API_URL } from '../config'

const router = useRouter()
const route = useRoute()
const store = useUserStore()

const userName = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)  // nuevo

const iniciarSesion = async () => {
    if (loading.value) return  // evitar múltiples envíos
    error.value = ''
    loading.value = true

    try {
        const res = await fetch(`${VITE_API_URL}/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                userName: userName.value,
                password: password.value,
            }),
        });

        if (!res.ok) {
            const errData = await res.json()
            throw new Error(errData.error || errData.message || 'Error desconocido')
        }

        const data = await res.json()
        store.setUser(data.userName || userName.value, data.rol, data.token)
        router.push(data.rol === 'faltantes' ? '/faltantes' : data.rol === 'supervisor' ? '/tickets' : '/')
    } catch (err) {
        error.value = err.message
        console.log(err)
    } finally {
        loading.value = false
    }
}
</script>

<template>
    <div class="min-h-screen flex flex-col items-center justify-center">
        <div class="bg-black p-6 rounded-lg shadow-md w-full max-w-sm">
            <h2 class="text-2xl font-bold mb-4 text-center text-white">Iniciar sesión</h2>

            <form @submit.prevent="iniciarSesion">
                <div class="mb-4">
                    <label class="block mb-1 font-medium text-black">Usuario</label>
                    <input v-model="userName" type="text"
                        class="w-full text-black dark:text-white px-3 py-2 border rounded-md" required />
                </div>

                <div class="mb-4">
                    <label class="block mb-1 font-medium text-black">Contraseña</label>
                    <input v-model="password" type="password"
                        class="w-full text-black dark:text-white px-3 py-2 border rounded-md" required />
                </div>

                <div v-if="error" class="text-jonasred1 text-sm mb-2">{{ error }}</div>

                <button type="submit"
                    class="w-full bg-jonasblue1 hover:bg-jonasblue2 text-white py-2 rounded-md disabled:opacity-50"
                    :disabled="loading">
                    {{ loading ? 'Cargando...' : 'Entrar' }}
                </button>
            </form>
        </div>
    </div>
</template>
