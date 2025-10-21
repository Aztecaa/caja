<script setup>
import { ref, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useUserStore } from '../stores/user'
import { io } from 'socket.io-client'
import { VITE_API_URL, VITE_SOCKET_URL } from '../config'
import ConfirmModal from './ConfirmModal.vue'

// modal delete
const modal = ref({ show: false, message: '', onConfirm: null })

// usuarios y chat
const store = useUserStore()
const openChat = ref(false)
const messages = ref(JSON.parse(localStorage.getItem('messagesChat') || '[]'))
const newMessage = ref('')
const socket = ref(null)
const unreadCount = ref(0)

const chatContainer = ref(null)
const BASE_URL = VITE_API_URL || window.location.origin

// enviar mensaje
const enviarMensaje = async () => {
  if (!newMessage.value.trim()) return

  const msg = {
    autor: store.userName,
    rol: store.rol,
    texto: newMessage.value,
    hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
    fecha: new Date().toLocaleDateString()
  }

  messages.value.push(msg)
  localStorage.setItem('messagesChat', JSON.stringify(messages.value))

  if (socket.value && socket.value.connected) {
    socket.value.emit('chat-message', msg)
  } else {
    console.warn("⚠️ Socket no conectado, el mensaje se enviará cuando se reconecte automáticamente")
  }

  newMessage.value = ''
  await nextTick()
  scrollToBottom()
}

// scroll
function scrollToBottom() {
  if (chatContainer.value) chatContainer.value.scrollTop = chatContainer.value.scrollHeight
}

// eliminar mensajes o chat
function confirmarEliminarMensaje(index) { modal.value = { show: true, message: '¿Eliminar este mensaje?', onConfirm: () => eliminarMensaje(index) } }
function eliminarMensaje(index) { messages.value.splice(index, 1); localStorage.setItem('messagesChat', JSON.stringify(messages.value)); modal.value.show = false }
function confirmarEliminarChat() { modal.value = { show: true, message: '¿Eliminar todo el chat?', onConfirm: () => eliminarChat() } }
function eliminarChat() { messages.value = []; localStorage.removeItem('messagesChat'); modal.value.show = false }

// helpers modal
function aceptarModal() { if (modal.value.onConfirm) modal.value.onConfirm(); modal.value.show = false }
function cancelarModal() { modal.value.show = false }

// abrir/cerrar chat
function abrirChat() { openChat.value = true; nextTick(() => scrollToBottom()); unreadCount.value = 0 }
function cerrarChat() { openChat.value = false }

// agrupar mensajes
function agruparMensajesPorDiaYAutor(messages) {
  const grupos = []
  let ultimoAutor = null
  let ultimaHora = null
  let ultimaFecha = null

  messages.forEach((msg) => {
    if (ultimaFecha !== msg.fecha) {
      grupos.push({ tipo: 'fecha', fecha: msg.fecha })
      ultimaFecha = msg.fecha
      ultimoAutor = null
      ultimaHora = null
    }

    let mostrarAutor = true
    if (ultimoAutor === msg.autor && ultimaHora) {
      const [hora, minuto] = msg.hora.split(':')
      const horaActual = new Date()
      horaActual.setHours(hora, minuto, 0, 0)
      const diff = (horaActual - ultimaHora) / 1000 / 60
      if (diff < 15) mostrarAutor = false
    }

    grupos.push({ tipo: 'mensaje', ...msg, mostrarAutor })
    ultimoAutor = msg.autor
    const [h, m] = msg.hora.split(':')
    ultimaHora = new Date()
    ultimaHora.setHours(h, m, 0, 0)
  })

  return grupos
}

// socket.io
onMounted(() => {
  if (!socket.value) {
    socket.value = io(VITE_SOCKET_URL, {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000
    })
  }

  socket.value.on("connect", () => console.log("✅ Conectado al chat"))
  socket.value.on("disconnect", () => console.log("⚠️ Desconectado del chat"))
  socket.value.on("connect_error", (err) => console.warn("❌ Error de conexión:", err.message))

  socket.value.on("chat-historial", (mensajes) => {
    messages.value = mensajes
    localStorage.setItem("messagesChat", JSON.stringify(messages.value))
    nextTick().then(scrollToBottom)
  })

  socket.value.on("chat-message", async (msg) => {
    const msgId = `${msg.autor}_${msg.hora}_${msg.texto}`
    if (messages.value.some(m => `${m.autor}_${m.hora}_${m.texto}` === msgId)) return

    messages.value.push(msg)
    localStorage.setItem("messagesChat", JSON.stringify(messages.value))

    if (!openChat.value && msg.autor !== store.userName) unreadCount.value += 1

    if (Notification.permission === "granted" && msg.autor !== store.userName) {
      new Notification(`Mensaje de ${msg.autor}`, { body: msg.texto })
    }

    if (openChat.value) await nextTick().then(scrollToBottom)
  })

  if (Notification.permission !== "granted" && Notification.permission !== "denied") {
    Notification.requestPermission()
  }

  if (messages.value.length > 0) nextTick().then(scrollToBottom)
})

onUnmounted(() => {
  // Desconectamos solo si queremos cerrar el socket al desmontar el componente
  // socket.value?.disconnect()
})

// watcher scroll
watch(messages, async () => { if (openChat.value) await nextTick().then(scrollToBottom) })
</script>

<template>
  <div class="fixed bottom-4 right-4 z-50">
    <div v-show="openChat" class="max-w-80 h-96 bg-white rounded-lg shadow-lg flex flex-col">
      <!-- chat header -->
      <div class="bg-black text-white p-2 flex justify-between items-center rounded-tr-md rounded-tl-md">
        <button @click="cerrarChat" class="hover:text-jonasred1">✖</button>
        <button @click="confirmarEliminarChat" class="bg-jonasred1 hover:bg-jonasred2 text-white px-2 rounded">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>

      <!-- chat body -->
      <div class="flex-1 overflow-y-auto p-2 text-black" ref="chatContainer">
        <div v-for="(item, i) in agruparMensajesPorDiaYAutor(messages)" :key="i" class="mb-2">
          <div v-if="item.tipo === 'fecha'" class="text-center text-xs text-gray-600 my-2">
            --- {{ item.fecha }} ---
          </div>
          <template v-else>
            <div v-if="item.mostrarAutor"
              :class="['text-xs mb-1 flex', item.autor === store.userName ? 'justify-end text-jonasblue3' : 'justify-start text-black']">
              <span>{{ item.autor }} ({{ item.rol }}) - {{ item.hora }}</span>
            </div>
            <!-- mensajes -->
            <div :class="[
              'relative p-2 pr-6 rounded text-sm max-w-[70%] break-words',
              item.autor === store.userName
                ? 'ml-auto bg-jonasblue1 bg-opacity-50'
                : 'mr-auto bg-jonasblue3 bg-opacity-30 text-black'
            ]">
              <button v-if="item.autor === store.userName" @click="confirmarEliminarMensaje(i)"
                class="absolute top-auto right-1 text-sm text-jonasred1 hover:text-jonasred2">
                <i class="fa-solid fa-trash-can"></i>
              </button>

              <span class="whitespace-pre-wrap break-words">{{ item.texto }}</span>
            </div>
          </template>
        </div>
      </div>

      <!-- chat input -->
      <form @submit.prevent="enviarMensaje" class="flex p-2 gap-1 border-t">
        <input v-model="newMessage" @keydown.enter.exact.prevent="enviarMensaje" @keydown.shift.enter.stop
          class="flex-1 border rounded px-2 py-1 text-black" placeholder="Escribí..."></input>
        <button class="bg-jonasblue3 text-white px-3 rounded">
          <i class="fa-regular fa-paper-plane"></i>
        </button>
      </form>
    </div>

    <!-- botón flotante -->
    <button v-if="!openChat" @click="abrirChat"
      class="relative bg-jonasblue3 text-white rounded-full w-12 h-12 shadow-lg">
      <i class="fa-solid fa-message"></i>
      <span v-if="unreadCount > 0"
        class="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
        {{ unreadCount > 9 ? '+9' : unreadCount }}
      </span>
    </button>
  </div>

  <ConfirmModal :show="modal.show" :message="modal.message" @confirm="aceptarModal" @cancel="cancelarModal" />
</template>
