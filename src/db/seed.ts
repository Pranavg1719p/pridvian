import crypto from 'node:crypto';
import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  activityFeed,
  communities,
  communityMemberships,
  conversationParticipants,
  conversations,
  driveResources,
  learningActivity,
  messages,
  notifications,
  profiles,
  projectFeedback,
  projectRatings,
  projects,
  projectUpdates,
  resourceRatings,
  teamMembers,
  teams,
  users,
  voiceRoomParticipants,
  voiceRooms,
  youtubePlaylists,
} from './schema.ts';
import { defaultPrivacySettings, hashPassword } from '../server/auth.ts';

let seedPromise: Promise<void> | null = null;

export function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = seedDatabaseIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

const DEFAULT_COMMUNITIES = [
  {
    slug: 'ai-robotics',
    name: 'AI & Robotics',
    description: 'Autonomous systems, ROS2 stacks, computer vision, and foundation model research.',
    iconKey: 'bot',
    baseMembersCount: 12500,
    activitySummary: '42 active builds this week',
  },
  {
    slug: 'open-source',
    name: 'Open Source',
    description: 'Student maintainers shipping developer tools, compilers, and public infrastructure.',
    iconKey: 'code',
    baseMembersCount: 8700,
    activitySummary: '19 repositories trending',
  },
  {
    slug: 'tech-innovators',
    name: 'Tech Innovators',
    description: 'Cross-disciplinary founders turning campus prototypes into real-world ventures.',
    iconKey: 'lightbulb',
    baseMembersCount: 10100,
    activitySummary: 'Weekly demo critiques',
  },
  {
    slug: 'design-hub',
    name: 'Design Hub',
    description: 'Product design, typography, 3D motion, and accessible system architectures.',
    iconKey: 'palette',
    baseMembersCount: 7300,
    activitySummary: '14 UI critiques open',
  },
  {
    slug: 'game-development',
    name: 'Game Development',
    description: 'Custom shaders, WebGL/Godot engines, procedural worlds, and interactive audio.',
    iconKey: 'gamepad',
    baseMembersCount: 6900,
    activitySummary: 'Monthly game jam live',
  },
  {
    slug: 'research-community',
    name: 'Research Community',
    description: 'Reading groups, preprints, reproducible benchmarks, and academic mentorship.',
    iconKey: 'microscope',
    baseMembersCount: 5400,
    activitySummary: '8 paper reviews active',
  },
];

export async function seedDatabaseIfEmpty(): Promise<void> {
  const nowIso = new Date().toISOString();

  // Always ensure default communities exist (non-sensitive reference data).
  await db
    .insert(communities)
    .values(
      DEFAULT_COMMUNITIES.map((c) => ({
        ...c,
        createdAt: nowIso,
      }))
    )
    .onConflictDoNothing({ target: communities.slug });

  // Optional env-configured administrator bootstrap (only when no admin exists yet).
  const adminPasscode = process.env.ADMIN_PASSCODE?.trim();
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@pridvian.edu').trim().toLowerCase();
  if (adminPasscode && adminPasscode.length >= 12) {
    const [{ value: adminCount }] = await db
      .select({ value: count() })
      .from(users)
      .where(eq(users.role, 'admin'));
    if (adminCount === 0) {
      const adminHash = await hashPassword(adminPasscode);
      const inserted = await db
        .insert(users)
        .values({
          uid: `env:admin:${crypto.randomUUID()}`,
          email: adminEmail,
          passwordHash: adminHash,
          role: 'admin',
          membershipStatus: 'selected',
          isSuspended: false,
          isOnline: false,
          lastSeenAt: nowIso,
          createdAt: nowIso,
        })
        .onConflictDoNothing({ target: users.email })
        .returning();

      if (inserted[0]) {
        await db
          .insert(profiles)
          .values({
            userId: inserted[0].id,
            fullName: 'PRIDVIAN Administrator',
            avatarUrl: '/api/avatar/admin?bg=3A2616',
            college: 'PRIDVIAN Governance',
            course: 'Platform Stewardship',
            year: 'Admin',
            bio: 'Maintaining quality, safety, and membership review across PRIDVIAN.',
            skillsJson: JSON.stringify(['Moderation', 'Community Ops', 'Security']),
            interestsJson: JSON.stringify(['Student Innovation', 'Open Research']),
            githubUrl: '',
            linkedinUrl: '',
            portfolioUrl: '',
            collaborationStatus: 'Platform Admin',
            privacyJson: JSON.stringify(defaultPrivacySettings),
            updatedAt: nowIso,
          })
          .onConflictDoNothing();
      }
    }
  }

  // Strictly block demo user seeding in production to prevent weak/known accounts.
  const allowDemoSeed =
    process.env.ALLOW_DEMO_SEED === 'true' && process.env.NODE_ENV !== 'production';
  if (!allowDemoSeed) return;

  const [{ value: userCount }] = await db.select({ value: count() }).from(users);
  if (userCount > 0) return;

  const now = Date.now();
  const iso = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();

  // Never hardcode passwords in source: use DEMO_SEED_PASSWORD env var or a random secret per seed.
  const demoPassRaw =
    process.env.DEMO_SEED_PASSWORD?.trim() || crypto.randomBytes(24).toString('base64url');
  const samplePass = await hashPassword(demoPassRaw);

  const insertedUsers = await db
    .insert(users)
    .values([
      {
        uid: 'seed:pranav',
        email: 'pranav@pridvian.edu',
        passwordHash: samplePass,
        role: 'student',
        membershipStatus: 'selected',
        isSuspended: false,
        isOnline: true,
        lastSeenAt: iso(0),
        createdAt: iso(20000),
      },
      {
        uid: 'seed:aryan',
        email: 'aryan@pridvian.edu',
        passwordHash: samplePass,
        role: 'moderator',
        membershipStatus: 'selected',
        isSuspended: false,
        isOnline: true,
        lastSeenAt: iso(1),
        createdAt: iso(19000),
      },
      {
        uid: 'seed:rohan',
        email: 'rohan@pridvian.edu',
        passwordHash: samplePass,
        role: 'student',
        membershipStatus: 'selected',
        isSuspended: false,
        isOnline: true,
        lastSeenAt: iso(2),
        createdAt: iso(18000),
      },
      {
        uid: 'seed:sneha',
        email: 'sneha@pridvian.edu',
        passwordHash: samplePass,
        role: 'student',
        membershipStatus: 'selected',
        isSuspended: false,
        isOnline: true,
        lastSeenAt: iso(3),
        createdAt: iso(17000),
      },
      {
        uid: 'seed:aditya',
        email: 'aditya@pridvian.edu',
        passwordHash: samplePass,
        role: 'student',
        membershipStatus: 'selected',
        isSuspended: false,
        isOnline: true,
        lastSeenAt: iso(4),
        createdAt: iso(16000),
      },
      {
        uid: 'seed:diksha',
        email: 'diksha@pridvian.edu',
        passwordHash: samplePass,
        role: 'student',
        membershipStatus: 'selected',
        isSuspended: false,
        isOnline: false,
        lastSeenAt: iso(45),
        createdAt: iso(15000),
      },
      {
        uid: 'seed:riya',
        email: 'riya.newcomer@pridvian.edu',
        passwordHash: samplePass,
        role: 'student',
        membershipStatus: 'newcomer',
        isSuspended: false,
        isOnline: true,
        lastSeenAt: iso(5),
        createdAt: iso(120),
      },
    ])
    .returning();

  const [pranav, aryan, rohan, sneha, aditya, diksha, riya] = insertedUsers;

  await db.insert(profiles).values([
    {
      userId: pranav.id,
      fullName: 'Pranav Shitole',
      avatarUrl: '/api/avatar/Pranav%20Shitole?bg=472C16',
      college: 'COEP Pune',
      course: 'B.Tech CSE • Pune',
      year: '3rd Year',
      bio: 'Dream big, build bigger. Focused on autonomous systems, full-stack platforms, and student engineering collectives.',
      skillsJson: JSON.stringify(['TypeScript', 'React', 'ROS2', 'PyTorch', 'PostgreSQL']),
      interestsJson: JSON.stringify(['Autonomous Robotics', 'Distributed Systems', 'Product Design']),
      githubUrl: 'https://github.com/pranav-pridvian',
      linkedinUrl: 'https://linkedin.com/in/pranav-pridvian',
      portfolioUrl: 'https://pranav.dev',
      collaborationStatus: 'Building SOL Robot v2.0',
      privacyJson: JSON.stringify(defaultPrivacySettings),
      updatedAt: iso(10),
    },
    {
      userId: aryan.id,
      fullName: 'Aryan Sharma',
      avatarUrl: '/api/avatar/Aryan%20Sharma?bg=3A2616',
      college: 'IIT Bombay',
      course: 'B.Tech Electrical • Mumbai',
      year: '4th Year',
      bio: 'Designing low-latency vision pipelines for autonomous rovers and embedded edge AI.',
      skillsJson: JSON.stringify(['C++', 'CUDA', 'OpenCV', 'ROS2', 'Embedded Linux']),
      interestsJson: JSON.stringify(['Computer Vision', 'Edge AI', 'Robotics']),
      githubUrl: 'https://github.com/aryan-robotics',
      linkedinUrl: 'https://linkedin.com/in/aryan-robotics',
      portfolioUrl: '',
      collaborationStatus: 'Looking for Mechanical Lead',
      privacyJson: JSON.stringify(defaultPrivacySettings),
      updatedAt: iso(20),
    },
    {
      userId: rohan.id,
      fullName: 'Rohan Verma',
      avatarUrl: '/api/avatar/Rohan%20Verma?bg=2A211B',
      college: 'IIIT Hyderabad',
      course: 'B.Tech CS • Hyderabad',
      year: '3rd Year',
      bio: 'Building intelligent study companions and retrieval pipelines for open student notes.',
      skillsJson: JSON.stringify(['Python', 'Next.js', 'Transformers', 'FastAPI', 'Vector DB']),
      interestsJson: JSON.stringify(['NLP', 'EdTech', 'Open Source']),
      githubUrl: 'https://github.com/rohan-ml',
      linkedinUrl: 'https://linkedin.com/in/rohan-ml',
      portfolioUrl: '',
      collaborationStatus: 'Open to Collaborate',
      privacyJson: JSON.stringify(defaultPrivacySettings),
      updatedAt: iso(30),
    },
    {
      userId: sneha.id,
      fullName: 'Sneha Patil',
      avatarUrl: '/api/avatar/Sneha%20Patil?bg=4A2B13',
      college: 'NIT Surathkal',
      course: 'B.Tech IT • Karnataka',
      year: '3rd Year',
      bio: 'Climate telemetry visualization, WebGL earth models, and civic sustainability tools.',
      skillsJson: JSON.stringify(['Three.js', 'TypeScript', 'D3.js', 'Node.js', 'Figma']),
      interestsJson: JSON.stringify(['Climate Tech', 'Data Viz', 'UI Systems']),
      githubUrl: 'https://github.com/sneha-ecotrack',
      linkedinUrl: 'https://linkedin.com/in/sneha-ecotrack',
      portfolioUrl: '',
      collaborationStatus: 'Hiring Frontend Collaborator',
      privacyJson: JSON.stringify(defaultPrivacySettings),
      updatedAt: iso(40),
    },
    {
      userId: aditya.id,
      fullName: 'Aditya Kumar',
      avatarUrl: '/api/avatar/Aditya%20Kumar?bg=332318',
      college: 'BITS Pilani',
      course: 'B.E. CSE • Pilani',
      year: '2nd Year',
      bio: 'Agri-IoT mesh networks and soil moisture prediction models for rural cooperatives.',
      skillsJson: JSON.stringify(['IoT', 'MQTT', 'React Native', 'Python', 'TensorFlow Lite']),
      interestsJson: JSON.stringify(['Precision Agriculture', 'Hardware Hacking']),
      githubUrl: 'https://github.com/aditya-agri',
      linkedinUrl: 'https://linkedin.com/in/aditya-agri',
      portfolioUrl: '',
      collaborationStatus: 'Open to Collaborate',
      privacyJson: JSON.stringify(defaultPrivacySettings),
      updatedAt: iso(50),
    },
    {
      userId: diksha.id,
      fullName: 'Diksha Mehta',
      avatarUrl: '/api/avatar/Diksha%20Mehta?bg=3F2715',
      college: 'NID Ahmedabad',
      course: 'B.Des Interaction • Ahmedabad',
      year: '4th Year',
      bio: 'Design systems architect crafting human-centered interfaces for technical student tools.',
      skillsJson: JSON.stringify(['Figma', 'Design Systems', 'Motion UI', 'Tailwind CSS']),
      interestsJson: JSON.stringify(['Spatial Interfaces', 'Accessibility', 'Typography']),
      githubUrl: '',
      linkedinUrl: 'https://linkedin.com/in/diksha-design',
      portfolioUrl: 'https://diksha.design',
      collaborationStatus: 'Available for Hackathons',
      privacyJson: JSON.stringify(defaultPrivacySettings),
      updatedAt: iso(60),
    },
    {
      userId: riya.id,
      fullName: 'Riya Patel',
      avatarUrl: '/api/avatar/Riya%20Patel?bg=2D221A',
      college: 'VIT Vellore',
      course: 'B.Tech CSE • Vellore',
      year: '2nd Year',
      bio: 'Exploring systems programming and full-stack TypeScript projects.',
      skillsJson: JSON.stringify(['JavaScript', 'C++', 'Git']),
      interestsJson: JSON.stringify(['Web Development', 'Open Source']),
      githubUrl: 'https://github.com/riya-dev',
      linkedinUrl: '',
      portfolioUrl: '',
      collaborationStatus: 'Awaiting Selection',
      privacyJson: JSON.stringify(defaultPrivacySettings),
      updatedAt: iso(10),
    },
  ]);

  const allComms = await db.select().from(communities);
  const bySlug = new Map(allComms.map((c) => [c.slug, c]));
  const aiComm = bySlug.get('ai-robotics');
  const osComm = bySlug.get('open-source');
  const tiComm = bySlug.get('tech-innovators');
  const dhComm = bySlug.get('design-hub');

  if (aiComm && osComm && tiComm && dhComm) {
    await db.insert(communityMemberships).values([
      { communityId: aiComm.id, userId: pranav.id, joinedAt: iso(500) },
      { communityId: osComm.id, userId: pranav.id, joinedAt: iso(400) },
      { communityId: aiComm.id, userId: aryan.id, joinedAt: iso(2) },
      { communityId: tiComm.id, userId: rohan.id, joinedAt: iso(300) },
      { communityId: dhComm.id, userId: diksha.id, joinedAt: iso(200) },
    ]);
  }

  const insertedProjects = await db
    .insert(projects)
    .values([
      {
        authorId: aryan.id,
        title: 'SOL Robot v2.0',
        description: 'Autonomous smart robot with AI vision, stereo depth mapping, and precision laser targeting.',
        thumbnailUrl: '/src/assets/images/project_sol_robot_1797794373770.jpg',
        technologiesJson: JSON.stringify(['ROS2', 'C++', 'CUDA', 'OpenCV', 'Jetson Orin']),
        githubUrl: 'https://github.com/pridvian-samples/sol-robot-v2',
        demoUrl: 'https://sol-robotics.example.org',
        category: 'AI & Robotics',
        teamMembersJson: JSON.stringify(['Aryan Sharma', 'Pranav Shitole']),
        viewCount: 2420,
        createdAt: iso(4320),
        updatedAt: iso(120),
      },
      {
        authorId: rohan.id,
        title: 'AI Study Buddy',
        description: 'Your personal AI learning partner for syllabus decomposition, spaced repetition, and lecture Q&A.',
        thumbnailUrl: '/src/assets/images/project_ai_study_buddy_1797794373186.jpg',
        technologiesJson: JSON.stringify(['TypeScript', 'React', 'Python', 'FastAPI', 'PostgreSQL']),
        githubUrl: 'https://github.com/pridvian-samples/ai-study-buddy',
        demoUrl: 'https://studybuddy.example.org',
        category: 'AI & Machine Learning',
        teamMembersJson: JSON.stringify(['Rohan Verma', 'Diksha Mehta']),
        viewCount: 1840,
        createdAt: iso(3600),
        updatedAt: iso(90),
      },
      {
        authorId: sneha.id,
        title: 'EcoTrack',
        description: 'Track and reduce your campus and personal carbon footprint with real-time orbital & transit telemetry.',
        thumbnailUrl: '/src/assets/images/project_ecotrack_1797794374866.jpg',
        technologiesJson: JSON.stringify(['Three.js', 'TypeScript', 'Node.js', 'WebGL']),
        githubUrl: 'https://github.com/pridvian-samples/ecotrack',
        demoUrl: 'https://ecotrack.example.org',
        category: 'Climate & Data Viz',
        teamMembersJson: JSON.stringify(['Sneha Patil']),
        viewCount: 1620,
        createdAt: iso(2880),
        updatedAt: iso(240),
      },
      {
        authorId: aditya.id,
        title: 'AgriConnect',
        description: 'LoRaWAN soil telemetry dashboard and localized crop disease detection for small farms.',
        thumbnailUrl: '/src/assets/images/team_collaboration_studio_1797794373856.jpg',
        technologiesJson: JSON.stringify(['IoT', 'MQTT', 'TensorFlow Lite', 'React']),
        githubUrl: 'https://github.com/pridvian-samples/agriconnect',
        demoUrl: '',
        category: 'Hardware & IoT',
        teamMembersJson: JSON.stringify(['Aditya Kumar', 'Pranav Shitole']),
        viewCount: 1510,
        createdAt: iso(1440),
        updatedAt: iso(300),
      },
    ])
    .returning();

  await db.insert(projectRatings).values([
    { projectId: insertedProjects[0].id, userId: pranav.id, stars: 5, createdAt: iso(5), updatedAt: iso(5) },
    { projectId: insertedProjects[0].id, userId: rohan.id, stars: 5, createdAt: iso(100), updatedAt: iso(100) },
    { projectId: insertedProjects[0].id, userId: sneha.id, stars: 5, createdAt: iso(120), updatedAt: iso(120) },
    { projectId: insertedProjects[0].id, userId: aditya.id, stars: 4, createdAt: iso(140), updatedAt: iso(140) },
    { projectId: insertedProjects[0].id, userId: diksha.id, stars: 5, createdAt: iso(160), updatedAt: iso(160) },
    { projectId: insertedProjects[1].id, userId: pranav.id, stars: 5, createdAt: iso(200), updatedAt: iso(200) },
    { projectId: insertedProjects[1].id, userId: aryan.id, stars: 4, createdAt: iso(210), updatedAt: iso(210) },
    { projectId: insertedProjects[1].id, userId: sneha.id, stars: 5, createdAt: iso(220), updatedAt: iso(220) },
    { projectId: insertedProjects[2].id, userId: pranav.id, stars: 5, createdAt: iso(300), updatedAt: iso(300) },
    { projectId: insertedProjects[2].id, userId: aryan.id, stars: 4, createdAt: iso(310), updatedAt: iso(310) },
    { projectId: insertedProjects[3].id, userId: rohan.id, stars: 4, createdAt: iso(400), updatedAt: iso(400) },
  ]);

  await db.insert(projectFeedback).values([
    {
      projectId: insertedProjects[0].id,
      userId: pranav.id,
      content: 'The stereo calibration script reduced depth jitter dramatically during outdoor tests.',
      createdAt: iso(5),
    },
    {
      projectId: insertedProjects[1].id,
      userId: diksha.id,
      content: 'Spaced-repetition keyboard flow feels super crisp—would love PDF export next.',
      createdAt: iso(90),
    },
  ]);

  await db.insert(projectUpdates).values([
    {
      projectId: insertedProjects[0].id,
      authorId: aryan.id,
      title: 'v2.1 Stereo Vision Firmware',
      content: 'Added 60fps depth point-cloud streaming over local WebRTC telemetry.',
      createdAt: iso(120),
    },
  ]);

  const insertedResources = await db
    .insert(driveResources)
    .values([
      {
        userId: rohan.id,
        title: 'DSA Roadmap 2026',
        description: 'Structured 16-week algorithms & competitive programming problem sheet with complexity notes.',
        category: 'Roadmaps',
        driveUrl: 'https://drive.google.com/drive/folders/1PridvianDsaRoadmap2026Sample',
        fileType: 'Folder',
        createdAt: iso(2880),
      },
      {
        userId: aryan.id,
        title: 'Machine Learning Notes',
        description: 'Hand-annotated linear algebra, backpropagation derivations, and transformer attention diagrams.',
        category: 'Notes',
        driveUrl: 'https://docs.google.com/document/d/1PridvianMLNotesSample2026/view',
        fileType: 'PDF / Docs',
        createdAt: iso(4320),
      },
      {
        userId: diksha.id,
        title: 'Web Dev Resources',
        description: 'Full-stack TypeScript, PostgreSQL indexing cheat sheets, and accessibility testing templates.',
        category: 'Coding Resources',
        driveUrl: 'https://drive.google.com/drive/folders/1PridvianWebDevResources2026',
        fileType: 'Folder',
        createdAt: iso(7200),
      },
      {
        userId: sneha.id,
        title: 'Systems Architecture Papers',
        description: 'Curated reading pack covering Raft, Dynamo, MapReduce, and modern distributed SQL engines.',
        category: 'Research Papers',
        driveUrl: 'https://drive.google.com/drive/folders/1PridvianSystemsPapers2026',
        fileType: 'PDF Pack',
        createdAt: iso(8400),
      },
    ])
    .returning();

  await db.insert(resourceRatings).values([
    { resourceId: insertedResources[0].id, userId: pranav.id, createdAt: iso(100) },
    { resourceId: insertedResources[0].id, userId: aryan.id, createdAt: iso(110) },
    { resourceId: insertedResources[0].id, userId: sneha.id, createdAt: iso(120) },
    { resourceId: insertedResources[1].id, userId: pranav.id, createdAt: iso(130) },
    { resourceId: insertedResources[1].id, userId: diksha.id, createdAt: iso(140) },
    { resourceId: insertedResources[2].id, userId: aditya.id, createdAt: iso(150) },
  ]);

  const insertedPlaylists = await db
    .insert(youtubePlaylists)
    .values([
      {
        userId: aryan.id,
        title: 'AI & ML Playlist',
        description: 'From neural net foundations and backpropagation to building transformers from scratch.',
        topic: 'AI & Machine Learning',
        playlistUrl: 'https://www.youtube.com/playlist?list=PLAqhIrjkxbuWI23v9cThsA9GvCAUhRvKZ',
        youtubePlaylistId: 'PLAqhIrjkxbuWI23v9cThsA9GvCAUhRvKZ',
        thumbnailUrl: '/src/assets/images/playlist_ai_ml_1797794373658.jpg',
        videoCount: 124,
        createdAt: iso(5000),
      },
      {
        userId: rohan.id,
        title: 'Web Development',
        description: 'Modern React, TypeScript architecture, REST & WebSocket protocols, and web security.',
        topic: 'Web Development',
        playlistUrl: 'https://www.youtube.com/playlist?list=PL4cUxeGkcC9gZD-Tvwfod2gaISzfRiP9d',
        youtubePlaylistId: 'PL4cUxeGkcC9gZD-Tvwfod2gaISzfRiP9d',
        thumbnailUrl: '/src/assets/images/project_ai_study_buddy_1797794373186.jpg',
        videoCount: 98,
        createdAt: iso(4500),
      },
      {
        userId: sneha.id,
        title: 'Robotics Guide',
        description: 'ROS2 navigation stack, SLAM kinematics, sensor fusion, and embedded control loops.',
        topic: 'Robotics',
        playlistUrl: 'https://www.youtube.com/playlist?list=PLLSegLKUilg4Hv9P7-p0V3rA5uP3T4L1K',
        youtubePlaylistId: 'PLLSegLKUilg4Hv9P7-p0V3rA5uP3T4L1K',
        thumbnailUrl: '/src/assets/images/project_sol_robot_1797794373770.jpg',
        videoCount: 75,
        createdAt: iso(4000),
      },
    ])
    .returning();

  await db.insert(learningActivity).values([
    {
      userId: pranav.id,
      playlistId: insertedPlaylists[0].id,
      videoId: 'VMj-3S1tku0',
      eventType: 'video_completed',
      activeSeconds: 240,
      verified: true,
      createdAt: iso(600),
    },
    {
      userId: aryan.id,
      playlistId: insertedPlaylists[0].id,
      videoId: 'PaCmpygFfXo',
      eventType: 'video_completed',
      activeSeconds: 300,
      verified: true,
      createdAt: iso(400),
    },
    {
      userId: rohan.id,
      playlistId: insertedPlaylists[1].id,
      videoId: 'kVeOpcw4GWY',
      eventType: 'video_completed',
      activeSeconds: 260,
      verified: true,
      createdAt: iso(300),
    },
  ]);

  const insertedTeams = await db
    .insert(teams)
    .values([
      {
        creatorId: aryan.id,
        name: 'Project Zenith',
        logoUrl: '/src/assets/images/project_sol_robot_1797794373770.jpg',
        description: 'Building an autonomous campus delivery rover with edge computer vision and solar charging.',
        category: 'AI & Robotics',
        requiredSkillsJson: JSON.stringify(['ROS2', 'Embedded C++', 'CAD', 'React']),
        maxSize: 5,
        visibility: 'public',
        progressNote: 'Chassis assembly complete; testing SLAM obstacle avoidance.',
        createdAt: iso(12),
      },
      {
        creatorId: sneha.id,
        name: 'ClimateGrid Lab',
        logoUrl: '/src/assets/images/project_ecotrack_1797794374866.jpg',
        description: 'Open-source urban microclimate heat-island mapping and predictive energy dashboard.',
        category: 'Climate & Data Viz',
        requiredSkillsJson: JSON.stringify(['Three.js', 'Python', 'FastAPI', 'UI/UX']),
        maxSize: 4,
        visibility: 'public',
        progressNote: 'Integrating satellite LST datasets for 12 university campuses.',
        createdAt: iso(1200),
      },
      {
        creatorId: pranav.id,
        name: 'NeuroLearn Collective',
        logoUrl: '/src/assets/images/team_collaboration_studio_1797794373856.jpg',
        description: 'Peer-reviewed flashcard & interactive code visualizer built for engineering cohorts.',
        category: 'EdTech & AI',
        requiredSkillsJson: JSON.stringify(['TypeScript', 'Backend', 'AI/ML', 'Design']),
        maxSize: 6,
        visibility: 'public',
        progressNote: 'Alpha testing with 80 second-year CS students.',
        createdAt: iso(2400),
      },
    ])
    .returning();

  await db.insert(teamMembers).values([
    { teamId: insertedTeams[0].id, userId: aryan.id, roleLabel: 'Project Manager', joinedAt: iso(12) },
    { teamId: insertedTeams[0].id, userId: pranav.id, roleLabel: 'AI/ML Developer', joinedAt: iso(11) },
    { teamId: insertedTeams[1].id, userId: sneha.id, roleLabel: 'Frontend Developer', joinedAt: iso(1200) },
    { teamId: insertedTeams[1].id, userId: diksha.id, roleLabel: 'Designer', joinedAt: iso(1100) },
    { teamId: insertedTeams[2].id, userId: pranav.id, roleLabel: 'Backend Developer', joinedAt: iso(2400) },
    { teamId: insertedTeams[2].id, userId: rohan.id, roleLabel: 'AI/ML Developer', joinedAt: iso(2300) },
  ]);

  const [conv1, conv2, conv3] = await db
    .insert(conversations)
    .values([
      { type: 'direct', title: '', createdAt: iso(300) },
      { type: 'team', title: 'Project Zenith HQ', teamId: insertedTeams[0].id, createdAt: iso(12) },
      { type: 'direct', title: '', createdAt: iso(240) },
    ])
    .returning();

  await db.insert(conversationParticipants).values([
    { conversationId: conv1.id, userId: pranav.id, lastReadAt: iso(10) },
    { conversationId: conv1.id, userId: aryan.id, lastReadAt: iso(1) },
    { conversationId: conv2.id, userId: pranav.id, lastReadAt: iso(15) },
    { conversationId: conv2.id, userId: aryan.id, lastReadAt: iso(1) },
    { conversationId: conv3.id, userId: pranav.id, lastReadAt: iso(120) },
    { conversationId: conv3.id, userId: sneha.id, lastReadAt: iso(3) },
  ]);

  await db.insert(messages).values([
    {
      conversationId: conv1.id,
      senderId: aryan.id,
      content: 'Hey Pranav! Ready to review the SOL v2 stereo depth logs before tonight’s sync?',
      attachmentUrl: '',
      attachmentLabel: '',
      createdAt: iso(9),
    },
    {
      conversationId: conv1.id,
      senderId: aryan.id,
      content: 'Also uploaded the calibrated intrinsics YAML to our team workspace.',
      attachmentUrl: 'https://github.com/pridvian-samples/sol-robot-v2',
      attachmentLabel: 'SOL v2 Repo',
      createdAt: iso(6),
    },
    {
      conversationId: conv2.id,
      senderId: aryan.id,
      content: 'Welcome to Project Zenith! Let us lock our sprint milestones for the weekend prototype.',
      attachmentUrl: '',
      attachmentLabel: '',
      createdAt: iso(10),
    },
    {
      conversationId: conv3.id,
      senderId: sneha.id,
      content: 'Loved your feedback on EcoTrack’s orbital view—want to test our new shader branch?',
      attachmentUrl: '',
      attachmentLabel: '',
      createdAt: iso(14),
    },
  ]);

  const [room1, room2] = await db
    .insert(voiceRooms)
    .values([
      {
        hostId: aryan.id,
        title: 'ROS2 & Edge Vision Office Hours',
        topic: 'AI & Robotics',
        isPublic: true,
        isActive: true,
        maxParticipants: 12,
        createdAt: iso(45),
      },
      {
        hostId: diksha.id,
        title: 'Design Systems & Accessibility Critique',
        topic: 'Design Hub',
        isPublic: true,
        isActive: true,
        maxParticipants: 10,
        createdAt: iso(30),
      },
    ])
    .returning();

  await db.insert(voiceRoomParticipants).values([
    { roomId: room1.id, userId: aryan.id, isMuted: false, joinedAt: iso(45) },
    { roomId: room1.id, userId: rohan.id, isMuted: true, joinedAt: iso(20) },
    { roomId: room2.id, userId: diksha.id, isMuted: false, joinedAt: iso(30) },
  ]);

  await db.insert(notifications).values([
    {
      userId: pranav.id,
      type: 'message',
      title: 'New message from Aryan Sharma',
      body: 'Uploaded the calibrated intrinsics YAML to our team workspace.',
      linkTab: 'messages',
      isRead: false,
      createdAt: iso(6),
    },
    {
      userId: pranav.id,
      type: 'project_rating',
      title: 'Team NeuroLearn Collective milestone',
      body: 'Rohan Verma shared feedback on your latest project build.',
      linkTab: 'projects',
      isRead: false,
      createdAt: iso(25),
    },
    {
      userId: pranav.id,
      type: 'team',
      title: 'Project Zenith sprint room open',
      body: 'Aryan Sharma started a Robotics sync in Voice Rooms.',
      linkTab: 'voice-rooms',
      isRead: false,
      createdAt: iso(45),
    },
  ]);

  await db.insert(activityFeed).values([
    {
      actorId: aryan.id,
      actionType: 'community_join',
      summary: 'Aryan Sharma joined AI & Robotics',
      targetTab: 'communities',
      createdAt: iso(2),
    },
    {
      actorId: pranav.id,
      actionType: 'project_rating',
      summary: 'You gave a 5-star rating to SOL Robot v2.0',
      targetTab: 'projects',
      createdAt: iso(5),
    },
    {
      actorId: rohan.id,
      actionType: 'drive_share',
      summary: 'New Drive Link added by Rohan Verma',
      targetTab: 'drive-links',
      createdAt: iso(8),
    },
    {
      actorId: aryan.id,
      actionType: 'team_create',
      summary: 'Team "Project Zenith" was created',
      targetTab: 'teams',
      createdAt: iso(12),
    },
  ]);
}
