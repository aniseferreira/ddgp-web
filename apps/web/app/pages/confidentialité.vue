<script setup lang="ts">
  import { FEATURES } from "#shared/utils/features";

  definePageMeta({
    layout: "single-column",
  });

  useSeoMeta({
    title: "Privacidade",
    description: "O que a aplicação DDGP guarda dos seus dados, onde e por quanto tempo.",
  });

  const summary = [
    "Seus favoritos e seu histórico ficam salvos apenas no seu dispositivo.",
    "Nenhuma conta, nenhum cookie de rastreamento, nenhuma publicidade.",
    "Se você sincronizar seus marcadores ou suas preferências, eles são criptografados no seu dispositivo: não podemos lê-los.",
    "As métricas técnicas não gravam cookies de rastreamento nem armazenam seu endereço IP.",
  ];

  const HEADING = "flex scroll-mt-[calc(var(--header-bottom)+1.5rem)] items-center gap-2 text-lg font-bold";
  const HEADING_ICON = "size-5 shrink-0 text-primary";

  const sections = [
    { id: "sur-votre-appareil", title: "No seu dispositivo" },
    { id: "preferences", title: "Preferências" },
    { id: "synchronisation", title: "Sincronização" },
    { id: "adresses-ip", title: "Endereços IP" },
    { id: "recherches", title: "Buscas" },
    { id: "hebergement", title: "Hospedagem" },
    ...(FEATURES.news || FEATURES.donations ? [{ id: "dons", title: "Apoio" }] : []),
    { id: "contact", title: "Contato" },
  ];
  const { currentId, follow } = useCurrentSection(sections.map(({ id }) => id), { anchors: true });
</script>

<template>
  <article class="space-y-8">
    <PageHeader
      title="Seus dados"
      subtitle="O que a aplicação DDGP guarda dos seus dados, onde e por quanto tempo."
    />

    <div class="relative space-y-8">
      <nav
        aria-labelledby="sommaire"
        class="absolute start-full top-0 ms-12 hidden h-full w-56 xl:block"
      >
        <div class="sticky top-[calc(var(--header-bottom)+1.5rem)]">
          <p
            id="sommaire"
            class="mb-2 px-2.5 text-xs font-semibold uppercase tracking-wide text-muted"
          >
            Sumário
          </p>
          <ul class="space-y-1">
            <li
              v-for="{ id, title } in sections"
              :key="id"
            >
              <NuxtLink
                :to="{ hash: `#${id}` }"
                :aria-current="currentId === id ? 'location' : undefined"
                class="block truncate rounded-md px-2.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-(--ui-border-inverted)"
                :class="currentId === id ? 'bg-(--app-page-active) font-semibold text-highlighted' : 'text-muted hover:bg-(--app-page-hover) hover:text-highlighted'"
                @click="follow(id)"
              >{{ title }}</NuxtLink>
            </li>
          </ul>
        </div>
      </nav>

      <section
        aria-labelledby="en-bref"
        class="rounded-lg bg-primary/5 p-4 ring-1 ring-primary/15 md:p-6"
      >
        <h2
          id="en-bref"
          class="font-semibold"
        >
          Em resumo
        </h2>
        <ul class="mt-3 space-y-2">
          <li
            v-for="point in summary"
            :key="point"
            class="flex gap-2"
          >
            <UIcon
              name="i-lucide-check"
              class="mt-1 size-4 shrink-0 text-primary"
            />
            {{ point }}
          </li>
        </ul>
      </section>

      <section
        aria-labelledby="sur-votre-appareil"
        class="space-y-3"
      >
        <h2
          id="sur-votre-appareil"
          :class="HEADING"
        >
          <UIcon
            name="i-lucide-monitor-smartphone"
            :class="HEADING_ICON"
          />
          No seu dispositivo
        </h2>
        <p>
          Seus favoritos e o histórico dos verbetes consultados são gravados no seu navegador
          (IndexedDB), apenas no seu dispositivo, até que você os apague. Alguns navegadores
          removem automaticamente dados de sites quando falta espaço de armazenamento: exporte
          seus favoritos ou ative a sincronização para não perdê-los.
        </p>
      </section>

      <section
        aria-labelledby="preferences"
        class="space-y-3"
      >
        <h2
          id="preferences"
          :class="HEADING"
        >
          <UIcon
            name="i-lucide-sliders-horizontal"
            :class="HEADING_ICON"
          />
          Preferências
        </h2>
        <p>
          Suas preferências (tema, fonte, tamanho e espessura do texto, transliteração, busca e
          exibição dos favoritos) são guardadas em um cookie funcional, gravado apenas quando você
          altera um ajuste e mantido por treze meses. Nosso servidor o lê para exibir as páginas
          com suas configurações. O tema também é guardado em um segundo cookie, mantido por um ano,
          para que as páginas carreguem já no tema escolhido.
        </p>
        <p>
          O estado da interface (etiqueta ativa, avisos ocultados, formatos de citação escolhidos)
          é mantido no armazenamento local do seu navegador. Esses dados não contêm nenhum
          identificador pessoal e servem apenas ao funcionamento da aplicação.
        </p>
        <p>
          A data de cada modificação das suas preferências também é guardada no seu navegador para
          permitir a sincronização, caso você a ative.
        </p>
      </section>

      <section
        aria-labelledby="synchronisation"
        class="space-y-3"
      >
        <h2
          id="synchronisation"
          :class="HEADING"
        >
          <UIcon
            name="i-lucide-cloud-upload"
            :class="HEADING_ICON"
          />
          Sincronização
        </h2>
        <p>
          Baseada na arquitetura livre do projeto <em>bailly.app</em>, a sincronização opcional do
          DDGP criptografa seus marcadores e as preferências escolhidas diretamente no seu
          dispositivo antes do envio, usando uma chave de doze palavras que somente você possui.
          Nenhuma conta é necessária: o servidor mantém apenas uma cópia cifrada, ilegível para a
          equipe, sem seu nome nem seu e-mail. Por isso, também não é possível recuperar uma chave
          perdida.
        </p>
        <ul class="list-disc space-y-2 ps-5 marker:text-muted">
          <li>
            A cópia on-line é apagada após dezoito meses sem nenhuma sincronização (seus
            dispositivos mantêm a cópia local), e os metadados técnicos do compartimento
            (identificador e datas) são removidos após três anos.
          </li>
          <li>
            Como proteção contra abusos, um compartimento criado em meio a muitos outros a partir
            de um mesmo endereço no mesmo dia e nunca acessado novamente é apagado após trinta
            dias; o uso comum não é afetado.
          </li>
          <li>
            Você também pode apagar seus dados on-line a qualquer momento pela janela de
            sincronização.
          </li>
        </ul>
        <p>
          Um cookie funcional, sem identificador, registra apenas se a sincronização está ativa
          neste dispositivo (e para quais dados), sendo criado na ativação e removido na
          desativação.
        </p>
      </section>

      <section
        aria-labelledby="adresses-ip"
        class="space-y-3"
      >
        <h2
          id="adresses-ip"
          :class="HEADING"
        >
          <UIcon
            name="i-lucide-fingerprint"
            :class="HEADING_ICON"
          />
          Endereços IP
        </h2>
        <p>
          Para limitar abusos, o servidor contabiliza diariamente os envios de sincronização de
          cada endereço IP usando apenas um pseudônimo criptográfico renovado a cada dia e
          apagado após dois dias. Os registros técnicos da aplicação não armazenam seu endereço IP
          completo.
        </p>
      </section>

      <section
        aria-labelledby="recherches"
        class="space-y-3"
      >
        <h2
          id="recherches"
          :class="HEADING"
        >
          <UIcon
            name="i-lucide-search"
            :class="HEADING_ICON"
          />
          Buscas
        </h2>
        <p>
          As buscas e os verbetes do dicionário são servidos pela API do DDGP, que não mantém
          histórico individualizado das suas consultas além dos registros técnicos efêmeros
          necessários à estabilidade do serviço.
        </p>
      </section>

      <section
        aria-labelledby="hebergement"
        class="space-y-3"
      >
        <h2
          id="hebergement"
          :class="HEADING"
        >
          <UIcon
            name="i-lucide-server"
            :class="HEADING_ICON"
          />
          Hospedagem
        </h2>
        <p>
          O Dicionário Digital Grego-Português (DDGP) é mantido no âmbito da FCLAr/UNESP e
          hospedado em infraestrutura em nuvem (Hugging Face Spaces e Cloudflare).
        </p>
      </section>

      <section
        aria-labelledby="contact"
        class="space-y-3"
      >
        <h2
          id="contact"
          :class="HEADING"
        >
          <UIcon
            name="i-lucide-mail"
            :class="HEADING_ICON"
          />
          Contato
        </h2>
        <p>
          Para qualquer dúvida sobre seus dados ou sobre o funcionamento da sincronização,
          escreva para
          <a
            href="mailto:anise.ferreira@unesp.br"
            class="link"
          >anise.ferreira@unesp.br</a>. Como não vinculamos nenhuma cópia on-line a uma pessoa
          identificável, a exclusão dos seus dados sincronizados é feita diretamente na janela de
          sincronização, com sua chave.
        </p>
      </section>
    </div>
  </article>
</template>
