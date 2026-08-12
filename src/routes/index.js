import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '../stores/user'

import Login from '../views/Login.vue'
import Caja from '../views/Caja.vue'
import Stock from '../components/Stock.vue'

const routes = [
    { path: '/', name: 'Caja', component: Caja },
    { path: '/login', name: 'Login', component: Login },
    { path: '/stock', name: 'Stock', component: Stock },
]

const router = createRouter({
    history: createWebHistory(),
    routes
})

// Middleware global para proteger solo el login
router.beforeEach((to, from, next) => {
    const isAuthenticated = localStorage.getItem('rol')

    if (to.name !== 'Login' && !isAuthenticated) {
        next({ name: 'Login' }) // si no está autenticado, va al login
    } else if (to.name === 'Login' && isAuthenticated) {
        // si ya está logueado, redirige a Tabla o Caja según prefieras
        next({ name: 'Tabla' })
    } else {
        next()
    }
})

export default router
