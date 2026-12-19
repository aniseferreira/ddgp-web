<script setup lang="ts">
  import { FEATURES } from "#shared/utils/features";
  import { SITE_URL } from "#shared/utils/site";

  const searchFocus = useSearchFocus();
  usePreloadBoldFace();

  const DESCRIPTION = "Dicionário Digital Grego-Português (DDGP — UNESP): ferramenta de consulta livre e gratuita, voltada para o ensino e a pesquisa da língua grega antiga.";
  useSeoMeta({
    description: DESCRIPTION,
    ogTitle: "DDGP — Dicionário Digital Grego-Português",
    ogDescription: DESCRIPTION,
    ogType: "website",
    ogUrl: `${SITE_URL}/`,
  });

  useHead({
    script: [{
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebSite",
        "name": "DDGP",
        "alternateName": ["Dicionário Digital Grego-Português", "DDGP UNESP"],
        "url": `${SITE_URL}/`,
      }),
    }],
  });

  onMounted(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) searchFocus.focus({ ifEmpty: true });
  });
  const { preference } = usePreferences();
  const transliterateGreek = preference("transliterateGreek");

  const editionOpen = ref(false);
  let closing: ReturnType<typeof setTimeout> | undefined;
  let hovered = false;

  function hover(event: PointerEvent, open: boolean): void {
    if (event.pointerType !== "mouse") return;
    clearTimeout(closing);
    if (open) {
      hovered = !editionOpen.value || hovered;
      editionOpen.value = true;
    } else {
      closing = setTimeout(() => (editionOpen.value = false), 200);
    }
  }

  function onOpenAutoFocus(event: Event): void {
    if (hovered) event.preventDefault();
  }

  watch(editionOpen, (open) => {
    if (!open) hovered = false;
  });

  let clickKeepsOpen = false;

  function onEditionPointerDown(event: PointerEvent): void {
    clickKeepsOpen = event.pointerType === "mouse" && editionOpen.value && hovered;
  }

  function onEditionOpen(open: boolean): void {
    if (!open && clickKeepsOpen) {
      clickKeepsOpen = false;
      hovered = false;
      return;
    }
    clickKeepsOpen = false;
    editionOpen.value = open;
  }
</script>

<template>
  <div class="mx-auto grid max-w-(--content-max-width) items-center gap-10 px-4 py-8 md:px-6 md:py-12 lg:min-h-[calc(100dvh-(var(--spacing)*14))] lg:grid-cols-2 lg:gap-12 lg:pt-10 lg:pb-[calc(var(--spacing)*10+3.25rem)]">
    <section class="@container grid grid-cols-1 justify-items-start gap-5 md:block lg:flex lg:flex-col lg:items-start">
      <label class="order-5 flex w-full cursor-pointer items-start gap-3 rounded-lg bg-default/60 px-4 py-3 ring-1 ring-default transition-colors pointer-fine:hover:bg-default md:order-none md:float-right md:mb-4 md:ms-8 md:w-72 lg:float-none lg:order-last lg:m-0 lg:mt-3 lg:w-auto">
        <USwitch
          v-model="transliterateGreek"
          aria-labelledby="translitteration"
          aria-describedby="translitteration-help"
          class="mt-0.5"
        />
        <span class="block text-sm">
          <span
            id="translitteration"
            class="block font-medium"
          >
            Não lê grego?
          </span>
          <span
            id="translitteration-help"
            class="block text-muted"
          >
            Exibir em caracteres latinos.
          </span>
        </span>
      </label>

      <div
        v-if="FEATURES.news || FEATURES.donations"
        class="flex gap-2 max-md:hidden md:mb-5 lg:mb-0"
      >
        <UButton
          v-if="FEATURES.news"
          :to="encodeURI('/nouveautés')"
          size="sm"
          color="secondary"
          variant="soft"
          icon="i-lucide-party-popper"
          label="Novidades"
        />
        <UButton
          v-if="FEATURES.donations"
          to="/soutenir"
          size="sm"
          color="primary"
          variant="soft"
          icon="i-lucide-heart"
          label="Apoiar"
        />
      </div>

      <h1
        aria-labelledby="titre-accueil"
        class="order-1 font-serif text-2xl/[1.25] font-bold text-balance md:order-none md:mb-5 md:text-3xl/[1.25] lg:mb-0 lg:text-[length:min(2.25rem,5.6cqi)]"
      >
        <span id="titre-accueil">Dicionário Digital <br class="max-lg:hidden">Grego-Português</span><span class="whitespace-nowrap">&nbsp;<UPopover
          :open="editionOpen"
          :content="{ side: 'top', sideOffset: 6, onOpenAutoFocus }"
          :ui="{ content: BUBBLE, arrow: BUBBLE_ARROW }"
          arrow
          @update:open="onEditionOpen"
        >
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-circle-help"
            aria-label="Sobre a edição"
            class="size-[0.7em] rounded-full p-0 align-[-0.05em] text-[1em] text-dimmed hover:text-default"
            :ui="{ leadingIcon: 'size-full' }"
            @pointerenter="hover($event, true)"
            @pointerleave="hover($event, false)"
            @pointerdown="onEditionPointerDown"
          />
          <template #content>
            <p
              class="max-w-72 p-3 font-sans text-sm font-normal text-pretty text-toned"
              @pointerenter="hover($event, true)"
              @pointerleave="hover($event, false)"
            >
              Obra lexicográfica desenvolvida na Faculdade de Ciências e Letras da UNESP (Câmpus de Araraquara), com apoio da FAPESP.
              <NuxtLink
                :to="{ path: encodeURI('/à-propos'), hash: '#origine' }"
                class="link"
              >Saiba mais</NuxtLink>
            </p>
          </template>
        </UPopover></span>
      </h1>
      <p class="order-3 text-lg text-pretty text-muted md:order-none">
        Ferramenta de consulta livre e gratuita, voltada para o ensino e a pesquisa da língua grega antiga (<NuxtLink
          :to="encodeURI('/à-propos')"
          class="link"
        >saiba mais</NuxtLink>).
      </p>
      <HomeTip class="order-4 md:order-none md:mt-5 lg:mt-0" />
    </section>

    <RandomOpening data-nosnippet />
  </div>
</template>
