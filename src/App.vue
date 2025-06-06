<script setup>
import NavBar from "./components/NavBar.vue";
import { RouterView } from "vue-router";

function showCajaGlobal() {
  showSegCaj.value = !showSegCaj.value;
}
</script>

<template>
  <NavBar></NavBar>
  <RouterView></RouterView>
</template>

<style scoped></style>
