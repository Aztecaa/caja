import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '../stores/user'

import Login from '../views/Login.vue'
import Caja from '../views/Caja.vue'
import Stock from '../components/Stock.vue'
import Tabla from '../views/Tabla.vue'

const routes = [
    { path: '/', name: 'Login', component: Login },
    { path: '/tabla', name: 'Tabla', component: Tabla },
    {
        path: '/stock', name: 'Stock', component: Stock, beforeEnter: () => {
            const store = useUserStore()
            if (!store.userName) return '/login'
        }
    },
    {
        path: '/caja', name: 'Caja', component: Caja, beforeEnter: () => {
            const store = useUserStore()
            if (!store.userName) return '/login'
        }
    }
]

const router = createRouter({
    history: createWebHistory(),
    routes
})

// Middleware global para proteger rutas
router.beforeEach((to, from, next) => {
    const isAuthenticated = localStorage.getItem('rol')

    if (to.name !== 'Login' && !isAuthenticated) {
        next({ name: 'Login' }) // Si no está autenticado, lo manda al login
    } else if (to.name === 'Login' && isAuthenticated) {
        // Si ya está logueado y va al login, redirigirlo a su ruta
        const rol = localStorage.getItem('rol')
        if (rol === 'supervisor') {
            next({ name: 'Supervisor' })
        } else if (rol === 'caja') {
            next({ name: 'Caja' })
        } else {
            next({ name: 'Tabla' })
        }
    } else {
        next()
    }
})

export default router

router.beforeEach((to, from, next) => {
    const isAuthenticated = localStorage.getItem('rol')

    if (to.name !== 'Login' && !isAuthenticated) {
        next({ name: 'Login' }) // Si no está autenticado, lo manda al login
    } else if (to.name === 'Login' && isAuthenticated) {
        // Si ya está logueado y va al login, redirigirlo a su ruta
        const rol = localStorage.getItem('rol')
        if (rol === 'supervisor') {
            next({ name: 'Supervisor' })
        } else if (rol === 'caja') {
            next({ name: 'Caja' })
        } else {
            next({ name: 'Tabla' })
        }
    } else {
        next()
    }
})
