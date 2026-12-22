import type { Video, VideoSource } from '@/types/video';

// Public feed used for the demo catalog:
// https://www.youtube.com/channel/UCbtWwdqkrLjEe5Z-htQv0UQ
const CHANNEL_ID = 'UCbtWwdqkrLjEe5Z-htQv0UQ';
const CHANNEL_NAME = 'Abdul Habib Attari';

const demoVideoDefinitions = [
  {
    id: 'WzaXju3ME2I',
    title: 'Dunya Mein Dawat-e-Islami Kaise Phaili? | #dawateislami #islamic #dawateislamiday',
    daysAgo: 0,
    views: 560,
    duration: 60,
    isShort: true,
  },
  {
    id: 'cKnTh6YePyw',
    title: 'Farishton Se Duaen Lijye | Islah-e-Amal | Abdul Habib Attari',
    daysAgo: 1,
    views: 19892,
    duration: 1320,
    description:
      'Is video mein Maulana Abdul Habib Attari Islah-e-Amal ke hawale se nek aamaal aur farishton ki duaen hasil karne ki ahmiyat bayan farmate hain.',
  },
  {
    id: '_pyQHoxKetk',
    title: 'Dawate Islami Digital Duniya Mein Kaise Aage Badh Rahi Hai? | Global Meet 2026 | Abdul Habib Attari',
    daysAgo: 3,
    views: 4224,
    duration: 1560,
    description:
      'Global Meet 2026 ke is bayan mein Dawat-e-Islami ki digital activities, online Islamic services aur technology ke zariye deeni khidmat par roshni dali gayi hai.',
  },
  {
    id: 'LMPX8sqd5gA',
    title: 'Deen Ka Kaam Karne Walon Ko Dil Chhota Nahi Karna Chahiye #ytshorts #shorts',
    daysAgo: 4,
    views: 8266,
    duration: 60,
    isShort: true,
  },
  {
    id: 'gPTNpdu7IM8',
    title: 'Baron Ki Tazeem Aur Chhoton Par Reham Ke Mutaliq Nabi Pak ﷺ Ka Farman',
    daysAgo: 4,
    views: 9016,
    duration: 60,
    isShort: true,
  },
  {
    id: '4kNGvVT9LPE',
    title: 'Humain Shaliheen Say Muhabbat Kyun Hai? | Naik Bandon Say Muhabbat | Maulana Abdul Habib Attari',
    daysAgo: 4,
    views: 4412,
    duration: 1740,
    description:
      'Is iman afroz bayan mein naik bandon se muhabbat, adab, Mah-e-Rajab ki barkatein aur izzat o shohrat ke farq par deeni rehnumai shamil hai.',
  },
  {
    id: 'QwGVoG7MUnQ',
    title: 'Mah-e-Rajab Ke Fazail-o-Barakat | Fazail-o-Barakat | Maulana Abdul Habib Attari',
    daysAgo: 5,
    views: 5489,
    duration: 1500,
    description:
      'Mah-e-Rajab ki barkatein aur is mubarak maheene ke fazail ke hawale se Maulana Abdul Habib Attari ki khasoosi deeni rehnumai.',
  },
  {
    id: '1hVzEMC44nc',
    title: 'Maulana Abdul Habib Attari App Ab Play Store & App Store Par!',
    daysAgo: 5,
    views: 2921,
    duration: 60,
    isShort: true,
  },
  {
    id: 'YX32iYBWGVo',
    title: 'Faizan-e-Khwaja Ghareeb Nawaz | Quran Ki Baatain Episode 59 | Maulana Abdul Habib Attari',
    daysAgo: 6,
    views: 122683,
    duration: 1680,
    description:
      'Quran Ki Baatain Episode 59 mein Mah-e-Rajab, Shaban aur Ramazan ki barkaton, Iman, naik amaal aur Awliya-e-Kiram ki maqbooliyat par rehnumai di gayi hai.',
  },
  {
    id: 'J8xaWgIDgfs',
    title: 'Business Community Ke Darmiyan Sunnaton Bhara Bayan aur Dua ki Highlights',
    daysAgo: 7,
    views: 5914,
    duration: 60,
    isShort: true,
  },
  {
    id: 'MuUMZWSQAEk',
    title: 'Khawaja-e-Hind Khawaja Ghareeb Nawaz Ka Ta’aruf | Maulana Abdul Habib Attari',
    daysAgo: 7,
    views: 6091,
    duration: 1440,
    description:
      'Sultan-ul-Hind Hazrat Khwaja Moinuddin Chishti Ajmeri رحمۃ اللہ علیہ ka mubarak ta’aruf aur unki deeni khidmat ke hawale se iman afroz bayan.',
  },
];

export const demoVideos: Video[] = demoVideoDefinitions.map((definition, index) => {
  const videoUrl = `https://www.youtube.com/watch?v=${definition.id}`;
  return {
    $id: `demo-video-${index + 1}`,
    youtubeId: definition.id,
    title: definition.title,
    description:
      definition.description ||
      'Abdul Habib Attari ke channel se Islamic demo video for Islamic Tube.',
    videoUrl,
    embedUrl: `https://www.youtube.com/embed/${definition.id}`,
    thumbnailUrl: `https://i.ytimg.com/vi/${definition.id}/hqdefault.jpg`,
    channelId: CHANNEL_ID,
    channelName: CHANNEL_NAME,
    sourceId: CHANNEL_ID,
    sourceType: 'channel',
    duration: definition.duration,
    uploadDate: new Date(Date.now() - definition.daysAgo * 86_400_000).toISOString(),
    views: definition.views,
    category: definition.isShort ? 'Shorts' : 'Bayan',
    isLive: false,
    lastSyncedAt: new Date().toISOString(),
  };
});

export const demoSources: VideoSource[] = [
  {
    $id: CHANNEL_ID,
    sourceId: CHANNEL_ID,
    type: 'channel',
    name: CHANNEL_NAME,
    channelId: CHANNEL_ID,
    enabled: true,
  },
];
