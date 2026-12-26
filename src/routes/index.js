import { createRouter, createWebHistory } from 'vue-router'
import Login from '../views/Login.vue'
import Caja from '../views/Caja.vue'
import Stock from '../components/Stock.vue'
import Faltantes from '../views/Faltantes.vue'
import TicketsSupervisor from '../views/TicketsSupervisor.vue'

const routes = [
  { path: '/', name: 'Caja', component: Caja, meta: { roles: ['employee'] } },
  { path: '/tickets', name: 'Tickets', component: TicketsSupervisor, meta: { roles: ['supervisor'] } },
  { path: '/login', name: 'Login', component: Login },
  { path: '/stock', name: 'Stock', component: Stock, meta: { roles: ['supervisor'] } },
  { path: '/faltantes', name: 'Faltantes', component: Faltantes, meta: { roles: ['supervisor','faltantes'] } },
]
const router = createRouter({ history: createWebHistory(), routes })
router.beforeEach(to => {
  const token = localStorage.getItem('token')
  const rol = localStorage.getItem('rol')
  const inicioPorRol = () => rol === 'supervisor' ? '/tickets' : rol === 'faltantes' ? '/faltantes' : '/'
  if (to.name !== 'Login' && !token) return { name: 'Login' }
  if (to.name === 'Login' && token) return inicioPorRol()
  if (to.meta.roles && !to.meta.roles.includes(rol)) return inicioPorRol()
})
export default router
