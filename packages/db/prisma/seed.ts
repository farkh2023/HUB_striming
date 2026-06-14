import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Start seeding database...');

  // 1. Nettoyer les tables existantes
  await prisma.program.deleteMany({});
  await prisma.favorite.deleteMany({});
  await prisma.watchHistory.deleteMany({});
  await prisma.channel.deleteMany({});
  await prisma.profile.deleteMany({});
  await prisma.user.deleteMany({});

  // 2. Créer un utilisateur par défaut
  // Mot de passe par défaut haché ($2a$10$... corresponds to "password")
  const user = await prisma.user.create({
    data: {
      email: 'admin@stream.tv',
      passwordHash: '$2a$10$W2vP8P5CWhr8.4gZf/mDYuLzN91DIs.Q8wHl31pY72Kz6L8pL7iLu',
    },
  });
  console.log(`👤 Created User: ${user.email}`);

  // 3. Créer un profil de test
  const profile = await prisma.profile.create({
    data: {
      name: 'Principal',
      userId: user.id,
    },
  });
  console.log(`👤 Created Profile: ${profile.name}`);

  // 4. Créer la chaîne de démonstration
  const channel = await prisma.channel.create({
    data: {
      name: 'Demo Live 1',
      slug: 'demo-live-1',
      streamUrl: process.env.MEDIAMTX_HLS_URL || 'http://localhost:8888/live/demo-live-1/index.m3u8',
      isActive: true,
    },
  });
  console.log(`📺 Created Channel: ${channel.name} (${channel.streamUrl})`);

  // 5. Créer deux programmes (EPG) : en cours et suivant
  const now = new Date();
  
  // Programme 1: Actuellement en cours (commencé il y a 1h, se termine dans 1h)
  const currentProgram = await prisma.program.create({
    data: {
      title: 'Le Grand Journal du Live',
      description: 'Retrouvez votre émission d\'actualité en direct sur la mire de test, avec des analyses approfondies et des débats passionnants.',
      startTime: new Date(now.getTime() - 60 * 60 * 1000),
      endTime: new Date(now.getTime() + 60 * 60 * 1000),
      channelId: channel.id,
    },
  });

  // Programme 2: Suivant (commence dans 1h, dure 2h)
  const nextProgram = await prisma.program.create({
    data: {
      title: 'Cinéma : Les Couleurs de la Mire',
      description: 'Un chef-d\'œuvre du cinéma expérimental basé sur un signal de test vidéo généré par FFmpeg.',
      startTime: new Date(now.getTime() + 60 * 60 * 1000),
      endTime: new Date(now.getTime() + 3 * 60 * 60 * 1000),
      channelId: channel.id,
    },
  });

  console.log(`📅 Created EPG Programs for ${channel.name}:`);
  console.log(`   - En cours: ${currentProgram.title}`);
  console.log(`   - Suivant: ${nextProgram.title}`);

  console.log('✅ Seeding completed successfully.');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
