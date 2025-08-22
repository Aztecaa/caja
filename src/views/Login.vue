<!-- Login -->

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'

const router = useRouter()
const store = useUserStore()

const userName = ref('')
const password = ref('')
const error = ref('')

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

const iniciarSesion = async () => {
    error.value = ''
    try {
        const res = await fetch(`${BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userName: userName.value, password: password.value }),
            credentials: 'include' // solo si usás cookies o sesiones
        })

        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Error desconocido')

        store.setUser(data.userName, data.rol)
        router.push('/tabla')
    } catch (err) {
        error.value = err.message
    }
}
</script>

<template>
    <div class="min-h-screen flex flex-col items-center justify-center">
        <div class="bg-white p-6 rounded-lg shadow-md w-full max-w-sm">
            <h2 class="text-2xl font-bold mb-4 text-center text-black">Iniciar sesión</h2>

            <form @submit.prevent="iniciarSesion">
                <div class="mb-4">
                    <label class="block mb-1 font-medium text-black">Usuario</label>
                    <input v-model="userName" type="text" class="w-full text-black px-3 py-2 border rounded-md"
                        required />
                </div>

                <div class="mb-4">
                    <label class="block mb-1 font-medium text-black">Contraseña</label>
                    <input v-model="password" type="password" class="w-full text-black px-3 py-2 border rounded-md"
                        required />
                </div>

                <div v-if="error" class="text-red-500 text-sm mb-2">{{ error }}</div>

                <button type="submit" class="w-full bg-blue-500 hover:bg-blue-600 text-white py-2 rounded-md">
                    Entrar
                </button>
            </form>
        </div>
    </div>
</template>
