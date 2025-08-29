// src/stores/user.js
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUserStore = defineStore('user', () => {
    const userName = ref(localStorage.getItem('userName') || '')
    const rol = ref(localStorage.getItem('rol') || '')

    // helper para capitalizar
    const capitalize = (str) => {
        if (!str) return ''
        return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase()
    }

    const setUser = (name, role) => {
        const normalizedName = capitalize(name)

        userName.value = normalizedName
        rol.value = role

        localStorage.setItem('userName', normalizedName)
        localStorage.setItem('rol', role)
    }

    const clearUser = () => {
        userName.value = ''
        rol.value = ''
        localStorage.removeItem('userName')
        localStorage.removeItem('rol')
    }

    return { userName, rol, setUser, clearUser }
})
