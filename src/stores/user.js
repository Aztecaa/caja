// src/stores/user.js
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useUserStore = defineStore('user', () => {
    const userName = ref(localStorage.getItem('userName') || '')
    const rol = ref(localStorage.getItem('rol') || '')
    const token = ref(localStorage.getItem('token') || '')
    const isSupervisor = computed(() => rol.value === 'supervisor')

    // helper para capitalizar
    const capitalize = (str) => {
        if (!str) return ''
        return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase()
    }

    const setUser = (name, role, tok) => {
        const normalizedName = capitalize(name)

        userName.value = normalizedName
        rol.value = role
        token.value = tok || ''

        localStorage.setItem('userName', normalizedName)
        localStorage.setItem('rol', role)
        localStorage.setItem('token', tok || '')
    }

    const clearUser = () => {
        userName.value = ''
        rol.value = ''
        token.value = ''
        localStorage.removeItem('userName')
        localStorage.removeItem('rol')
        localStorage.removeItem('token')
    }

    return { userName, rol, token, isSupervisor, setUser, clearUser }
})
