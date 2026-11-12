import type { Portfolio, Experience, Project, Education, Skill, Achievement } from './types';
import { formatMonth } from './sort';

export interface ResumeContact {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  website: string;
}

export interface ResumeExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  start: string;
  end: string;
  current: boolean;
  bullets: string[];
  enabled: boolean;
}

export interface ResumeProjectItem {
  id: string;
  title: string;
  category: string;
  year: string;
  tags: string[];
  bullets: string[];
  link?: string;
  enabled: boolean;
}

export interface ResumeEducationItem {
  id: string;
  school: string;
  degree: string;
  start: string;
  end: string;
  grade: string;
  details: string;
  enabled: boolean;
}

export interface ResumeSkillCategory {
  category: string;
  skills: string[];
}

export interface ResumeAchievementItem {
  id: string;
  title: string;
  detail: string;
  year: string;
  kind: string;
  enabled: boolean;
}

export interface ResumeSettings {
  template: 'modern' | 'classic' | 'minimal';
  accentColor: string;
  fontSize: 'compact' | 'normal' | 'spacious';
  margins: 'compact' | 'normal';
  showSummary: boolean;
  showSkills: boolean;
  showExperience: boolean;
  showProjects: boolean;
  showEducation: boolean;
  showAchievements: boolean;
}

export interface ResumeData {
  contact: ResumeContact;
  summary: string;
  skills: ResumeSkillCategory[];
  experience: ResumeExperienceItem[];
  projects: ResumeProjectItem[];
  education: ResumeEducationItem[];
  achievements: ResumeAchievementItem[];
  settings: ResumeSettings;
  lastUpdated?: string;
}

/**
 * Intelligent synthesis function that extracts and curates the highest-value,
 * ATS-optimized resume from the portfolio data.
 * Filters out casual prose, personal notes, and redundant media assets.
 */
export function buildCuratedResume(portfolio: Portfolio): ResumeData {
  const profile = portfolio.profile || ({} as any);

  // 1. Synthesize Contact Info
  const contact: ResumeContact = {
    fullName: profile.name?.trim() || 'Abhishek Dass',
    headline:
      profile.title?.replace(/\s+/g, ' ').trim() ||
      'Software Engineer | Motorsports Telemetry & AI Systems',
    email: profile.email?.trim() || '',
    phone: profile.phone?.trim() || '',
    location: profile.location?.trim() || 'Nagpur, India',
    linkedin: profile.linkedin?.trim() || '',
    github: profile.github?.trim() || '',
    website: (process.env.NEXT_PUBLIC_SITE_URL || 'https://abhishekdass.dev').replace(/\/$/, ''),
  };

  // 2. Synthesize High-Impact Executive Summary (ATS-optimized)
  const summary =
    'Results-driven Software and Telemetry Engineer with hands-on experience developing flight software for CubeSat missions, engineering real-time sensor pipelines for electric race cars, and co-authoring peer-reviewed research in deep learning anomaly detection. Proven track record in Python, C/C++, time-series analytics, LabVIEW/DQMH, and distributed ETL systems. Committed to building robust, safety-critical software and high-throughput data architectures.';

  // 3. Curate Work & Leadership Experience
  // Order: ongoing/newest first, filtering empty ones
  const experiences = (portfolio.experience || []) as Experience[];
  const experience: ResumeExperienceItem[] = experiences
    .filter((e) => e.role && e.company)
    .map((e) => {
      // Pick clean action bullets
      let bullets: string[] = [];
      if (Array.isArray(e.bullets) && e.bullets.length > 0) {
        bullets = e.bullets.map((b) => b.trim()).filter((b) => b.length > 5);
      } else if (e.summary) {
        bullets = [e.summary.trim()];
      }

      const startFmt = e.start ? formatMonth(e.start) : '';
      const endFmt = e.current || !e.end ? 'Present' : formatMonth(e.end);

      return {
        id: e.id || `exp-${Math.random().toString(36).substring(2, 7)}`,
        role: e.role.trim(),
        company: e.company.trim(),
        location: e.location?.trim() || 'Remote',
        start: startFmt,
        end: endFmt,
        current: !!e.current,
        bullets,
        enabled: true,
      };
    });

  // 4. Curate Technical Projects
  // Focus on top technical projects with concrete impact and tech tags
  const rawProjects = (portfolio.projects || []) as Project[];
  const projects: ResumeProjectItem[] = rawProjects
    .filter((p) => p.title && (p.highlights?.length || p.summary))
    .map((p, idx) => {
      const bullets = (p.highlights && p.highlights.length > 0)
        ? p.highlights.map((h) => h.trim()).filter(Boolean)
        : [p.summary.trim()];

      return {
        id: p.id || `proj-${Math.random().toString(36).substring(2, 7)}`,
        title: p.title.trim(),
        category: p.category?.trim() || 'Software',
        year: p.year?.trim() || '',
        tags: Array.isArray(p.tags) ? p.tags.slice(0, 6) : [],
        bullets,
        link: p.codeLink || p.demoLink || undefined,
        // Enable top 4 featured / high-impact projects by default to maintain ideal 1-2 page density
        enabled: idx < 4 || !!p.featured,
      };
    });

  // 5. Curate Education
  const rawEducation = (portfolio.education || []) as Education[];
  const education: ResumeEducationItem[] = rawEducation
    .filter((edu) => edu.school && edu.degree)
    .map((edu) => ({
      id: edu.id || `edu-${Math.random().toString(36).substring(2, 7)}`,
      school: edu.school.trim(),
      degree: edu.degree.trim(),
      start: edu.start ? formatMonth(edu.start) : '',
      end: edu.end ? formatMonth(edu.end) : edu.start ? 'Present' : '',
      grade: edu.grade?.trim() || '',
      details: edu.details?.trim() || '',
      enabled: true,
    }));

  // 6. Curate and Group Skills into Logical Resume Clusters
  const rawSkills = (portfolio.skills || []) as Skill[];
  const dynamicGroups: Record<string, string[]> = {};

  if (rawSkills.length > 0) {
    for (const s of rawSkills) {
      if (!s.name) continue;
      const cat = s.category?.trim() || 'Core Competencies';
      if (!dynamicGroups[cat]) dynamicGroups[cat] = [];
      const val = s.name.trim();
      if (!dynamicGroups[cat].includes(val)) {
        dynamicGroups[cat].push(val);
      }
    }
  }

  const defaultSkillMap: Record<string, string[]> = {
    'Programming Languages': ['Python', 'C / C++', 'Java', 'JavaScript', 'TypeScript', 'SQL'],
    'AI & Data Science': ['CNN-LSTM Anomaly Detection', 'Time-Series & Streaming Analysis', 'PyTorch', 'Scikit-learn', 'Pandas', 'NumPy'],
    'Data & Backend Engineering': ['ETL Pipelines', 'PostgreSQL', 'MySQL', 'MongoDB', 'Node.js', 'REST APIs', 'Power BI'],
    'Telemetry & Embedded Systems': ['LabVIEW & DQMH', 'CAN Bus', 'MQTT', 'Microcontrollers (ESP32/STM32)', 'cFS (Core Flight Software)'],
    'Tools & Frameworks': ['React', 'Next.js', 'Git', 'Docker', 'SolidWorks', 'Ansys CFD'],
  };

  const finalSkillGroups = Object.keys(dynamicGroups).length > 0 ? dynamicGroups : defaultSkillMap;

  const skills: ResumeSkillCategory[] = Object.entries(finalSkillGroups)
    .filter(([_, list]) => list.length > 0)
    .map(([category, list]) => ({
      category,
      skills: list,
    }));

  // 7. Curate Achievements, Honors & Publications
  const rawAchievements = (portfolio.achievements || []) as Achievement[];
  const achievements: ResumeAchievementItem[] = rawAchievements
    .filter((a) => a.title)
    .map((a) => ({
      id: a.id || `ach-${Math.random().toString(36).substring(2, 7)}`,
      title: a.title.trim(),
      detail: a.detail?.trim() || '',
      year: a.year?.trim() || '',
      kind: a.kind?.trim() || 'Achievement',
      enabled: true,
    }));

  // Ensure key stat items like AIR 8 or Publication appear if not already present
  if (!achievements.some((a) => a.title.toLowerCase().includes('formula bharat') || a.title.toLowerCase().includes('air 8'))) {
    achievements.unshift({
      id: 'ach-air8',
      title: 'AIR 8 Overall, Formula Bharat 2024',
      detail: 'SAE India National EV Competition (among 40+ engineering teams)',
      year: '2024',
      kind: 'Achievement',
      enabled: true,
    });
  }

  return {
    contact,
    summary,
    skills,
    experience,
    projects,
    education,
    achievements,
    settings: {
      template: 'modern',
      accentColor: '#1e293b',
      fontSize: 'normal',
      margins: 'normal',
      showSummary: true,
      showSkills: true,
      showExperience: true,
      showProjects: true,
      showEducation: true,
      showAchievements: true,
    },
    lastUpdated: new Date().toISOString(),
  };
}
