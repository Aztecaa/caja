// src/stores/user.js
import { ref, watch } from 'vue'
import { defineStore } from 'pinia'

export const useUserStore = defineStore('user', () => {
    const userName = ref(localStorage.getItem('userName') || '')
    const rol = ref(localStorage.getItem('rol') || '')

    const setUser = (name, role) => {
        userName.value = name
        rol.value = role
        localStorage.setItem('userName', name)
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

