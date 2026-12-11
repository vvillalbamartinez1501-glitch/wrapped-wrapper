import type { PlatformConfig, PlatformId } from '../types/platform';

export const PLATFORMS: PlatformConfig[] = [
  {
    id: 'spotify',
    name: 'Spotify',
    subtitle: 'Música, artistas y hábitos nocturnos',
    description:
      'Analiza miles de reproducciones para descubrir tus minutos reales, tus obsesiones mensuales, tu hora pico y tu Top 5 histórico.',
    status: 'available',
    acceptedFilesLabel: 'StreamingHistory_music_*.json, endsong_*.json o .zip',
    acceptedExtensions: ['.json', '.zip'],
    iconName: 'Music2',
    bentoSpanClass: 'md:col-span-2 lg:col-span-2',
    theme: {
      primary: '#1DB954',
      secondary: '#10B981',
      glowRgba: 'rgba(29, 185, 84, 0.22)',
      gradientClass: 'from-emerald-500/20 via-green-500/10 to-transparent',
      borderHoverClass: 'hover:border-emerald-400/50',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      chartFill: '#1DB954',
      chartSecondary: '#34D399',
    },
    instructions: [
      {
        title: '1. Entra en la privacidad de tu cuenta',
        detail:
          'Accede a spotify.com/account/privacy desde tu navegador e inicia sesión.',
      },
      {
        title: '2. Solicita tus datos de cuenta',
        detail:
          'Desplázate hasta "Descarga tus datos", marca "Datos de la cuenta" (o "Historial de reproducción ampliado") y confirma el correo.',
      },
      {
        title: '3. Sube el ZIP o el JSON aquí',
        detail:
          'Cuando recibas el archivo, arrastra el .zip completo o los archivos StreamingHistory_music_0.json directamente en esta ventana.',
      },
    ],
    sampleHighlights: [
      'Minutos totales y días equivalentes',
      'Top 5 artistas y canciones',
      'Mapa de actividad por horas y meses',
    ],
  },
  {
    id: 'samsung-health',
    name: 'Samsung Health',
    subtitle: 'Pasos, sueño, ritmo y entrenamientos',
    description:
      'Convierte tus registros biométricos en tu resumen anual de energía, rachas de pasos y calidad de descanso.',
    status: 'available',
    acceptedFilesLabel: 'Exportación Samsung Health .zip o CSV',
    acceptedExtensions: ['.csv', '.zip'],
    iconName: 'HeartPulse',
    theme: {
      primary: '#06B6D4',
      secondary: '#3B82F6',
      glowRgba: 'rgba(6, 182, 212, 0.2)',
      gradientClass: 'from-cyan-500/20 via-sky-500/10 to-transparent',
      borderHoverClass: 'hover:border-cyan-400/40',
      badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
      chartFill: '#06B6D4',
      chartSecondary: '#3B82F6',
    },
    instructions: [
      {
        title: '1. Exporta tus datos desde Samsung Health',
        detail:
          'En la aplicación, abre Ajustes > Descargar datos personales y genera la exportación.',
      },
      {
        title: '2. Sube el archivo ZIP',
        detail:
          'Selecciona el ZIP de la exportación o los CSV de pasos, sueño, ejercicio, distancia, calorías y ritmo cardiaco. El análisis se realiza localmente.',
      },
    ],
    sampleHighlights: [
      'Sueño, pasos y actividad por día',
      'Medias y tendencias mensuales',
      'Comparativa entre descanso y movimiento',
    ],
  },
  {
    id: 'discord',
    name: 'Discord',
    subtitle: 'Tu año en mensajes, comunidades y chats',
    description:
      'Recorre tus historias anuales, descubre comunidades y chats más activos y descarga una tarjeta resumen para compartir.',
    status: 'available',
    acceptedFilesLabel: 'Paquete de datos de Discord .zip o JSON de mensajes',
    acceptedExtensions: ['.zip', '.json'],
    iconName: 'MessageSquare',
    theme: {
      primary: '#5865F2',
      secondary: '#818CF8',
      glowRgba: 'rgba(88, 101, 242, 0.24)',
      gradientClass: 'from-indigo-500/20 via-violet-500/10 to-transparent',
      borderHoverClass: 'hover:border-indigo-400/40',
      badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
      chartFill: '#5865F2',
      chartSecondary: '#818CF8',
    },
    instructions: [
      {
        title: '1. Solicita tu paquete de datos',
        detail:
          'En Discord: Ajustes de usuario > Privacidad y seguridad > Solicitar todos mis datos.',
      },
      {
        title: '2. Sube el paquete ZIP',
        detail:
          'Recibirás un enlace por email con package.zip. Puedes subir el ZIP completo o archivos JSON de mensajes; el análisis se realiza en tu navegador.',
      },
    ],
    sampleHighlights: [
      'Historias verticales 9:16 y resumen PNG',
      'Comunidades, emojis y chats más activos',
      'Voz, juegos y percentiles: no incluidos',
    ],
  },
  {
    id: 'google',
    name: 'Google Takeout',
    subtitle: 'YouTube, YouTube Music, Chrome y más',
    description:
      'Combina los ZIP de Google Takeout para descubrir tus vídeos, búsquedas, visitas de Chrome y la actividad disponible en tu cuenta.',
    status: 'available',
    acceptedFilesLabel: 'Uno o varios ZIP de Google Takeout (.zip), JSON o HTML',
    acceptedExtensions: ['.json', '.html', '.zip'],
    iconName: 'PlaySquare',
    theme: {
      primary: '#4285F4',
      secondary: '#34A853',
      glowRgba: 'rgba(66, 133, 244, 0.22)',
      gradientClass: 'from-blue-500/20 via-green-500/10 to-transparent',
      borderHoverClass: 'hover:border-blue-400/40',
      badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
      chartFill: '#4285F4',
      chartSecondary: '#34A853',
    },
    instructions: [
      {
        title: '1. Solicita los ZIP por separado',
        detail:
          'En takeout.google.com desmarca todo y crea una exportación de “YouTube y YouTube Music”. Puedes crear otra exportación separada para “Chrome” y “Mi Actividad”. Descarga cada ZIP cuando Google te avise.',
      },
      {
        title: '2. Elige los datos y formatos útiles',
        detail:
          'En YouTube incluye Historial y búsquedas; en Chrome, Historial del navegador; en Mi Actividad, YouTube, YouTube Music y Búsqueda. Elige JSON cuando esté disponible. La actividad de Mi Actividad también puede venir como HTML.',
      },
      {
        title: '3. Sube cada ZIP aquí a la vez',
        detail:
          'Selecciona todos los ZIP de Google Takeout juntos (por ejemplo, takeout-2025-01-01-001.zip y takeout-2025-01-01-002.zip), o súbelos en una misma selección. No hace falta descomprimirlos. También acepta watch-history.json, search-history.json y BrowserHistory.json sueltos; para Mi Actividad, sube el ZIP para conservar la ruta del producto.',
      },
      {
        title: 'Qué se analiza y qué se conserva como inventario',
        detail:
          'Se analizan historiales compatibles de vídeos vistos, YouTube/YouTube Music, búsquedas de Google y visitas de Chrome. Los demás archivos se listan por categoría, pero no se abren ni se interpretan (por ejemplo, Gmail, Drive, Fotos, contactos, compras o datos de cuenta). Sube solo lo que quieras analizar.',
      },
    ],
    sampleHighlights: [
      'Vídeos, canales y YouTube Music',
      'Búsquedas y visitas de Chrome',
      'Varios ZIP y catálogo de archivos',
    ],
  },
  {
    id: 'messaging',
    name: 'WhatsApp / Telegram',
    subtitle: 'Chats, audios y dinámica de grupos',
    description:
      'Analiza tus conversaciones exportadas para ver quién inicia más chats, días récord y palabras más repetidas.',
    status: 'coming-soon',
    acceptedFilesLabel: '_chat.txt, result.json o .zip',
    acceptedExtensions: ['.txt', '.json', '.zip'],
    iconName: 'MessagesSquare',
    theme: {
      primary: '#14B8A6',
      secondary: '#38BDF8',
      glowRgba: 'rgba(20, 184, 166, 0.2)',
      gradientClass: 'from-teal-500/20 via-sky-500/10 to-transparent',
      borderHoverClass: 'hover:border-teal-400/40',
      badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
      chartFill: '#14B8A6',
      chartSecondary: '#38BDF8',
    },
    instructions: [
      {
        title: '1. Exporta un chat sin multimedia',
        detail:
          'En WhatsApp: Info del chat > Exportar chat > Sin archivos. En Telegram Desktop: Exportar historial en JSON.',
      },
    ],
    sampleHighlights: [
      'Ratio de mensajes enviados/recibidos',
      'Horas de mayor actividad',
      'Longitud media y emojis',
    ],
  },
  {
    id: 'custom',
    name: 'Personalizado / Próximamente',
    subtitle: 'Steam, Netflix, Strava, X o tu propio JSON/CSV',
    description:
      'Arquitectura extensible por módulos. Muy pronto podrás crear esquemas propios para mapear cualquier CSV o JSON local.',
    status: 'coming-soon',
    acceptedFilesLabel: 'Próximamente: .json, .csv, .zip configurables',
    acceptedExtensions: ['.json', '.csv', '.zip'],
    iconName: 'Sparkles',
    theme: {
      primary: '#A855F7',
      secondary: '#EC4899',
      glowRgba: 'rgba(168, 85, 247, 0.2)',
      gradientClass: 'from-purple-500/20 via-fuchsia-500/10 to-transparent',
      borderHoverClass: 'hover:border-purple-400/40',
      badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
      chartFill: '#A855F7',
      chartSecondary: '#EC4899',
    },
    instructions: [
      {
        title: 'Arquitectura modular lista',
        detail:
          'Añade un nuevo parser en src/parsers y su tema en src/themes/platforms.ts para habilitar cualquier servicio.',
      },
    ],
    sampleHighlights: [
      'Mapeo flexible de columnas',
      'Temas y paletas dinámicas',
      '100% procesamiento en navegador',
    ],
  },
];

export const PLATFORM_MAP: Record<PlatformId, PlatformConfig> = PLATFORMS.reduce(
  (acc, platform) => {
    acc[platform.id] = platform;
    return acc;
  },
  {} as Record<PlatformId, PlatformConfig>,
);
