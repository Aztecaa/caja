<script setup>
import { ref, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useUserStore } from '../stores/user'
import { io } from 'socket.io-client'
import ConfirmModal from './ConfirmModal.vue'

// --- MODAL ---
const modal = ref({
  show: false,
  message: '',
  onConfirm: null
})

// --- USUARIO Y CHAT ---
const store = useUserStore()
const openChat = ref(false)
const messages = ref(JSON.parse(localStorage.getItem('messagesChat') || '[]'))
const newMessage = ref('')
const socket = ref(null)

// --- REFS ---
const chatButton = ref(null)
const chatContainer = ref(null)
const chatWrapper = ref(null)

const BASE_URL = import.meta.env.VITE_API_URL || window.location.origin

// --- ENVIAR MENSAJE ---
const enviarMensaje = async () => {
  if (!newMessage.value.trim()) return

  const msg = {
    autor: store.userName,
    rol: store.rol,
    texto: newMessage.value,
    hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
  }

  // Agregamos localmente para que aparezca inmediatamente
  messages.value.push(msg)
  localStorage.setItem('messagesChat', JSON.stringify(messages.value))

  socket.value.emit('chat-message', msg)
  newMessage.value = ''

  await nextTick()
  scrollToBottom()
}

// --- SCROLL ---
function scrollToBottom() {
  if (chatContainer.value) {
    chatContainer.value.scrollTop = chatContainer.value.scrollHeight
  }
}

// --- ELIMINAR MENSAJES ---
function confirmarEliminarMensaje(index) {
  modal.value = {
    show: true,
    message: '¿Eliminar este mensaje?',
    onConfirm: () => eliminarMensaje(index)
  }
}

function eliminarMensaje(index) {
  messages.value.splice(index, 1)
  localStorage.setItem('messagesChat', JSON.stringify(messages.value))
  modal.value.show = false
}

function confirmarEliminarChat() {
  modal.value = {
    show: true,
    message: '¿Eliminar todo el chat?',
    onConfirm: () => eliminarChat()
  }
}

function eliminarChat() {
  messages.value = []
  localStorage.removeItem('messagesChat')
  modal.value.show = false
}

// --- MODAL HELPERS ---
function aceptarModal() {
  if (modal.value.onConfirm) modal.value.onConfirm()
  modal.value.show = false
}

function cancelarModal() {
  modal.value.show = false
}

// --- DETECTAR CLIC FUERA DEL CHAT ---
function handleClickOutside(e) {
  if (
    openChat.value &&
    chatWrapper.value &&
    chatButton.value &&
    !chatWrapper.value.contains(e.target) &&
    !chatButton.value.contains(e.target)
  ) {
    openChat.value = false
  }
}

// --- SOCKET.IO ---
onMounted(() => {
  socket.value = io(BASE_URL, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 2000
  })

  socket.value.on('connect', () => console.log('Conectado al chat:', BASE_URL))
  socket.value.on('disconnect', () => console.log('⚠️ Desconectado del chat'))

  socket.value.on('chat-message', async (msg) => {
  // Solo agregar mensajes de otros usuarios
  if (msg.autor !== store.userName) {
    messages.value.push(msg)
    localStorage.setItem('messagesChat', JSON.stringify(messages.value))
    await nextTick()
    scrollToBottom()
  }
})

  document.addEventListener('click', handleClickOutside)

  // Scroll inicial
  if (messages.value.length > 0) nextTick().then(scrollToBottom)
})

onUnmounted(() => {
  if (socket.value) socket.value.disconnect()
  document.removeEventListener('click', handleClickOutside)
})

// --- WATCHER ---
watch(messages, async () => {
  await nextTick()
  scrollToBottom()
})
</script>

<template>
  <div class="fixed bottom-4 right-4 z-50">
    <!-- CHAT ABIERTO -->
    <div v-if="openChat" ref="chatWrapper"
      class="max-w-80 h-96 bg-slate-600 rounded-lg shadow-lg flex flex-col overflow-hidden">
      <!-- HEADER -->
      <div class="bg-slate-900 text-white p-2 flex justify-between items-center">
        <button @click="openChat = false">✖</button>
        <button @click="confirmarEliminarChat" class="bg-red-500 text-white px-2 rounded">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>

      <!-- MENSAJES -->
      <div class="flex-1 overflow-y-auto p-2 text-black" ref="chatContainer">
        <div v-for="(msg, i) in messages" :key="i" class="mb-2">
          <div :class="['text-xs mb-1', msg.autor === store.userName ? 'text-gray-500' : 'text-slate-500']">
            {{ msg.autor }} ({{ msg.rol }}) - {{ msg.hora }}
          </div>
          <div
            :class="['p-1 rounded text-sm flex justify-between text-wrap', msg.autor === store.userName ? 'bg-gray-200' : 'bg-slate-400 text-black']">
            {{ msg.texto }}
            <button @click="confirmarEliminarMensaje(i)" class="ml-2 text-sm text-red-500">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </div>
      </div>

      <!-- FORMULARIO -->
      <form @submit.prevent="enviarMensaje" class="flex p-2 gap-1 border-t">
        <input v-model="newMessage" class="flex-1 border rounded px-2 py-1 text-black dark:text-white"
          placeholder="Escribí..." />
        <button class="bg-slate-900 text-white px-3 rounded">
          <i class="fa-regular fa-paper-plane"></i>
        </button>
      </form>
    </div>

    <!-- BOTÓN CHAT -->
    <button v-else @click="openChat = true" class="bg-slate-900 text-white rounded-full w-12 h-12 shadow-lg"
      ref="chatButton">
      <i class="fa-solid fa-message"></i>
    </button>
  </div>

  <!-- MODAL -->
  <ConfirmModal :show="modal.show" :message="modal.message" @confirm="aceptarModal" @cancel="cancelarModal" />
</template>
