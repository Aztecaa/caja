<script setup>
import NavBar from "./components/NavBar.vue";
import { RouterView } from "vue-router";
</script>

<template>
  <NavBar v-if="$route.name !== 'Login'"></NavBar>
  <RouterView></RouterView>
</template>

<style scoped></style>
