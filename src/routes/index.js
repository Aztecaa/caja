import { createRouter, createWebHistory } from 'vue-router';
import Tabla from '../components/Tabla.vue';
import Horarios from '../components/Horarios.vue';

const routes = [
    { path: '/', component: Tabla },
    { path: '/horarios', component: Horarios },
];

const router = createRouter({
    history: createWebHistory(),
    routes,
});

export default router;