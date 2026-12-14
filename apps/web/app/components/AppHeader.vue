<script setup lang="ts">
  import AppNavHorizontal from "./AppNavHorizontal.vue";

  export type HeaderLink = { label: string; icon: string; to: string };

  const items: HeaderLink[] = [
    {
      label: "Favoritos",
      icon: "i-lucide-bookmark",
      to: "/signets",
    },
    {
      label: "Preferências",
      icon: "i-lucide-sliders-horizontal",
      to: encodeURI("/préférences"),
    },
    {
      label: "Sobre",
      icon: "i-lucide-info",
      to: encodeURI("/à-propos"),
    },
  ];
</script>

<template>
  <AppNavHorizontal :items="items" />
</template>
