<template>
    <section>
        <!-- Select de empleados -->
        <select v-model="empleadoSeleccionado" class="mb-4 p-2 border border-gray-300 rounded">
            <option disabled value="">Seleccione un empleado</option>
            <option v-for="empleado in empleados" :key="empleado" :value="empleado">
                {{ empleado }}
            </option>
        </select>

        <!-- Tabla de días con turnos de mañana y tarde -->
        <div class="grid grid-cols-7 gap-1">
            <div v-for="(day, index) in days" :key="index" class="h-auto bg-slate-100 text-center rounded-lg">
                <!-- Turno de la Mañana -->
                <div class="cursor-pointer text-black font-semibold" @click="agregarEmpleado(index, 'mañana')">
                    <h3 class="font-semibold text-sm bg-slate-500 rounded-t">Mañana</h3>
                    <div v-for="(empleado, empIndex) in day.turnoMañana" :key="empIndex"
                        class="flex justify-between items-center bg-gray-300 px-1 text-sm">
                        {{ empleado }}
                        <button @click.stop="quitarEmpleado(index, empIndex, 'mañana')"
                            class="text-sm font-bold">
                            x
                        </button>
                    </div>
                </div>

                <!-- Turno de la Tarde -->
                <div class="cursor-pointer text-black font-semibold" @click="agregarEmpleado(index, 'tarde')">
                    <h3 class="font-semibold text-sm bg-slate-500">Tarde</h3>
                    <div v-for="(empleado, empIndex) in day.turnoTarde" :key="empIndex"
                        class="flex justify-between items-center bg-gray-300 px-1 rounded-b text-sm">
                        {{ empleado }}
                        <button @click.stop="quitarEmpleado(index, empIndex, 'tarde')"
                            class="text-sm font-bold">
                            x
                        </button>
                    </div>
                </div>

            </div>
        </div>
    </section>
</template>

<script setup>
import { ref } from 'vue';

const empleados = ref(['Marce', 'Rami', 'Nacho', 'Luciano', 'Mati', 'Nahuel', 'Luca']);
const empleadoSeleccionado = ref('');

const obtenerDiasDelMes = () => {
    const fechaActual = new Date();
    const year = fechaActual.getFullYear();
    const month = fechaActual.getMonth();
    return new Date(year, month + 1, 0).getDate();
};

// Inicializamos los días del mes, cada uno con un turno de mañana y tarde vacío
const days = ref(Array.from({ length: obtenerDiasDelMes() }, () => ({
    turnoMañana: [],
    turnoTarde: []
})));

const agregarEmpleado = (dayIndex, turno) => {
    if (!empleadoSeleccionado.value) {
        alert("Seleccione un empleado antes de agregar.");
        return;
    }

    const turnoEmpleados = turno === 'mañana' ? days.value[dayIndex].turnoMañana : days.value[dayIndex].turnoTarde;

    if (turnoEmpleados.length >= 3) {
        alert(`No se pueden agregar más de 3 empleados al turno de la ${turno}.`);
        return;
    }

    turnoEmpleados.push(empleadoSeleccionado.value);
};

const quitarEmpleado = (dayIndex, empIndex, turno) => {
    const turnoEmpleados = turno === 'mañana' ? days.value[dayIndex].turnoMañana : days.value[dayIndex].turnoTarde;
    turnoEmpleados.splice(empIndex, 1);
};
</script>

<style scoped></style>