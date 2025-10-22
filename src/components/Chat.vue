<script setup>
import { ref, onMounted, nextTick, watch } from 'vue'
import { useUserStore } from '../stores/user'
import { io } from 'socket.io-client'
import { VITE_SOCKET_URL } from '../config'
import ConfirmModal from './ConfirmModal.vue'

// --- Modal de confirmación ---
const modal = ref({ show: false, message: '', onConfirm: null })

// --- Usuario logueado ---
const store = useUserStore()
const openChat = ref(false)
const newMessage = ref('')

const unreadUsers = ref([]) // usuarios con mensajes nuevos
const unreadCount = ref(0)
const chatContainer = ref(null)

// --- Lista de usuarios disponibles ---
const usuariosDisponibles = ["Mario", "Nacho", "Lucas", "Augusto"].filter(u => u !== store.userName)

// --- Socket ---
let socket = null

// --- Función para generar key única por chat ---
const getChatKey = (user1, user2) => {
  const sorted = [user1, user2].sort()
  return `chat_${sorted[0]}_${sorted[1]}`
}

// --- Usuario seleccionado por defecto o último guardado ---
const storedUser = localStorage.getItem('chat_selectedUser')
const selectedUser = ref(storedUser || 'Mario')

// --- Mensajes del chat actual ---
const messages = ref([])

// --- Cargar mensajes del chat seleccionado ---
function loadMessages() {
  if (!selectedUser.value) return
  const key = getChatKey(store.userName, selectedUser.value)
  messages.value = JSON.parse(localStorage.getItem(key) || '[]')
  nextTick(scrollToBottom)

  // Marcar mensajes como leídos
  const index = unreadUsers.value.indexOf(selectedUser.value)
  if (index !== -1) unreadUsers.value.splice(index, 1)
}

// --- Guardar mensajes ---
function saveMessages(msgs = messages.value) {
  if (!selectedUser.value) return
  const key = getChatKey(store.userName, selectedUser.value)
  localStorage.setItem(key, JSON.stringify(msgs))
}

// --- Enviar mensaje ---
const enviarMensaje = async () => {
  if (!selectedUser.value) return alert("Seleccioná un usuario para chatear")
  if (!newMessage.value.trim()) return

  const msg = {
    id: `${store.userName}_${selectedUser.value}_${Date.now()}`, // id único
    autor: store.userName,
    destinatario: selectedUser.value,
    texto: newMessage.value,
    rol: store.rol,
    hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
    fecha: new Date().toLocaleDateString()
  }

  // Guardar localmente
  messages.value.push(msg)
  saveMessages()

  // Emitir al socket
  if (socket && socket.connected) socket.emit('chat-message', msg)

  newMessage.value = ''
  await nextTick(scrollToBottom)
}

// --- Scroll ---
function scrollToBottom() {
  if (chatContainer.value) chatContainer.value.scrollTop = chatContainer.value.scrollHeight
}

// --- Eliminar mensajes ---
function confirmarEliminarMensaje(index) {
  modal.value = { show: true, message: '¿Eliminar este mensaje?', onConfirm: () => eliminarMensaje(index) }
}
function eliminarMensaje(index) {
  messages.value.splice(index, 1)
  saveMessages()
  modal.value.show = false
}
function confirmarEliminarChat() {
  modal.value = { show: true, message: '¿Eliminar todo el chat?', onConfirm: eliminarChat }
}
function eliminarChat() {
  messages.value = []
  saveMessages()
  modal.value.show = false
}
function aceptarModal() { if (modal.value.onConfirm) modal.value.onConfirm(); modal.value.show = false }
function cancelarModal() { modal.value.show = false }

// --- Abrir/Cerrar chat ---
function abrirChat() { openChat.value = true; unreadCount.value = 0; nextTick(scrollToBottom) }
function cerrarChat() { openChat.value = false }

// --- Socket.io ---
onMounted(() => {
  // Inicializar socket
  if (!socket) {
    socket = io(VITE_SOCKET_URL, { transports: ["websocket", "polling"], reconnection: true })
  }

  socket.on('connect', () => {
    console.log("✅ Conectado al chat como", store.userName)
    socket.emit("register-user", store.userName)
  })

  socket.on('disconnect', () => console.log("⚠️ Desconectado del chat"))

  // Mensajes entrantes
  socket.on('chat-message', async (msg) => {
    const chatKey = getChatKey(msg.autor, msg.destinatario)
    let stored = JSON.parse(localStorage.getItem(chatKey) || '[]')

    // Guardar en localStorage si no existe
    if (!stored.some(m => m.id === msg.id)) stored.push(msg)
    localStorage.setItem(chatKey, JSON.stringify(stored))

    // Mostrar en chat solo si el mensaje es de otro usuario
    if (msg.autor !== store.userName &&
      (msg.autor === selectedUser.value || msg.destinatario === selectedUser.value)) {
      messages.value.push(msg)
      await nextTick(scrollToBottom)
    }

    // Globitos y notificación solo para mensajes entrantes
    if (msg.autor !== store.userName && msg.destinatario === store.userName) {
      if (selectedUser.value !== msg.autor && !unreadUsers.value.includes(msg.autor)) unreadUsers.value.push(msg.autor)
      unreadCount.value += 1

      if (Notification.permission === "granted") {
        new Notification(`Mensaje de ${msg.autor}`, { body: msg.texto })
      }
    }
  })

  // Solicitar permisos de notificación
  if (Notification.permission !== "granted" && Notification.permission !== "denied") {
    Notification.requestPermission()
  }

  // Cargar mensajes del usuario seleccionado al montar
  loadMessages()
})

// --- Watchers ---
watch(selectedUser, (newVal) => {
  localStorage.setItem('chat_selectedUser', newVal)
  loadMessages()
})

watch(messages, async () => { if (openChat.value) await nextTick(scrollToBottom) })
</script>

<template>
  <div class="fixed bottom-4 right-4 z-50">
    <div v-show="openChat" class="max-w-80 h-96 bg-white rounded-lg shadow-lg flex flex-col">
      <!-- header -->
      <div class="bg-black text-white p-2 flex justify-between items-center rounded-tr-md rounded-tl-md">
        <div class="flex items-center gap-2">
          <select v-model="selectedUser" class="text-black rounded px-1 py-0.5 text-sm">
            <option disabled value="">Seleccionar usuario</option>
            <option v-for="user in usuariosDisponibles" :key="user" :value="user">
              {{ user }} <span v-if="unreadUsers.includes(user)">🔴</span>
            </option>
          </select>
        </div>
        <div class="flex gap-2">
          <button @click="confirmarEliminarChat" class="bg-jonasred1 hover:bg-jonasred2 text-white px-2 rounded">
            <i class="fa-solid fa-trash-can"></i>
          </button>
          <button @click="cerrarChat" class="hover:text-jonasred1">✖</button>
        </div>
      </div>

      <!-- body -->
      <div class="flex-1 overflow-y-auto p-2 text-black" ref="chatContainer">
        <div v-for="(msg, i) in messages" :key="msg.id || i" class="mb-2">
          <div
            :class="['relative p-2 rounded text-sm max-w-[70%] break-words',
              msg.autor === store.userName ? 'ml-auto bg-jonasblue1 bg-opacity-50' : 'mr-auto bg-jonasblue3 bg-opacity-30 text-black']">
            <span class="block text-opacity-20" v-if="msg.autor !== store.userName">{{ msg.autor }} - {{ msg.hora
            }}</span>
            <span class="whitespace-pre-wrap break-words">{{ msg.texto }}</span>
            <button v-if="msg.autor === store.userName" @click="confirmarEliminarMensaje(i)"
              class="absolute top-auto right-1 text-sm text-jonasred1 hover:text-jonasred2">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </div>
      </div>

      <!-- input -->
      <form @submit.prevent="enviarMensaje" class="flex p-2 gap-1 border-t">
        <input v-model="newMessage" class="flex-1 border rounded px-2 py-1 text-black" placeholder="Escribí..."></input>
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
        class="absolute -top-1 -left-1 bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
        {{ unreadCount > 9 ? '+9' : unreadCount }}
      </span>
    </button>

    <ConfirmModal :show="modal.show" :message="modal.message" @confirm="aceptarModal" @cancel="cancelarModal" />
  </div>
</template>
