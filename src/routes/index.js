import { createRouter, createWebHistory } from 'vue-router';
import Tabla from '../components/Tabla.vue';    

const routes = [
    { path: '/', component: Tabla },
];

const router = createRouter({
    history: createWebHistory(),
    routes,
});

export default router;