<script setup lang="ts">
  import { renderSVG } from "uqr";
  import type { SyncActionResult, SyncSections } from "~/stores/sync";
  import { SYNC_BUSY_MESSAGE } from "~/sync/lockerClient";
  import { DEFAULT_SYNCED_PREFERENCES, SYNCABLE_PREFERENCES, type SyncablePreference } from "~/utils/preferences";
  import { toastTitle } from "~/utils/toastTitle";

  const open = defineModel<boolean>("open", { default: false });

  const props = defineProps<{
    /**
     * The type of data of the page that opens the window: only it is shown
     * (the key, common to both, synchronizes the other where it is enabled).
     */
    scope: "bookmarks" | "preferences";
    /**
     * A key received through a link (`/signets#sync=…`, `/préférences#sync=…`),
     * to join.
     */
    linkSecret?: Uint8Array<ArrayBuffer> | null;
    /**
     * Where the window opens, once the type of data is synchronized (cf.
     * the card of the preferences page): its state (by default), its
     * stopping, the key, or the preferences synchronized (alone: the state
     * and the actions are on the card). Opened there, « Annuler », « Retour »
     * close it.
     */
    startView?: "status" | "stop" | "key" | "preferences";
  }>();

  /**
   * The words of the window, after its type of data.
   */
  const texts = computed(() => props.scope === "bookmarks"
    ? {
      data: "seus marcadores",
      Data: "Seus marcadores",
      upToDate: "Marcadores atualizados",
      synced: "Marcadores sincronizados.",
      intro: "Acesse seus marcadores em todos os seus dispositivos (computador, celular…), sem criar conta.",
      joined: "Os marcadores deste dispositivo e os dos seus outros dispositivos serão reunidos.",
      add: "Sincronizar também seus marcadores",
      addDescription: "Com a chave das suas preferências: os marcadores deste dispositivo e os dos seus outros dispositivos serão reunidos.",
      disabled: "Sincronização de marcadores desativada neste dispositivo",
      stopDevice: "Seus marcadores permanecem neste dispositivo e on-line para seus outros dispositivos. Para reativar a sincronização, será necessária a chave: os marcadores on-line serão restaurados neste dispositivo, mesmo os que tiverem sido excluídos nesse meio-tempo.",
      stopDeviceKept: "Seus marcadores permanecem neste dispositivo e on-line para seus outros dispositivos. Para sincronizá-los novamente: «Sincronizar também seus marcadores»; os marcadores on-line serão restaurados neste dispositivo, mesmo os que tiverem sido excluídos nesse meio-tempo.",
      otherStays: "Suas preferências continuam sincronizadas.",
      status: "Para acessar seus marcadores em outro dispositivo (celular, tablet…), adicione-o com sua chave. Lembre-se também de salvá-la fora do navegador.",
      emptied: "Por falta de atividade, o servidor havia apagado seus marcadores on-line: os deste dispositivo os substituem. Seus outros dispositivos adicionarão os deles na próxima sincronização.",
    }
    : {
      data: "suas preferências",
      Data: "Suas preferências",
      upToDate: "Preferências atualizadas",
      synced: "Preferências sincronizadas.",
      intro: "Acesse suas preferências em todos os seus dispositivos (computador, celular…), sem criar conta.",
      joined: "Este dispositivo sincronizará as mesmas preferências dos seus outros dispositivos, cada uma com seu ajuste mais recente.",
      add: "Sincronizar também suas preferências",
      addDescription: "Com a chave dos seus marcadores: as mesmas preferências dos seus outros dispositivos, se sincronizarem, cada uma com seu ajuste mais recente.",
      disabled: "Sincronização de preferências desativada neste dispositivo",
      stopDevice: "Suas preferências permanecem configuradas neste dispositivo e on-line para seus outros dispositivos.",
      stopDeviceKept: "Suas preferências permanecem configuradas neste dispositivo e on-line para seus outros dispositivos.",
      otherStays: "Seus marcadores continuam sincronizados.",
      status: "Para acessar suas preferências em outro dispositivo (celular, tablet…), adicione-o com sua chave. Lembre-se também de salvá-la fora do navegador.",
      emptied: "Por falta de atividade, o servidor havia apagado suas preferências on-line: as deste dispositivo as substituem.",
    });

  /**
   * The preferences that can be synchronized, as offered.
   */
  const preferenceLabels: Record<SyncablePreference, { label: string; description?: string }> = {
    theme: { label: "Tema" },
    transliterateGreek: { label: "Grego transliterado" },
    readingFont: { label: "Fonte" },
    readingSize: { label: "Tamanho do texto" },
    readingWeight: { label: "Espessura do texto" },
    inflectedForms: { label: "Formas flexionadas" },
    inputMode: { label: "Entrada", description: "Beta code ou transliteração: conforme o teclado de cada dispositivo." },
    bookmarksDisplay: { label: "Exibição dos favoritos", description: "Trechos ou lemas: conforme a tela de cada dispositivo." },
    tagSort: { label: "Ordenação das etiquetas" },
  };

  type View = "intro" | "join" | "key" | "status" | "stop" | "delete" | "preferences";

  /**
   * The number of words of a key (cf. `~/sync/key`, loaded only to join: it
   * contains the list of words).
   */
  const SYNC_KEY_WORD_COUNT = 12;

  const syncStore = useSyncStore();
  const {
    enabled,
    syncedBookmarks,
    syncedPreferences,
    remoteSections,
    status,
    error,
    errorNeedsAction,
    errorSection,
    clockWrong,
    clockSkew,
    supported,
  } = storeToRefs(syncStore);

  /**
   * Whether the latest synchronization failed for the type of data of the
   * window (the other may be the only one concerned).
   */
  const scopeError = computed(() => status.value === "error" && (errorSection.value === null || errorSection.value === props.scope));

  /**
   * The latest error of the synchronization, if it concerns the type of data
   * of the window.
   */
  /**
   * The error of a synchronization that will be tried again by itself (the
   * server unreachable, busy…): told in the state's block.
   */
  const pendingError = computed((): string | null => (scopeError.value && !errorNeedsAction.value ? error.value : null));

  const scopedError = computed(() => (errorSection.value === null || errorSection.value === props.scope ? error.value : null));

  /**
   * Whether this device synchronizes the type of data of the window (the key
   * may synchronize the other one only).
   */
  const scopeEnabled = computed(() => (props.scope === "bookmarks" ? syncedBookmarks.value : syncedPreferences.value.length > 0));

  /**
   * The preferences chosen: those synchronized, once enabled (changed at
   * once); otherwise, those offered checked.
   */
  const chosenPreferences = ref<SyncablePreference[]>([...DEFAULT_SYNCED_PREFERENCES]);
  const preferenceItems = computed(() => SYNCABLE_PREFERENCES.map((value) => {
    // At least one: to synchronize none, the synchronization is stopped.
    const last = chosenPreferences.value.length === 1 && chosenPreferences.value[0] === value;
    return {
      value,
      ...preferenceLabels[value],
      ...(last ? { description: "Pelo menos uma preferência permanece marcada: para não sincronizar nenhuma, interrompa a sincronização." } : {}),
      disabled: last,
    };
  }));

  /**
   * The preferences chosen, as a sentence (e.g. « la police, le grec
   * translittéré et le tri des étiquettes »).
   */
  const preferencePhrases: Record<SyncablePreference, string> = {
    theme: "o tema",
    transliterateGreek: "o grego transliterado",
    readingFont: "a fonte",
    readingSize: "o tamanho do texto",
    readingWeight: "a espessura do texto",
    inflectedForms: "as formas flexionadas",
    inputMode: "a entrada",
    bookmarksDisplay: "a exibição dos favoritos",
    tagSort: "a ordenação das etiquetas",
  };
  const chosenSummary = computed((): string => new Intl.ListFormat("pt-BR", { type: "conjunction" })
    .format(SYNCABLE_PREFERENCES.filter(key => chosenPreferences.value.includes(key)).map(key => preferencePhrases[key])));

  /**
   * Whether the preferences' boxes are shown before enabling (cf. the
   * intro).
   */
  const customizing = ref(false);

  /**
   * The preferences on two columns, in the order of the preferences page
   * (row by row); on one on a small screen.
   */
  const preferencesUi = { fieldset: "grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2" };

  /**
   * The types of data to synchronize once the window's is enabled: added to
   * those this device synchronizes, if any (e.g. when the key is replaced).
   */
  const sectionsToSync = (): SyncSections => {
    const current = enabled.value
      ? { bookmarks: syncedBookmarks.value, preferences: syncedPreferences.value }
      : { bookmarks: false, preferences: [] };
    return props.scope === "bookmarks"
      ? { ...current, bookmarks: true }
      : { ...current, preferences: [...chosenPreferences.value] };
  };

  /**
   * Whether the preferences synchronized have been changed (once enabled),
   * and are yet to be applied.
   */
  const preferencesPending = ref(false);

  /**
   * Changes the preferences synchronized, once enabled: applied when the
   * window closes (or leaves the view), in one synchronization (cf.
   * `applyPreferences`), rather than at each box ticked (a few ticks in a row
   * made as many requests, which the rate limiting rule of Cloudflare
   * refused).
   */
  const setPreferences = (keys: SyncablePreference[]) => {
    chosenPreferences.value = keys;
    if (scopeEnabled.value && keys.length) preferencesPending.value = true;
  };

  /**
   * Applies the preferences chosen, if changed: a failure (e.g. the server
   * busy) is told by a toast, the choice being kept on this device and sent
   * with the next synchronization.
   */
  const applyPreferences = (): void => {
    if (!preferencesPending.value) return;
    preferencesPending.value = false;
    const keys = [...chosenPreferences.value];
    void syncStore.setSections({ bookmarks: syncedBookmarks.value, preferences: keys }).then((result) => {
      if (result.state === "error") toast.add({ title: toastTitle(result.message), icon: "i-lucide-cloud-off", color: "warning" });
    }).catch((e: unknown) => {
      console.error(e);
    });
  };

  /**
   * How wrong this device's clock seems, e.g. « 3 jours » (cf. `clockWrong`).
   */
  const clockGap = computed(() => {
    const hours = Math.round(Math.abs(clockSkew.value) / 3_600_000);
    return hours >= 48 ? `${Math.round(hours / 24)} dias` : `${hours} horas`;
  });
  const toast = useToast();

  const view = ref<View>("intro");
  const words = ref<string[]>([]);
  const busy = ref(false);

  /**
   * Whether the key is shown from the state of the synchronization (to add a
   * device), rather than right after enabling it (to keep it first).
   */
  const keyFromStatus = ref(false);

  /**
   * Whether the words (and the QR code) are shown: from the state of the
   * synchronization, only once asked (someone may see the screen, e.g. a
   * shared computer); right after enabling it, at once.
   */
  const keyRevealed = ref(true);

  /**
   * The two uses of the key: adding a device (the QR code and the words,
   * shown on the screen) and keeping it (the recovery kit, a copy: without
   * showing it).
   */
  type KeyTab = "device" | "save";
  const keyTab = ref<KeyTab>("save");
  // Keeping the key comes first (the first step, after enabling); the labels
  // are short enough for one line on mobile.
  const keyTabs = [
    { label: "Salvar", value: "save" },
    { label: "Adicionar um dispositivo", value: "device" },
  ];

  /**
   * Shows the key: right after enabling the synchronization, to keep it
   * first; from its state, to add a device or keep it.
   */
  // Leaving a tab hides the key again: shown only while asked for.
  watch(keyTab, () => {
    keyRevealed.value = false;
  });

  /**
   * Whether the key of the view was drawn here just now (`enable`), rather
   * than reached otherwise (from the state, or another key): « J'avais déjà
   * une clé » may only revoke such a key, whose locker holds this device's
   * data alone (cf. `hadKey`).
   */
  const keyJustCreated = ref(false);

  /**
   * Whether the key has left the window since (another device may have it):
   * shown on the screen to add a device (its tab, the key revealed), copied,
   * shared, or written in a recovery kit.
   */
  const keyShown = ref(false);
  watch([keyTab, keyRevealed, view], () => {
    if (view.value === "key" && keyTab.value === "device" && keyRevealed.value) keyShown.value = true;
  });

  const showKey = async (fromStatus = false, tab: KeyTab = "save"): Promise<void> => {
    words.value = await syncStore.words();
    if (fromStatus) keyJustCreated.value = false;
    else keyShown.value = false;
    keyFromStatus.value = fromStatus;
    keyTab.value = tab;
    await nextTick();
    keyRevealed.value = !fromStatus;
    view.value = "key";
  };

  const titles = computed((): Record<View, string> => ({
    intro: props.scope === "bookmarks" ? "Sincronizar seus marcadores" : "Sincronizar suas preferências",
    join: "Entrar na sincronização",
    key: "Sua chave de sincronização",
    status: props.scope === "bookmarks" ? "Sincronização de marcadores" : "Sincronização de preferências",
    stop: "Interromper a sincronização?",
    delete: "Revogar esta chave?",
    preferences: "Preferências sincronizadas",
  }));

  /**
   * The error of an action, explained to the user.
   */
  const actionError = ref<string | null>(null);

  /**
   * Whether the action failed for the network's sake (the server
   * unreachable, busy, or its daily budget spent): a warning, not an error;
   * and whether to tell to try again (nothing retries an action of the
   * window by itself), unless the message tells when.
   */
  const actionWarning = ref(false);
  const actionRetry = ref(false);

  /**
   * A busy server (Cloudflare's rate limiting): its message, which promises
   * a retry, asks to try again here.
   */
  const BUSY_RETRY = "O servidor de sincronização está muito ocupado: tente novamente em alguns segundos.";
  const explain = (message: string): string => (message === SYNC_BUSY_MESSAGE ? BUSY_RETRY : message);

  /**
   * Shows the failure of an action (not the key's, cf. `join`).
   */
  const showFailure = (result: Extract<SyncActionResult, { state: "error" }>): void => {
    const cause = "cause" in result ? result.cause : undefined;
    actionError.value = explain(result.message);
    actionWarning.value = cause === "network" || cause === "quota";
    actionRetry.value = cause === "network" && result.message !== SYNC_BUSY_MESSAGE;
  };

  /**
   * Runs an action of the window: busy meanwhile, and any unexpected error
   * shown (rather than nothing happening).
   */
  const run = async (action: () => Promise<void>): Promise<void> => {
    busy.value = true;
    actionError.value = null;
    actionWarning.value = false;
    actionRetry.value = false;
    try {
      await action();
    } catch (e: unknown) {
      console.error(e);
      actionError.value = `Ocorreu um erro inesperado. ${texts.value.Data} permanecem neste dispositivo.`;
    } finally {
      busy.value = false;
    }
  };

  /**
   * The synchronization just enabled (a new key kept, a key joined, a type
   * of data added; a toast tells it): back to the page, whose cards and
   * clouds show it — the state's view only if something is wrong (the first
   * synchronization failed, or the clock is off), to say what.
   */
  function afterEnabling(): void {
    if (scopeError.value || clockWrong.value) view.value = "status";
    else open.value = false;
  }

  const enable = () => run(async () => {
    const result = await syncStore.enable(sectionsToSync());
    if (result.state === "error") {
      showFailure(result);
      return;
    }
    keyJustCreated.value = true;
    await showKey();
  });

  /**
   * Adds the type of data of the window to those this device synchronizes
   * with its key.
   */
  const addScope = () => run(async () => {
    const result = await syncStore.setSections(sectionsToSync());
    linkKey.value = null;
    if (result.state === "error") {
      // Enabled all the same (e.g. offline: synchronized later, the
      // message saying so); otherwise, to be tried again.
      actionError.value = scopeEnabled.value ? result.message : explain(result.message);
      actionWarning.value = !scopeEnabled.value && result.message === SYNC_BUSY_MESSAGE;
      if (scopeEnabled.value) view.value = "status";
      return;
    }
    toast.add({ title: "Sincronização ativada", icon: "i-lucide-circle-check", color: "success" });
    afterEnabling();
  });

  /* Joining: the words typed (or pasted), or the key of a link. */

  const joinText = ref("");
  const joinError = ref<string | null>(null);
  const keyModule = ref<typeof import("~/sync/key") | null>(null);

  watch(view, async (value) => {
    if (value === "join" && !keyModule.value) keyModule.value = await import("~/sync/key");
  }, { immediate: true });

  const typedWords = computed(() => keyModule.value?.splitWords(joinText.value) ?? []);
  /**
   * The first word typed that is not in the list: the last one too, while it
   * is being typed, as soon as no word of the list starts like it (more
   * letters would not make it one).
   */
  const unknownWord = computed(() => {
    const module = keyModule.value;
    if (!module) return null;
    const words = typedWords.value;
    const typing = /\s$/.test(joinText.value) ? -1 : words.length - 1;
    return words.find((word, i) => (i === typing ? !module.suggestWords(word, 1).length : !module.resolveWord(word))) ?? null;
  });

  /**
   * Whether the words typed make a key that can be tried: twelve words, each
   * recognized (its first 4 letters suffice, cf. `resolveWord`), so that the
   * key can be sent as soon as the last one is (its checksum is checked
   * then).
   */
  const keyReady = computed(() => {
    const module = keyModule.value;
    return Boolean(module)
      && typedWords.value.length === SYNC_KEY_WORD_COUNT
      && typedWords.value.every(word => module!.resolveWord(word));
  });

  /**
   * Enter sends the key once it is ready, instead of starting a new line
   * (the words may be separated by line breaks); Shift+Enter still does.
   */
  const onJoinEnter = (event: KeyboardEvent): void => {
    // Safari ends a composition with an Enter whose `isComposing` is false,
    // but whose `keyCode` is 229 (its only sign).
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- See above.
    const composing = event.isComposing || event.keyCode === 229;
    if (!keyReady.value || event.shiftKey || composing || busy.value) return;
    event.preventDefault();
    (event.target as HTMLTextAreaElement).form?.requestSubmit();
  };

  /**
   * The key of the link, while it has not been used: once joined (or once
   * the user goes elsewhere in the window), "J'ai déjà une clé" asks for the
   * words.
   */
  const linkKey = shallowRef<Uint8Array<ArrayBuffer> | null>(null);

  watch(view, (value) => {
    if (value !== "join") linkKey.value = null;
  });

  /**
   * Whether the key of the link is already this device's (for this type, or
   * the other one only: this one is then added).
   */
  const sameKey = computed(() => Boolean(linkKey.value && enabled.value && syncStore.hasKey(linkKey.value)));

  /**
   * Joins with the words typed or the key of the link (which replaces this
   * device's key, if any, once the first synchronization succeeded).
   */
  const join = () => run(async () => {
    joinError.value = null;
    const result = await syncStore.join(linkKey.value ?? typedWords.value, sectionsToSync());
    if (result.state === "error") {
      // On the words' field, only what is wrong with the key; the server's
      // failures (the words being right as far as known) under it.
      if ("cause" in result && result.cause === "key") joinError.value = result.message;
      else showFailure(result);
      return;
    }
    linkKey.value = null;
    toast.add({
      title: "Synchronisation activée",
      // The key is valid, but the server had emptied its locker.
      description: result.data.emptied
        ? texts.value.emptied
        : undefined,
      icon: "i-lucide-circle-check",
      color: "success",
      duration: result.data.emptied ? 15_000 : undefined,
    });
    afterEnabling();
  });

  /* The key, outside of the browser. */

  const link = computed(() => (import.meta.client ? syncStore.link(window.location.origin, props.scope) : null));
  const qrCode = computed(() => (view.value === "key" && link.value
    ? renderSVG(link.value, { border: 2, ecc: "M", whiteColor: "#fff", blackColor: "#000" })
    : ""));

  const numberedWords = (): string =>
    words.value.map((word, i) => `${String(i + 1).padStart(2, " ")}. ${word}`).join("\n");

  const downloadRecoveryKit = (): void => {
    const text = [
      "DDGP — chave de sincronização",
      "",
      numberedWords(),
      "",
      "Para acessar seus marcadores ou suas preferências em outro dispositivo:",
      "abra o DDGP, página «Favoritos» ou «Preferências», botão",
      "«Sincronização» > «Já tenho uma chave» e insira estas doze",
      "palavras na ordem.",
      ...(link.value ? ["", "Ou abra este link no outro dispositivo:", link.value] : []),
      "",
      "Guarde este documento em local seguro: quem possuir estas palavras pode ler e",
      "alterar seus marcadores e suas preferências.",
      "",
      "A cópia on-line é apagada após 18 meses sem nenhuma sincronização",
      "(seus dispositivos mantêm a cópia local).",
      "",
    ].join("\n");

    keyShown.value = true;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "ddgp-chave-de-sincronizacao.txt";
    anchor.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 0);
  };

  /**
   * Whether the words have just been copied (shown for a moment).
   */
  const copied = ref(false);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;

  /** Copies the words; whether it could (cf. `CopyBox`). */
  const copyWords = async (): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(words.value.join(" "));
      keyShown.value = true;
      copied.value = true;
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => {
        copied.value = false;
      }, 2_000);
      toast.add({ title: "Chave copiada", icon: "i-lucide-circle-check", color: "success" });
      return true;
    } catch {
      toast.add({ title: "Não foi possível copiar a chave", icon: "i-lucide-circle-alert", color: "error" });
      return false;
    }
  };

  const canShare = import.meta.client && typeof navigator.share === "function";
  const shareWords = async (): Promise<void> => {
    try {
      await navigator.share({ title: "Chave de sincronização do DDGP", text: numberedWords() });
      keyShown.value = true;
    } catch {
      // Cancelled.
    }
  };

  /* Status. */

  const { lastSync, syncingShown, manualSync, syncNow } = useSyncActivity();

  /**
   * Whether this device synchronizes the other type of data too (it goes on
   * when the window's is stopped on this device).
   */
  const otherEnabled = computed(() => (props.scope === "bookmarks" ? syncedPreferences.value.length > 0 : syncedBookmarks.value));

  /**
   * What the locker holds, as last read (the deletion deletes it all).
   */
  const onlineData = computed((): string => {
    const bookmarks = remoteSections.value.includes("bookmarks") || syncedBookmarks.value;
    const preferences = remoteSections.value.includes("preferences") || syncedPreferences.value.length > 0;
    if (bookmarks && preferences) return "seus marcadores e suas preferências";
    return preferences ? "suas preferências" : "seus marcadores";
  });

  /**
   * Stopping concerns the window's type of data, on this device only. Deleting
   * the online copy (every device stops, for both types of data: the locker
   * is the key's) is the key's action, from its view (« Révoquer cette
   * clé… »): not a choice beside the stop, whose scope it would not share.
   */
  const stopText = computed((): string =>
    otherEnabled.value ? `${texts.value.stopDeviceKept} ${texts.value.otherStays}` : texts.value.stopDevice);

  /**
   * The key kept, once the synchronization is enabled: the window closes, a
   * toast confirming it (its state's view would only repeat it), unless the
   * first synchronization failed meanwhile, or found the device's clock wrong
   * (its state's view explains it).
   */
  const keyKept = (): void => {
    if (!scopeError.value && !clockWrong.value) {
      toast.add({ title: "Sincronização ativada neste dispositivo", icon: "i-lucide-circle-check", color: "success" });
    }
    afterEnabling();
  };

  const disable = () => run(async () => {
    const other = otherEnabled.value;
    await syncStore.disable(props.scope);
    toast.add({
      title: other ? texts.value.disabled : "Sincronização desativada neste dispositivo",
      icon: "i-lucide-circle-check",
      color: "success",
    });
    // Back to the page (the toast tells it): not to the invitation to
    // synchronize again.
    open.value = false;
  });

  /**
   * The view the window opened on: going back from it closes the window.
   */
  const openedOn = ref<View>("intro");

  /**
   * Goes back to the state of the synchronization, or closes the window
   * when it opened on the current view.
   */
  const back = (): void => {
    if (openedOn.value === view.value) open.value = false;
    else view.value = "status";
  };

  // Each opening starts from the state of the synchronization (declared last:
  // it runs at once when the window is created open, e.g. from a link).
  watch(open, (isOpen) => {
    if (!isOpen) {
      applyPreferences();
      return;
    }
    joinText.value = "";
    joinError.value = null;
    actionError.value = null;
    actionWarning.value = false;
    actionRetry.value = false;
    keyJustCreated.value = false;
    linkKey.value = props.linkSecret ?? null;
    customizing.value = false;
    chosenPreferences.value = syncedPreferences.value.length ? [...syncedPreferences.value] : [...DEFAULT_SYNCED_PREFERENCES];
    if (linkKey.value) view.value = "join";
    else if (props.startView === "key" && enabled.value) {
      // At once (not after the words, read meanwhile: hidden until asked).
      keyFromStatus.value = true;
      keyTab.value = "device";
      keyRevealed.value = false;
      view.value = "key";
      void syncStore.words().then((value) => {
        words.value = value;
      });
    } else if (props.startView === "stop" && scopeEnabled.value) view.value = "stop";
    else if (props.startView === "preferences" && scopeEnabled.value) view.value = "preferences";
    else view.value = scopeEnabled.value ? "status" : "intro";
    openedOn.value = view.value;
  }, { immediate: true });

  // Leaving the view of the choice, or the window removed (e.g. another
  // page): the choice applied as well.
  watch(view, () => {
    applyPreferences();
  });
  onBeforeUnmount(applyPreferences);

  /**
   * « J'avais déjà une clé »: the synchronization was just enabled by
   * mistake (a new key created, while another device already has one). The
   * new key is revoked (the locker just created deleted, the key forgotten:
   * it only held this device's data, which stay here), and the words of the
   * other key asked for. Offered right after the creation only
   * (`keyJustCreated`), until the key leaves the window (`keyShown`:
   * another device may have joined it). The new key is revoked first: if
   * the other key's words are not given (the window closed, a wrong word),
   * the device stays without a key, as before enabling. The reverse order
   * (joining first, then deleting the old locker) would need to keep the
   * abandoned key's credentials.
   */
  const hadKey = () => run(async () => {
    const result = await syncStore.deleteRemote();
    if (result.state === "error") {
      // The new key stays (nothing half done): to be tried again.
      actionError.value = explain(result.message);
      actionWarning.value = true;
      actionRetry.value = result.message !== SYNC_BUSY_MESSAGE;
      return;
    }
    keyJustCreated.value = false;
    joinText.value = "";
    joinError.value = null;
    linkKey.value = null;
    view.value = "join";
  });

  const deleteRemote = async (): Promise<void> => {
    busy.value = true;
    try {
      const result = await syncStore.deleteRemote();
      if (result.state === "error") {
        const isBusy = result.message === SYNC_BUSY_MESSAGE;
        toast.add({ title: toastTitle(explain(result.message)), icon: isBusy ? "i-lucide-cloud-off" : "i-lucide-circle-alert", color: isBusy ? "warning" : "error" });
        return;
      }
      toast.add({ title: "Dados excluídos do servidor", icon: "i-lucide-circle-check", color: "success" });
      view.value = "intro";
    } finally {
      busy.value = false;
    }
  };

  /**
   * The tiles of the ways in (a new key, a key already there, adding a type
   * to the key): lifted a little when hovered (a shadow, a step up; not with
   * reduced motion), pressed back; their icon in a round badge. The new key's
   * in the synchronization's Aegean blue (`secondary`), the other neutral.
   */
  const TILE = "flex w-full items-start gap-3 rounded-lg p-4 text-start ring-1 transition-[background-color,box-shadow,translate] duration-150 ease-out hover:shadow-md motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 active:shadow-none focus-visible:outline-2 disabled:opacity-75";
  const TILE_ACCENT = `${TILE} bg-secondary/10 ring-secondary/30 hover:bg-secondary/15 hover:ring-secondary/50 focus-visible:outline-secondary disabled:cursor-wait`;
  const TILE_NEUTRAL = `${TILE} bg-elevated/50 ring-accented hover:bg-(--app-card-hover) focus-visible:outline-inverted`;
  const BADGE = "flex size-10 shrink-0 items-center justify-center rounded-full";
</script>

<template>
  <UModal
    v-model:open="open"
    :title="titles[view]"
    :ui="{ footer: 'justify-end flex-wrap' }"
  >
    <template #body>
      <div class="space-y-4 text-sm">
        <UAlert
          v-if="!supported"
          color="warning"
          variant="subtle"
          icon="i-lucide-shield-alert"
          title="A sincronização exige uma conexão segura (https)."
        />

        <!-- Not enabled -->
        <template v-else-if="view === 'intro'">
          <UAlert
            v-if="actionError ?? scopedError"
            :color="actionError && !actionWarning ? 'error' : 'warning'"
            variant="subtle"
            :icon="actionError ? (actionWarning ? 'i-lucide-cloud-off' : 'i-lucide-circle-alert') : 'i-lucide-info'"
            :title="actionError ?? scopedError ?? undefined"
            :description="actionError && actionRetry ? 'Tente novamente em alguns instantes.' : undefined"
          />
          <p>
            {{ texts.intro }}
          </p>

          <!--
            The preferences to synchronize: those offered (by default),
            summed up; their boxes on request (« Personnaliser »), as they can
            be chosen later.
          -->
          <p v-if="scope === 'preferences'">
            <template v-if="enabled">
              As mesmas dos seus outros dispositivos, se sincronizarem; caso contrário: {{ chosenSummary }}.
            </template>
            <template v-else>
              Com uma nova chave, serão sincronizadas: {{ chosenSummary }}; com uma chave já utilizada,
              as dos seus outros dispositivos.
            </template>
            Você poderá alterar essa escolha depois, para todos os seus dispositivos. Os avisos que você ocultar também
            ficarão ocultos nos seus outros dispositivos.
            <button
              type="button"
              class="link link-secondary font-medium text-highlighted"
              :aria-expanded="customizing"
              aria-controls="sync-preferences-choice"
              @click="customizing = !customizing"
            >
              Personalizar
            </button>
          </p>
          <UCheckboxGroup
            v-if="scope === 'preferences' && customizing"
            id="sync-preferences-choice"
            color="secondary"
            :model-value="chosenPreferences"
            :items="preferenceItems"
            :ui="preferencesUi"
            legend="Preferências a sincronizar"
            @update:model-value="(keys) => setPreferences(keys as SyncablePreference[])"
          />

          <!-- The key already synchronizes the other type: this one is added. -->
          <button
            v-if="enabled"
            type="button"
            :class="TILE_ACCENT"
            :disabled="busy"
            @click="addScope"
          >
            <span :class="[BADGE, 'bg-secondary/15 text-secondary']">
              <UIcon
                :name="busy ? 'i-lucide-loader-circle' : 'i-lucide-cloud-upload'"
                class="size-5"
                :class="{ 'animate-spin': busy }"
              />
            </span>
            <span>
              <span class="block font-bold text-highlighted">{{ texts.add }}</span>
              <span class="mt-1 block font-semibold text-muted">{{ texts.addDescription }}</span>
            </span>
          </button>

          <!--
            The two ways in, as tiles (cf. `TILE`): each explains itself, and
            is large and apart enough not to be touched for the other. The
            first (a new key) in the synchronization's Aegean blue
            (`secondary`, as its button and card), the other neutral.
          -->
          <div
            v-else
            class="grid gap-4 sm:grid-cols-2"
          >
            <button
              type="button"
              :class="TILE_ACCENT"
              :disabled="busy"
              @click="enable"
            >
              <span :class="[BADGE, 'bg-secondary/15 text-secondary']">
                <UIcon
                  :name="busy ? 'i-lucide-loader-circle' : 'i-lucide-cloud-upload'"
                  class="size-5"
                  :class="{ 'animate-spin': busy }"
                />
              </span>
              <span>
                <span class="block font-bold text-secondary">Ativar a sincronização</span>
                <!--
                  The text's color drawn towards the blue (not the warm grey
                  of the neutral tile, dull on the blue).
                -->
                <span class="mt-1 block font-semibold text-[color-mix(in_oklab,var(--ui-text)_60%,var(--ui-secondary))]">Primeira vez: uma chave é criada para este dispositivo e seus
                  outros dispositivos.</span>
              </span>
            </button>
            <button
              type="button"
              :class="TILE_NEUTRAL"
              :disabled="busy"
              @click="view = 'join'"
            >
              <span :class="[BADGE, 'bg-accented/70 text-default']">
                <UIcon
                  name="i-lucide-key-round"
                  class="size-5"
                />
              </span>
              <span>
                <span class="block font-bold text-highlighted">Já tenho uma chave</span>
                <span class="mt-1 block font-semibold text-muted">Já ativada em outro dispositivo: insira sua chave ou
                  escaneie seu QR code.</span>
              </span>
            </button>
          </div>

          <p class="flex gap-2 text-muted">
            <UIcon
              name="i-lucide-calendar-clock"
              class="mt-0.5 size-4 shrink-0"
            />
            <!--
              What is kept online, and for how long: the privacy page's
              section, in a new tab (the window stays, the steps unbroken).
            -->
            <span>A cópia on-line é apagada após 18 meses sem nenhuma sincronização.
              <NuxtLink
                :to="`${encodeURI('/confidentialité')}#synchronisation`"
                target="_blank"
                rel="noopener"
                class="link link-secondary font-medium text-highlighted"
              >Saiba mais</NuxtLink></span>
          </p>
        </template>

        <!-- Join -->
        <template v-else-if="view === 'join'">
          <p v-if="sameKey && scopeEnabled">
            Este dispositivo já está sincronizado com a chave deste link.
          </p>
          <p v-else-if="sameKey">
            Este dispositivo já sincroniza {{ scope === "bookmarks" ? "suas preferências" : "seus marcadores" }} com a chave deste
            link. {{ texts.addDescription }}
          </p>
          <p v-else-if="linkKey">
            Ativar a sincronização neste dispositivo com a chave deste link? {{ texts.joined }}
          </p>
          <p v-else>
            {{ texts.joined }}
          </p>
          <UAlert
            v-if="enabled && !sameKey"
            color="warning"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            title="Este dispositivo já está sincronizado com outra chave."
            description="Seus dados passarão a ser sincronizados com a nova chave."
          />
          <form
            v-if="!linkKey"
            id="sync-join"
            class="space-y-2"
            @submit.prevent="join"
          >
            <UFormField
              label="As doze palavras da sua chave"
              help="Na ordem, separadas por espaços. Acentos e maiúsculas são opcionais; as 4 primeiras letras de cada palavra bastam."
              :error="joinError ?? (unknownWord ? `«${unknownWord}» não faz parte da lista.` : undefined)"
            >
              <!--
                Once the key is ready, the key drawn at the bottom right says
                that Enter sends it (a hint, not a button: the form's button
                is there; always there, transparent until then, so that the
                text keeps its width).
              -->
              <UTextarea
                v-model="joinText"
                color="secondary"
                :rows="3"
                autoresize
                autocomplete="off"
                autocapitalize="none"
                spellcheck="false"
                :enterkeyhint="keyReady ? 'go' : 'enter'"
                class="w-full"
                :ui="{ base: 'text-base md:text-sm', trailing: 'items-end pointer-events-none' }"
                @keydown.enter="onJoinEnter"
              >
                <template #trailing>
                  <UKbd
                    value="enter"
                    size="lg"
                    aria-hidden="true"
                    data-key-ready-hint
                    class="transition-opacity"
                    :class="keyReady ? 'opacity-100' : 'opacity-0'"
                  />
                </template>
              </UTextarea>
            </UFormField>
            <p class="text-muted tabular-nums">
              {{ typedWords.length }} palavra{{ typedWords.length > 1 ? "s" : "" }} de {{ SYNC_KEY_WORD_COUNT }}
            </p>
            <!-- For screen readers, the key drawn in the field, once ready. -->
            <span
              role="status"
              class="sr-only"
            >{{ keyReady ? "Chave completa: pressione Enter para entrar." : "" }}</span>
          </form>
          <!-- The key's error (from a link: no field), or the server's. -->
          <UAlert
            v-if="(linkKey && joinError) || actionError"
            :color="!(linkKey && joinError) && actionWarning ? 'warning' : 'error'"
            variant="subtle"
            :icon="!(linkKey && joinError) && actionWarning ? 'i-lucide-cloud-off' : 'i-lucide-circle-alert'"
            :title="(linkKey && joinError) || actionError || undefined"
            :description="!(linkKey && joinError) && actionRetry ? 'Tente novamente em alguns instantes.' : undefined"
          />
        </template>

        <!-- The key: to add a device, or to keep it -->
        <template v-else-if="view === 'key'">
          <!-- « J'avais déjà une clé » failed (cf. `hadKey`). -->
          <UAlert
            v-if="actionError"
            :color="actionWarning ? 'warning' : 'error'"
            variant="subtle"
            :icon="actionWarning ? 'i-lucide-cloud-off' : 'i-lucide-circle-alert'"
            :title="actionError"
            :description="actionRetry ? 'Réessayez dans quelques instants.' : undefined"
          />
          <UTabs
            v-model="keyTab"
            color="secondary"
            :items="keyTabs"
            :content="false"
            class="w-full"
          />

          <!-- Add a device: the QR code and the words, on the screen -->
          <template v-if="keyTab === 'device'">
            <p>
              No seu outro dispositivo, escaneie este QR code com a câmera ou insira as doze palavras
              («Sincronização» > «Já tenho uma chave»).
            </p>
            <!-- Hidden until asked: whoever sees the words can read and change the bookmarks. -->
            <div
              v-if="!keyRevealed"
              class="flex flex-col items-center gap-3 rounded-md bg-elevated p-6 text-center"
            >
              <UIcon
                name="i-lucide-eye-off"
                class="size-8 text-muted"
              />
              <p class="font-medium">
                Quem vir estas palavras pode ler e alterar seus marcadores e suas preferências.
                Não as exiba se alguém puder ver sua&nbsp;tela.
              </p>
              <UButton
                color="secondary"
                label="Exibir a chave"
                icon="i-lucide-eye"
                @click="keyRevealed = true"
              />
            </div>
            <template v-else>
              <!-- eslint-disable vue/no-v-html -- A generated SVG. -->
              <div
                class="mx-auto size-40 overflow-hidden rounded-md"
                role="img"
                aria-label="QR code da chave"
                v-html="qrCode"
              />
              <!-- eslint-enable vue/no-v-html -->
              <!-- A click on the words copies them (the button, for the keyboard). -->
              <CopyBox
                label="Copiar as palavras"
                copied-label="Palavras copiadas"
                :copy="copyWords"
              >
                <ol
                  class="grid grid-cols-2 gap-x-4 gap-y-1.5 font-medium sm:grid-cols-3"
                  aria-label="As doze palavras da chave"
                >
                  <li
                    v-for="(word, i) in words"
                    :key="i"
                    class="flex gap-1.5"
                  >
                    <span class="w-5 text-right text-muted tabular-nums">{{ i + 1 }}.</span>
                    <span>{{ word }}</span>
                  </li>
                </ol>
              </CopyBox>
            </template>
          </template>

          <!-- Keep the key: without showing it on the screen -->
          <template v-else>
            <p>
              Sua chave é uma sequência de <strong>doze palavras</strong>, que deve ser guardada na ordem. Conserve-a
              <strong>fora do navegador</strong>: ela permite recuperar {{ texts.data }} caso este navegador
              os apague, e ativar a sincronização nos seus outros dispositivos.
            </p>
            <div class="flex flex-col gap-2">
              <UButton
                color="secondary"
                label="Baixar kit de recuperação"
                icon="i-lucide-file-down"
                variant="outline"
                block
                @click="downloadRecoveryKit"
              />
              <UButton
                color="secondary"
                :label="copied ? 'Chave copiada' : 'Copiar a chave'"
                :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
                variant="outline"
                block
                @click="copyWords"
              />
              <UButton
                v-if="canShare"
                color="secondary"
                label="Compartilhar"
                icon="i-lucide-share"
                variant="outline"
                block
                @click="shareWords"
              />
            </div>
          </template>

          <p class="flex gap-2 border-t border-default pt-4 text-muted">
            <UIcon
              name="i-lucide-shield-alert"
              class="mt-0.5 size-4 shrink-0"
            />
            <span>
              Alguém pode ter visto sua chave? Interrompa a sincronização em todos os seus dispositivos e depois
              reative-a: uma nova chave será criada.
            </span>
          </p>
        </template>

        <!-- Enabled -->
        <template v-else-if="view === 'status'">
          <!-- The state; a synchronization can be run at once (they are automatic). -->
          <div class="flex items-center gap-3 rounded-md bg-elevated p-3">
            <UIcon
              :name="syncingShown ? 'i-lucide-refresh-cw' : scopeError ? 'i-lucide-cloud-off' : 'i-lucide-cloud-check'"
              class="size-6 shrink-0"
              :class="[syncingShown && 'animate-spin motion-reduce:animate-none', scopeError ? 'text-warning' : 'text-success']"
            />
            <div class="min-w-0 grow">
              <p class="font-semibold">
                {{ syncingShown ? "Sincronizando…" : scopeError ? "Sincronização pendente" : texts.upToDate }}
              </p>
              <!--
                Waiting for the server (unreachable, busy…): why, in the
                state itself; an error that asks for something is told apart
                (cf. below).
              -->
              <p class="text-muted">
                <template v-if="pendingError && !syncingShown">
                  {{ pendingError }} Suas alterações serão enviadas assim que possível.
                </template>
                <template v-else>
                  Sincronização ativada neste dispositivo.
                </template>
                <template v-if="lastSync">
                  Última sincronização: {{ lastSync }}.
                </template>
              </p>
            </div>
            <UTooltip :text="manualSync === 'done' ? 'Synchronisé' : 'Synchroniser maintenant'">
              <UButton
                :icon="manualSync === 'done' ? 'i-lucide-check' : manualSync === 'failed' ? 'i-lucide-circle-alert' : 'i-lucide-refresh-cw'"
                aria-label="Synchroniser maintenant"
                :color="manualSync === 'done' ? 'success' : manualSync === 'failed' ? 'warning' : 'neutral'"
                variant="ghost"
                :loading="manualSync === 'running'"
                :disabled="status === 'syncing' && manualSync !== 'running'"
                @click="syncNow"
              />
            </UTooltip>
            <!-- The outcome, for screen readers. -->
            <span
              class="sr-only"
              role="status"
            >{{ manualSync === "done" ? texts.synced : manualSync === "failed" ? "Não foi possível concluir a sincronização." : "" }}</span>
          </div>
          <UAlert
            v-if="scopeError && error && errorNeedsAction"
            color="warning"
            variant="subtle"
            icon="i-lucide-cloud-off"
            :title="error"
          />
          <UAlert
            v-if="clockWrong"
            color="warning"
            variant="subtle"
            icon="i-lucide-clock-alert"
            :title="`O relógio deste dispositivo parece estar ${clockSkew > 0 ? 'atrasado' : 'adiantado'} em ${clockGap}.`"
            description="Ajuste a data e a hora: caso contrário, suas alterações ou as dos seus outros dispositivos poderão ser ignoradas."
          />
          <UAlert
            v-if="actionError"
            :color="actionWarning ? 'warning' : 'error'"
            variant="subtle"
            :icon="actionWarning ? 'i-lucide-cloud-off' : 'i-lucide-circle-alert'"
            :title="actionError"
            :description="actionRetry ? 'Réessayez dans quelques instants.' : undefined"
          />
          <!-- The preferences synchronized, applied once the window closes. -->
          <UCheckboxGroup
            v-if="scope === 'preferences'"
            color="secondary"
            :model-value="chosenPreferences"
            :items="preferenceItems"
            :ui="preferencesUi"
            legend="Preferências sincronizadas"
            :disabled="busy"
            @update:model-value="(keys) => setPreferences(keys as SyncablePreference[])"
          />
          <p class="text-muted">
            {{ texts.status }}
          </p>
        </template>

        <!-- The preferences synchronized, alone (from the preferences page's card) -->
        <template v-else-if="view === 'preferences'">
          <UAlert
            v-if="actionError"
            :color="actionWarning ? 'warning' : 'error'"
            variant="subtle"
            :icon="actionWarning ? 'i-lucide-cloud-off' : 'i-lucide-circle-alert'"
            :title="actionError"
            :description="actionRetry ? 'Réessayez dans quelques instants.' : undefined"
          />
          <!-- (Its legend is the window's title.) -->
          <UCheckboxGroup
            color="secondary"
            :model-value="chosenPreferences"
            :items="preferenceItems"
            :ui="{ ...preferencesUi, legend: 'sr-only' }"
            legend="Preferências sincronizadas"
            :disabled="busy"
            @update:model-value="(keys) => setPreferences(keys as SyncablePreference[])"
          />
          <p class="text-muted">
            Esta escolha vale para todos os seus dispositivos sincronizados, assim como os avisos que você ocultar; ela
            é aplicada ao fechar esta janela. As preferências sincronizadas são marcadas com uma nuvem
            nesta página.
          </p>
        </template>

        <!-- Stop: on this device only, or everywhere -->
        <template v-else-if="view === 'stop'">
          <p>
            {{ stopText }}
          </p>
          <UAlert
            v-if="scopeError"
            color="warning"
            variant="subtle"
            icon="i-lucide-cloud-off"
            title="Não foi possível concluir a última sincronização."
            description="As alterações feitas neste dispositivo desde então não serão enviadas aos seus outros dispositivos."
          />
        </template>

        <!-- The key revoked: the online copy deleted, every device stopped -->
        <template v-else-if="view === 'delete'">
          <ul class="list-disc space-y-1.5 ps-5">
            <li>A cópia on-line de {{ onlineData }} será apagada, sem possibilidade de recuperação.</li>
            <li>A sincronização será interrompida em todos os seus dispositivos e esta chave não poderá mais ser usada.</li>
            <li>Cada dispositivo mantém seus dados locais.</li>
            <li>Para sincronizar novamente, ative a sincronização com uma nova chave.</li>
          </ul>
        </template>
      </div>
    </template>

    <template
      v-if="supported && view !== 'intro'"
      #footer
    >
      <!--
        Replacing this device's key (a link, or words, while it synchronizes
        with another): in gold, as the warning above it (a confirmation, with
        care: its bookmarks join the new key's for good; red is for what
        deletes). The buttons apart, as the stop's window: the way back on
        the left, the action on the right.
      -->
      <template v-if="view === 'join'">
        <UButton
          :label="linkKey ? 'Cancelar' : 'Voltar'"
          color="neutral"
          variant="outline"
          class="me-auto"
          @click="linkKey ? (open = false) : (view = scopeEnabled ? 'status' : 'intro')"
        />
        <UButton
          v-if="sameKey && scopeEnabled"
          color="secondary"
          label="Ver sincronização"
          @click="view = 'status'"
        />
        <UButton
          v-else-if="sameKey"
          color="secondary"
          :label="texts.add"
          :loading="busy"
          @click="addScope"
        />
        <UButton
          v-else-if="linkKey && enabled"
          color="warning"
          label="Substituir a chave"
          :loading="busy"
          @click="join"
        />
        <UButton
          v-else-if="linkKey"
          color="secondary"
          label="Ativar"
          :loading="busy"
          @click="join"
        />
        <UButton
          v-else
          :color="enabled ? 'warning' : 'secondary'"
          type="submit"
          form="sync-join"
          :label="enabled ? 'Substituir a chave' : 'Entrar'"
          :loading="busy"
          :disabled="!keyReady"
        />
      </template>

      <template v-else-if="view === 'key'">
        <!--
          Revoking the key: when it was opened to be managed. Right after its
          creation, undoing it instead, for whoever already had a key (cf.
          `hadKey`), until it is shown to add a device.
        -->
        <UButton
          v-if="keyFromStatus"
          label="Revogar esta chave…"
          color="neutral"
          variant="ghost"
          class="me-auto"
          @click="view = 'delete'"
        />
        <UTooltip
          v-else-if="keyJustCreated && !keyShown"
          :text="`La clé créée à l'instant sera révoquée. ${texts.Data} restent sur cet appareil.`"
        >
          <UButton
            label="Eu já tinha uma chave"
            color="neutral"
            variant="ghost"
            class="me-auto"
            :loading="busy"
            @click="hadKey"
          />
        </UTooltip>
        <UButton
          :label="keyFromStatus ? (openedOn === 'key' ? 'Fechar' : 'Voltar') : 'Já guardei minha chave'"
          :color="keyFromStatus ? 'neutral' : 'secondary'"
          :variant="keyFromStatus ? 'outline' : 'solid'"
          :disabled="busy"
          @click="keyFromStatus ? back() : keyKept()"
        />
      </template>

      <template v-else-if="view === 'status'">
        <UButton
          label="Interromper sincronização…"
          color="neutral"
          variant="ghost"
          class="me-auto"
          @click="view = 'stop'"
        />
        <UButton
          color="secondary"
          label="Ma clé"
          icon="i-lucide-key-round"
          @click="showKey(true, 'device')"
        />
      </template>

      <template v-else-if="view === 'preferences'">
        <UButton
          color="secondary"
          label="Fechar"
          @click="open = false"
        />
      </template>

      <template v-else-if="view === 'stop'">
        <UButton
          label="Cancelar"
          color="neutral"
          variant="outline"
          class="me-auto"
          @click="back"
        />
        <UButton
          color="secondary"
          label="Desativar neste dispositivo"
          :loading="busy"
          @click="disable"
        />
      </template>

      <!--
        « Retour », then the deletion, as the other confirmations (« Annuler »
        / the action): the deletion is not where « Révoquer cette clé… » was,
        so that a double click can't confirm it.
      -->
      <template v-else-if="view === 'delete'">
        <UButton
          label="Voltar"
          color="neutral"
          variant="outline"
          class="me-auto"
          @click="view = 'key'"
        />
        <UButton
          label="Excluir permanentemente"
          color="error"
          :loading="busy"
          @click="deleteRemote"
        />
      </template>
    </template>
  </UModal>
</template>
