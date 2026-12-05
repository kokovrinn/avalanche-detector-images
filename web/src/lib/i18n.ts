export const CLASS_SLUGS = ["none", "glide", "loose", "slab"] as const;

export type ClassSlug = (typeof CLASS_SLUGS)[number];
export type Locale = "en" | "es";
export type Theme = "dark" | "light";

export const STORAGE_KEYS = {
  locale: "avalanche-locale",
  theme: "avalanche-theme",
  fontScale: "avalanche-font-scale",
} as const;

export function classSlugFromIndex(index: number): ClassSlug {
  return CLASS_SLUGS[index] ?? "none";
}

const en = {
  meta: {
    title: "Avalanche Detector",
    description:
      "Detect avalanches in mountain photographs and inspect the model's heatmap, directly in your browser.",
  },
  brandTagline: "computer vision · UIBK",
  nav: {
    sections: "Sections",
    how: "How it works",
    model: "Model card",
    zones: "Reference zones",
    repo: "GitHub repository",
    star: "Star",
    stars: "stars",
    preferences: "Display and language preferences",
  },
  hero: {
    eyebrow: "Computer vision for mountain photography",
    title: "Read the mountain",
    titleAccent: "before you read the report.",
    lede:
      "A ResNet-50 classifier estimates whether an avalanche is visible, which release type it resembles, and which parts of the photograph influenced the decision. Everything runs in your browser.",
    privacy: "Images never leave this device",
    statusLoading: "Loading model",
    statusReady: "Model ready",
    statusError: "Model unavailable",
    sample: "held-out example · slab",
  },
  method: {
    steps: [
      {
        title: "Upload",
        body: "A field photograph, a phone snapshot or one of the held-out examples.",
      },
      {
        title: "Classify",
        body: "ResNet-50 runs locally through ONNX Runtime Web; nothing is uploaded.",
      },
      {
        title: "Inspect",
        body: "Check the four probabilities and the CAM heatmap before trusting the verdict.",
      },
    ],
  },
  errors: {
    modelTitle: "The model could not be loaded.",
    modelBody: "Reload the page or check that the ONNX artifacts are present.",
    imageType: "That file is not an image. Try a JPG, PNG or WebP photograph.",
    imageSize: "The image is larger than 12 MB. Resize it and try again.",
    imageProcess: "The image could not be processed",
    modelRun: "The model could not run",
    example: "The example could not be loaded",
  },
  upload: {
    eyebrow: "01 · Image",
    title: "Drop a mountain photo",
    choose: "Choose a photo or drag it here",
    hint: "JPG, PNG or WebP · up to 12 MB",
    replace: "Replace",
    remove: "Remove",
    removePhoto: "Remove selected photo",
    loadingTitle: "Preparing the in-browser model",
    loadingSize: "24 MB",
    loadingHint: "The first visit downloads the quantized network once, then it stays cached.",
    examples: "Or try a held-out example",
    exampleAria: (label: string) => `Try the ${label} example`,
    camera: "Use camera",
    reading: "Reading the mountain…",
  },
  result: {
    eyebrow: "02 · Reading",
    title: "The model's read",
    newPhoto: "New photo",
    emptyTitle: "Nothing to read yet",
    emptyBody:
      "Add a photograph and the classifier will return a verdict, four class probabilities and a heatmap of the regions that influenced its decision.",
    emptySteps: [
      "Upload or pick an example.",
      "The image is resized and normalized locally.",
      "ResNet-50 runs through WebAssembly in this tab.",
    ],
    avalanche: "Avalanche signature detected",
    noAvalanche: "No avalanche detected",
    avalancheDetail: (type: string) => `Most likely release type: ${type}`,
    noAvalancheDetail: (threshold: string) =>
      `P(avalanche) is below the ${threshold} decision threshold.`,
    pAvalanche: "P(avalanche)",
    thresholdNote: (threshold: string) =>
      `Threshold ${threshold} · the score is the complement of the “no avalanche” class.`,
    thresholdLabel: "Detection threshold",
    thresholdHint: (defaultValue: string) =>
      `Adjust the operating point. The reported metrics use ${defaultValue}.`,
    classProbabilities: "Class probabilities",
    softmax: "softmax · 4 classes",
    downloadPng: "Download PNG",
    downloadJson: "Download JSON",
    pngSubtitle: "ResNet-50 · ONNX int8 · browser inference",
    exportDisclaimer: "Not for operational avalanche forecasting.",
    micro:
      "The verdict describes what this classifier sees in the whole photograph. It is not an official avalanche forecast and it cannot establish whether a slope is safe to cross.",
  },
  heatmap: {
    heatmap: "Heatmap",
    original: "Original",
    camNote: "CAM · layer4",
    low: "Low influence",
    high: "High influence",
    caption:
      "Red and yellow areas contributed most to the classifier's score. The map explains the decision; it does not measure avalanche size or danger.",
    aria: "Class activation heatmap over the uploaded photograph",
    originalAria: "Uploaded mountain photograph",
  },
  model: {
    eyebrow: "03 · Model card",
    title: "What is running, and how well",
    chip: (size: string) => `ResNet-50 · int8 · ${size}`,
    introBefore: "A four-class ResNet-50 fine-tuned on the",
    introAfter:
      "Production numbers below come from the quantized ONNX model on 491 held-out photographs.",
    metrics: {
      accuracy: "4-class accuracy",
      accuracyNote: "exact release type",
      macroF1: "Macro F1",
      macroF1Note: "balanced across classes",
      detectionF1: "Detection F1",
      detectionF1Note: "avalanche vs. none",
      auc: "Detection AUC",
      aucNote: "ranking quality",
    },
    threshold: "Threshold",
    input: "Input",
    classes: "Classes",
    quantization: (agreement: string) =>
      `Quantization check: ${agreement} of test predictions match the PyTorch checkpoint. Aggregate metrics are preserved; individual decisions can change after int8 quantization.`,
    perClassSummary: "Per-class metrics (int8)",
    classColumn: "Class",
    precision: "Precision",
    recall: "Recall",
    f1: "F1",
    support: "Support",
    robustnessSummary: "Robustness to image processing (source PyTorch run)",
    operation: "Operation",
    detectionF1: "Detection F1",
    fourClassF1: "4-class F1",
    delta: "Δ detection F1",
    robustnessNote:
      "Smoothing filters reduce detection performance, especially the median filter. The production int8 model is evaluated separately on clean test images.",
    limitationsTitle: "Limitations",
    limitations: [
      "Image-level classification only; the model does not localize or measure avalanches.",
      "Trained on photographs from the Alps; performance in the Andes is not established.",
      "The heatmap is an explanation of the classifier, not an avalanche severity map.",
      "The reported metrics come from a limited course run and are not an operational safety guarantee.",
    ],
    datasetLabel: "Dataset",
    doiLabel: "DOI",
    datasetLicense: "The archive is licensed under Apache-2.0; the web application is MIT.",
    operations: {
      Original: "Original",
      "Mean filter (3×3)": "Mean filter (3×3)",
      "Gaussian filter (5×5)": "Gaussian filter (5×5)",
      "Median filter (5×5)": "Median filter (5×5)",
      "Rotation (15°)": "Rotation (15°)",
      "Translation (15 px, 10 px)": "Translation (15 px, 10 px)",
      "Scaling (1.15×)": "Scaling (1.15×)",
    } as Record<string, string>,
  },
  zones: {
    eyebrow: "Reference · qualitative",
    title: "Avalanche regions",
    subtitle:
      "Real-world regions with frequent avalanche activity. This is context, not a model output or a forecast.",
    mapAria: "World map with reference avalanche regions",
    note: "The dots are approximate geographic references from the original course demo. They are not calculated from the uploaded photograph.",
    activities: {
      veryHigh: "Very high",
      high: "High",
      moderate: "Moderate",
    },
    items: {
      alps: "Alps",
      himalaya: "Himalaya",
      blanca: "Cordillera Blanca (Peru)",
      rockies: "Rocky Mountains",
      alaska: "Alaska",
      caucasus: "Caucasus",
      japan: "Japan",
      andes: "Southern Andes",
      norway: "Norway",
      pyrenees: "Pyrenees",
      tianshan: "Tian Shan",
    },
  },
  science: {
    eyebrow: "A note on scope",
    title: "A classifier is not a forecast.",
    body:
      "The model labels the visible content of one photograph. It was trained on images from the Alps and its accuracy is limited; it has not been validated in the Andes. Snowpack, slope angle, wind loading and recent weather remain outside its input. Always consult the official avalanche bulletin and trained professionals before entering avalanche terrain.",
  },
  footer: {
    built: "Built from a ResNet-50 fine-tuning lab. Dataset:",
    code: "Code: MIT.",
    github: "GitHub",
    credit: "Thesis project by Monica Chambi Flores.",
    note: "Academic project · not for operational use.",
  },
  a11y: {
    home: "Avalanche Detector home",
    preferences: "Display and language preferences",
    language: "Language",
    fontSize: "Font size",
    increaseFont: "Increase font size",
    decreaseFont: "Decrease font size",
    theme: "Toggle theme",
    switchToLight: "Switch to light mode",
    switchToDark: "Switch to dark mode",
    removePhoto: "Remove selected photo",
    replacePhoto: "Replace photo",
  },
  classes: {
    none: { full: "No avalanche", short: "No avalanche" },
    glide: { full: "Glide avalanche", short: "Glide" },
    loose: { full: "Loose-snow avalanche", short: "Loose" },
    slab: { full: "Slab avalanche", short: "Slab" },
  },
};

const es: typeof en = {
  meta: {
    title: "Detector de avalanchas",
    description:
      "Detecta avalanchas en fotografías de montaña y revisa el mapa de calor del modelo, directamente en tu navegador.",
  },
  brandTagline: "visión artificial · UIBK",
  nav: {
    sections: "Secciones",
    how: "Cómo funciona",
    model: "Ficha del modelo",
    zones: "Zonas de referencia",
    repo: "Repositorio de GitHub",
    star: "Estrella",
    stars: "estrellas",
    preferences: "Preferencias de idioma y visualización",
  },
  hero: {
    eyebrow: "Visión artificial para fotografía de montaña",
    title: "Lee la montaña",
    titleAccent: "antes de leer el boletín.",
    lede:
      "Un clasificador ResNet-50 estima si hay una avalancha visible, qué tipo de avalancha parece y qué partes de la fotografía influyeron en la decisión. Todo se ejecuta en tu navegador.",
    privacy: "Las imágenes no salen de este dispositivo",
    statusLoading: "Cargando modelo",
    statusReady: "Modelo listo",
    statusError: "Modelo no disponible",
    sample: "ejemplo reservado · placa",
  },
  method: {
    steps: [
      {
        title: "Subir",
        body: "Una foto de campo, una captura del móvil o uno de los ejemplos reservados.",
      },
      {
        title: "Clasificar",
        body: "ResNet-50 se ejecuta localmente con ONNX Runtime Web; no se sube nada.",
      },
      {
        title: "Revisar",
        body: "Revisa las cuatro probabilidades y el mapa CAM antes de confiar en el veredicto.",
      },
    ],
  },
  errors: {
    modelTitle: "No se pudo cargar el modelo.",
    modelBody: "Recarga la página o comprueba que los artefactos ONNX estén disponibles.",
    imageType: "Ese archivo no es una imagen. Prueba con una fotografía JPG, PNG o WebP.",
    imageSize: "La imagen supera los 12 MB. Redúcela e inténtalo de nuevo.",
    imageProcess: "No se pudo procesar la imagen",
    modelRun: "No se pudo ejecutar el modelo",
    example: "No se pudo cargar el ejemplo",
  },
  upload: {
    eyebrow: "01 · Imagen",
    title: "Sube una foto de montaña",
    choose: "Elige una foto o arrástrala aquí",
    hint: "JPG, PNG o WebP · hasta 12 MB",
    replace: "Reemplazar",
    remove: "Quitar",
    removePhoto: "Quitar la foto seleccionada",
    loadingTitle: "Preparando el modelo en el navegador",
    loadingSize: "24 MB",
    loadingHint:
      "La primera visita descarga la red cuantizada una vez; después queda en caché.",
    examples: "O prueba un ejemplo reservado",
    exampleAria: (label: string) => `Probar el ejemplo: ${label}`,
    camera: "Usar cámara",
    reading: "Leyendo la montaña…",
  },
  result: {
    eyebrow: "02 · Lectura",
    title: "La lectura del modelo",
    newPhoto: "Nueva foto",
    emptyTitle: "Todavía no hay nada que leer",
    emptyBody:
      "Añade una fotografía y el clasificador devolverá un veredicto, cuatro probabilidades de clase y un mapa de calor de las regiones que influyeron en su decisión.",
    emptySteps: [
      "Sube una foto o elige un ejemplo.",
      "La imagen se redimensiona y normaliza localmente.",
      "ResNet-50 se ejecuta con WebAssembly en esta pestaña.",
    ],
    avalanche: "Avalancha detectada",
    noAvalanche: "No se detectó avalancha",
    avalancheDetail: (type: string) => `Tipo de avalancha más probable: ${type}`,
    noAvalancheDetail: (threshold: string) =>
      `P(avalancha) está por debajo del umbral de decisión de ${threshold}.`,
    pAvalanche: "P(avalancha)",
    thresholdNote: (threshold: string) =>
      `Umbral ${threshold} · la puntuación es el complemento de la clase «sin avalancha».`,
    thresholdLabel: "Umbral de detección",
    thresholdHint: (defaultValue: string) =>
      `Ajusta el punto de operación. Las métricas reportadas usan ${defaultValue}.`,
    classProbabilities: "Probabilidades por clase",
    softmax: "softmax · 4 clases",
    downloadPng: "Descargar PNG",
    downloadJson: "Descargar JSON",
    pngSubtitle: "ResNet-50 · ONNX int8 · inferencia en el navegador",
    exportDisclaimer: "No apto para pronóstico operativo de avalanchas.",
    micro:
      "El veredicto describe lo que este clasificador ve en toda la fotografía. No es un pronóstico oficial de avalanchas y no puede establecer si una pendiente es segura para cruzar.",
  },
  heatmap: {
    heatmap: "Mapa de calor",
    original: "Original",
    camNote: "CAM · layer4",
    low: "Influencia baja",
    high: "Influencia alta",
    caption:
      "Las zonas rojas y amarillas fueron las que más contribuyeron a la puntuación del clasificador. El mapa explica la decisión; no mide el tamaño ni el peligro de la avalancha.",
    aria: "Mapa de activación de clases sobre la fotografía subida",
    originalAria: "Fotografía de montaña subida",
  },
  model: {
    eyebrow: "03 · Ficha del modelo",
    title: "Qué se está ejecutando y con qué rendimiento",
    chip: (size: string) => `ResNet-50 · int8 · ${size}`,
    introBefore: "Un ResNet-50 de cuatro clases afinado con el",
    introAfter:
      "Las cifras de producción provienen del modelo ONNX cuantizado sobre 491 fotografías reservadas.",
    metrics: {
      accuracy: "Exactitud (4 clases)",
      accuracyNote: "tipo de avalancha exacto",
      macroF1: "F1 macro",
      macroF1Note: "equilibrado entre clases",
      detectionF1: "F1 de detección",
      detectionF1Note: "avalancha vs. sin avalancha",
      auc: "AUC de detección",
      aucNote: "calidad de ordenamiento",
    },
    threshold: "Umbral",
    input: "Entrada",
    classes: "Clases",
    quantization: (agreement: string) =>
      `Comprobación de cuantización: el ${agreement} de las predicciones de prueba coincide con el punto de control de PyTorch. Las métricas agregadas se mantienen; las decisiones individuales pueden cambiar tras la cuantización int8.`,
    perClassSummary: "Métricas por clase (int8)",
    classColumn: "Clase",
    precision: "Precisión",
    recall: "Sensibilidad",
    f1: "F1",
    support: "Soporte",
    robustnessSummary: "Robustez frente al procesamiento de imagen (ejecución original en PyTorch)",
    operation: "Operación",
    detectionF1: "F1 de detección",
    fourClassF1: "F1 4 clases",
    delta: "Δ F1 de detección",
    robustnessNote:
      "Los filtros de suavizado reducen el rendimiento de detección, sobre todo el filtro de mediana. El modelo int8 de producción se evalúa por separado con imágenes de prueba limpias.",
    limitationsTitle: "Limitaciones",
    limitations: [
      "Clasificación a nivel de imagen; el modelo no localiza ni mide avalanchas.",
      "Entrenado con fotografías de los Alpes; su rendimiento en los Andes no está establecido.",
      "El mapa de calor explica al clasificador, no es un mapa de gravedad de la avalancha.",
      "Las métricas provienen de una ejecución académica limitada y no son una garantía de seguridad operativa.",
    ],
    datasetLabel: "Conjunto de datos",
    doiLabel: "DOI",
    datasetLicense:
      "El conjunto de datos se distribuye bajo Apache-2.0; la aplicación web es MIT.",
    operations: {
      Original: "Original",
      "Mean filter (3×3)": "Filtro promedio (3×3)",
      "Gaussian filter (5×5)": "Filtro gaussiano (5×5)",
      "Median filter (5×5)": "Filtro de mediana (5×5)",
      "Rotation (15°)": "Rotación (15°)",
      "Translation (15 px, 10 px)": "Traslación (15 px, 10 px)",
      "Scaling (1.15×)": "Escalado (1,15×)",
    } as Record<string, string>,
  },
  zones: {
    eyebrow: "Referencia · cualitativa",
    title: "Regiones de avalanchas",
    subtitle:
      "Regiones reales con actividad frecuente de avalanchas. Es contexto, no una salida del modelo ni un pronóstico.",
    mapAria: "Mapa mundial con regiones de referencia de avalanchas",
    note: "Los puntos son referencias geográficas aproximadas de la demo original del curso. No se calculan a partir de la fotografía subida.",
    activities: {
      veryHigh: "Muy alta",
      high: "Alta",
      moderate: "Moderada",
    },
    items: {
      alps: "Alpes",
      himalaya: "Himalaya",
      blanca: "Cordillera Blanca (Perú)",
      rockies: "Montañas Rocosas",
      alaska: "Alaska",
      caucasus: "Cáucaso",
      japan: "Japón",
      andes: "Andes del sur",
      norway: "Noruega",
      pyrenees: "Pirineos",
      tianshan: "Tian Shan",
    },
  },
  science: {
    eyebrow: "Una nota sobre el alcance",
    title: "Un clasificador no es un pronóstico.",
    body:
      "El modelo etiqueta el contenido visible de una fotografía. Se entrenó con imágenes de los Alpes y su precisión es limitada; no ha sido validado en los Andes. El manto nivoso, la pendiente, la carga del viento y el tiempo reciente quedan fuera de su entrada. Consulta siempre el boletín oficial de avalanchas y a profesionales antes de entrar en terreno propenso a avalanchas.",
  },
  footer: {
    built:
      "Creado a partir de un laboratorio de ajuste fino de ResNet-50. Conjunto de datos:",
    code: "Código: MIT.",
    github: "GitHub",
    credit: "Proyecto de tesis de Monica Chambi Flores.",
    note: "Proyecto académico · no apto para uso operativo.",
  },
  a11y: {
    home: "Inicio de Avalanche Detector",
    preferences: "Preferencias de idioma y visualización",
    language: "Idioma",
    fontSize: "Tamaño de letra",
    increaseFont: "Aumentar el tamaño de la letra",
    decreaseFont: "Reducir el tamaño de la letra",
    theme: "Cambiar tema",
    switchToLight: "Cambiar a modo claro",
    switchToDark: "Cambiar a modo oscuro",
    removePhoto: "Quitar la foto seleccionada",
    replacePhoto: "Reemplazar foto",
  },
  classes: {
    none: { full: "Sin avalancha", short: "Sin avalancha" },
    glide: { full: "Avalancha de deslizamiento", short: "Deslizamiento" },
    loose: { full: "Avalancha de nieve suelta", short: "Nieve suelta" },
    slab: { full: "Avalancha de placa", short: "Placa" },
  },
};

export type Copy = typeof en;

export const copies: Record<Locale, Copy> = { en, es };

export function preferredLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.locale);
    if (saved === "en" || saved === "es") return saved;
    return navigator.language.toLowerCase().startsWith("es") ? "es" : "en";
  } catch {
    return "en";
  }
}

export function preferredTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* localStorage can be unavailable in private contexts */
  }
  return "dark";
}

export function preferredFontScale(): number {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEYS.fontScale));
    if (Number.isFinite(saved) && saved >= 85 && saved <= 125) return saved;
  } catch {
    /* localStorage can be unavailable in private contexts */
  }
  return 100;
}

const NUMBER_LOCALES: Record<Locale, string> = {
  en: "en-US",
  es: "es",
};

export function formatPercent(value: number, locale: Locale, digits = 1): string {
  return new Intl.NumberFormat(NUMBER_LOCALES[locale], {
    style: "percent",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatDecimal(value: number, locale: Locale, digits = 2): string {
  return new Intl.NumberFormat(NUMBER_LOCALES[locale], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatMegabytes(bytes: number, locale: Locale): string {
  const value = new Intl.NumberFormat(NUMBER_LOCALES[locale], {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(bytes / 1_000_000);
  return `${value} MB`;
}

export function formatCompactNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(NUMBER_LOCALES[locale], {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}
