import { createRouter, createWebHistory } from 'vue-router'
import Login from '../views/Login.vue'
import Caja from '../views/Caja.vue'
import Stock from '../components/Stock.vue'
import Faltantes from '../views/Faltantes.vue'
const routes = [
  { path: '/', name: 'Caja', component: Caja, meta: { roles: ['supervisor','employee'] } },
  { path: '/login', name: 'Login', component: Login },
  { path: '/stock', name: 'Stock', component: Stock, meta: { roles: ['supervisor'] } },
  { path: '/faltantes', name: 'Faltantes', component: Faltantes, meta: { roles: ['supervisor','faltantes'] } },
]
const router = createRouter({ history:createWebHistory(), routes })
router.beforeEach(to => {
  const token = localStorage.getItem('token'), rol = localStorage.getItem('rol')
  if (to.name !== 'Login' && !token) return { name:'Login' }
  if (to.name === 'Login' && token) return { name: rol === 'faltantes' ? 'Faltantes' : 'Caja' }
  if (to.meta.roles && !to.meta.roles.includes(rol)) return { name: rol === 'faltantes' ? 'Faltantes' : 'Caja' }
})
export default router
