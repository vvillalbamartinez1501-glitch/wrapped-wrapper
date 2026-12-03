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
    status: 'coming-soon',
    acceptedFilesLabel: 'com.samsung.shealth.*.csv o carpeta .zip',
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
        title: '1. Abre Samsung Health en tu móvil',
        detail: 'Ve a Ajustes > Descargar datos personales.',
      },
      {
        title: '2. Exporta la carpeta CSV',
        detail:
          'Comprime la carpeta exportada en .zip o selecciona los archivos com.samsung.tracker.pedometer_day_summary.csv.',
      },
    ],
    sampleHighlights: [
      'Distancia total recorrida',
      'Promedio de horas de sueño',
      'Mejor racha de actividad',
    ],
  },
  {
    id: 'discord',
    name: 'Discord',
    subtitle: 'Mensajes, servidores y noches de voz',
    description:
      'Descubre cuántos mensajes enviaste, tus servidores más activos, palabras fetiche y tus madrugadas en línea.',
    status: 'coming-soon',
    acceptedFilesLabel: 'package.zip (messages/*.json / analytics)',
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
          'Recibirás un enlace por email con package.zip listo para analizar en local.',
      },
    ],
    sampleHighlights: [
      'Canales y servidores favoritos',
      'Horario nocturno de actividad',
      'Emojis y reacciones más usadas',
    ],
  },
  {
    id: 'youtube',
    name: 'YouTube / Takeout',
    subtitle: 'Historial de visualización y canales',
    description:
      'Explora tus maratones de vídeos, canales que definieron tu año y cuántas horas pasaste viendo contenido.',
    status: 'coming-soon',
    acceptedFilesLabel: 'watch-history.json / Takeout .zip',
    acceptedExtensions: ['.json', '.html', '.zip'],
    iconName: 'PlaySquare',
    theme: {
      primary: '#EF4444',
      secondary: '#F97316',
      glowRgba: 'rgba(239, 68, 68, 0.2)',
      gradientClass: 'from-red-500/20 via-rose-500/10 to-transparent',
      borderHoverClass: 'hover:border-red-400/40',
      badgeClass: 'bg-red-500/15 text-red-300 border-red-500/30',
      chartFill: '#EF4444',
      chartSecondary: '#FB7185',
    },
    instructions: [
      {
        title: '1. Entra en Google Takeout',
        detail:
          'Visita takeout.google.com, desmarca todo y selecciona únicamente YouTube y YouTube Music.',
      },
      {
        title: '2. Elige formato JSON para el historial',
        detail:
          'En "Varios formatos", cambia el historial de HTML a JSON para una lectura instantánea.',
      },
    ],
    sampleHighlights: [
      'Vídeos vistos al año',
      'Top creadores y temáticas',
      'Horas pico de maratón',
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
