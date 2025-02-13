<script setup>
import NavBar from "./components/NavBar.vue";
import SegCaja from "./components/SegCaja.vue";
import { RouterView } from "vue-router";
</script>

<template>
  <NavBar></NavBar>
  <!-- <SegCaja></SegCaja> -->
  <RouterView></RouterView>
</template>

<style scoped></style>
