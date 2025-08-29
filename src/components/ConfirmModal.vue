<script setup>
import { ref, watch, onUnmounted } from 'vue'

// Capturamos los props
const props = defineProps({
    show: Boolean,
    message: String,
    onConfirm: Function
})

// Capturamos los eventos emitidos
const emit = defineEmits(['confirm', 'cancel'])

const countdown = ref(3)
const canConfirm = ref(false)
let timer = null

// Observamos cuando el modal se abre
watch(() => props.show, (val) => {
    if (val) startCountdown()
    else resetCountdown()
})

// Función para iniciar el contador
function startCountdown() {
    canConfirm.value = false
    countdown.value = 3
    timer = setInterval(() => {
        countdown.value -= 1
        if (countdown.value <= 0) {
            canConfirm.value = true
            clearInterval(timer)
        }
    }, 1000)
}

// Reset del contador y limpieza del timer
function resetCountdown() {
    clearInterval(timer)
    countdown.value = 3
    canConfirm.value = false
}

// Confirmar acción
function confirmar() {
    if (!canConfirm.value) return
    emit('confirm')
    resetCountdown()
}

// Cancelar acción
function cancelar() {
    resetCountdown() // reinicia contador al cancelar
    emit('cancel')
}

// Limpiar timer al desmontar el componente
onUnmounted(() => {
    if (timer) clearInterval(timer)
})
</script>

<template>
    <div v-if="show" class="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-[9999]">
        <div class="bg-white p-5 rounded-md text-center max-w-sm">
            <p class="text-black mb-4">{{ message }}</p>
            <div class="flex justify-center gap-4">
                <button :disabled="!canConfirm" @click="confirmar"
                    class="px-4 py-2 bg-jonasred1 text-white rounded-md disabled:opacity-50">
                    Confirmar <span v-if="!canConfirm">({{ countdown }})</span>
                </button>
                <button @click="cancelar" class="px-4 py-2 bg-gray-400 text-white rounded-md">Cancelar</button>
            </div>
        </div>
    </div>
</template>
