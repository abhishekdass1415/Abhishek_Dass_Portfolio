'use client';

import { useEffect, useState, useRef } from 'react';
import type {
  ResumeData,
  ResumeExperienceItem,
  ResumeProjectItem,
  ResumeEducationItem,
  ResumeSkillCategory,
  ResumeAchievementItem,
} from '@/lib/resume';
import { api } from './FieldInput';
import { Icon } from '@/components/site/Icon';

type TabSection = 'contact' | 'summary' | 'experience' | 'projects' | 'skills' | 'education' | 'achievements' | 'settings';

function BulletListEditor({
  bullets,
  onChange,
  placeholder = 'Add responsibility or impact bullet point...',
}: {
  bullets: string[];
  onChange: (newBullets: string[]) => void;
  placeholder?: string;
}) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const list = bullets.length === 0 ? [''] : bullets;

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>, idx: number) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const next = [...bullets];
      next.splice(idx + 1, 0, '');
      onChange(next);
      setTimeout(() => {
        inputRefs.current[idx + 1]?.focus();
      }, 10);
    } else if (e.key === 'Backspace' && bullets[idx] === '' && bullets.length > 1) {
      e.preventDefault();
      const next = bullets.filter((_, i) => i !== idx);
      onChange(next);
      setTimeout(() => {
        const prevIdx = Math.max(0, idx - 1);
        inputRefs.current[prevIdx]?.focus();
      }, 10);
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>, idx: number) {
    const text = e.clipboardData.getData('text');
    if (text.includes('\n')) {
      e.preventDefault();
      const lines = text
        .split('\n')
        .map((l) => l.replace(/^[\s•\-\*]+/, '').trim())
        .filter(Boolean);
      if (lines.length > 0) {
        const next = [...bullets];
        next.splice(idx, 1, ...lines);
        onChange(next);
      }
    }
  }

  function handleChange(val: string, idx: number) {
    const next = [...bullets];
    next[idx] = val;
    onChange(next);
  }

  function removeBullet(idx: number) {
    if (bullets.length <= 1) {
      onChange(['']);
    } else {
      onChange(bullets.filter((_, i) => i !== idx));
    }
  }

  function addBullet() {
    onChange([...bullets, '']);
    setTimeout(() => {
      inputRefs.current[bullets.length]?.focus();
    }, 10);
  }

  return (
    <div className="rb-bullet-list-editor">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.2rem' }}>
        <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Bullet Points</label>
        <small style={{ color: 'var(--a-muted)', fontWeight: 600 }}>
          {bullets.filter((b) => b.trim()).length} bullet{bullets.filter((b) => b.trim()).length === 1 ? '' : 's'} (Enter = new bullet)
        </small>
      </div>
      <div className="rb-bullet-items">
        {list.map((bullet, bIdx) => (
          <div key={bIdx} className="rb-bullet-edit-row">
            <span className="rb-bullet-dot" aria-hidden="true">•</span>
            <input
              ref={(el) => { inputRefs.current[bIdx] = el; }}
              type="text"
              placeholder={placeholder}
              value={bullet}
              onChange={(e) => handleChange(e.target.value, bIdx)}
              onKeyDown={(e) => handleKeyDown(e, bIdx)}
              onPaste={(e) => handlePaste(e, bIdx)}
            />
            <button
              type="button"
              className="pencil danger"
              style={{ width: 26, height: 26, flexShrink: 0 }}
              title="Delete bullet"
              onClick={() => removeBullet(bIdx)}
            >
              <Icon name="close" size={12} />
            </button>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.35rem' }}>
        <button
          type="button"
          className="a-btn a-btn-ghost a-btn-sm"
          onClick={addBullet}
        >
          <Icon name="plus" size={13} /> Add bullet
        </button>
        <small style={{ color: 'var(--a-muted)', fontSize: '0.78rem' }}>
          Press <b>Enter</b> on any line to add a new bullet
        </small>
      </div>
    </div>
  );
}

export default function ResumeBuilderPanel() {
  const [data, setData] = useState<ResumeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'unsaved' | 'saving'>('saved');
  const [error, setError] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [activeTab, setActiveTab] = useState<TabSection>('contact');
  const [viewMode, setViewMode] = useState<'split' | 'edit' | 'preview'>('split');
  const [showPrintTip, setShowPrintTip] = useState(false);
  const [newSkillText, setNewSkillText] = useState<{ [categoryIdx: number]: string }>({});
  const previewRef = useRef<HTMLDivElement>(null);

  // Load resume data
  useEffect(() => {
    fetchResume();
  }, []);

  async function fetchResume(fresh = false) {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ resume: ResumeData; isCustom: boolean }>(
        `/api/resume${fresh ? '?fresh=true' : ''}`
      );
      setData(res.resume);
      setIsCustom(res.isCustom);
      setSaveStatus('saved');
    } catch (err: any) {
      setError(err.message || 'Failed to load resume data');
    } finally {
      setLoading(false);
    }
  }

  // Update helper
  const updateData = (updater: (prev: ResumeData) => ResumeData) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      setSaveStatus('unsaved');
      return next;
    });
  };

  // Save to database
  async function handleSave() {
    if (!data) return;
    setSaving(true);
    setSaveStatus('saving');
    setError('');
    try {
      const res = await api<{ resume: ResumeData; isCustom: boolean }>('/api/resume', 'PUT', data);
      setData(res.resume);
      setIsCustom(true);
      setSaveStatus('saved');
    } catch (err: any) {
      setError(err.message || 'Failed to save resume');
      setSaveStatus('unsaved');
    } finally {
      setSaving(false);
    }
  }

  // Reset to fresh curated synthesis from portfolio
  async function handleResetToCurated() {
    if (
      !window.confirm(
        'Re-curate from current portfolio? This will analyze your latest experience, projects, skills, and bio to synthesize a fresh ATS resume.'
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const res = await api<{ resume: ResumeData; isCustom: boolean }>('/api/resume?action=reset', 'POST');
      setData(res.resume);
      setIsCustom(false);
      setSaveStatus('saved');
    } catch (err: any) {
      setError(err.message || 'Failed to re-curate resume');
    } finally {
      setSaving(false);
    }
  }

  // Print / Save as PDF
  function handlePrint() {
    window.print();
  }

  if (loading) {
    return (
      <div className="a-card" style={{ padding: '3rem', textAlign: 'center' }}>
        <p className="a-muted">Curating resume from portfolio records…</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="a-card">
        <p className="a-error">{error || 'Could not load resume builder.'}</p>
        <button className="a-btn a-btn-primary" onClick={() => fetchResume()}>
          Retry
        </button>
      </div>
    );
  }

  const { settings = { template: 'modern', accentColor: '#1e293b', fontSize: 'normal', margins: 'normal', showSummary: true, showSkills: true, showExperience: true, showProjects: true, showEducation: true, showAchievements: true } } = data;

  return (
    <div className="resume-builder-root">
      {/* Top action toolbar */}
      <div className="rb-toolbar">
        <div className="rb-status-group">
          <span className="rb-badge">
            <span className={`rb-dot ${saveStatus}`} />
            {saveStatus === 'saved' ? (isCustom ? 'Custom Saved' : 'Curated from Portfolio') : saveStatus === 'saving' ? 'Saving…' : 'Unsaved changes'}
          </span>
          {error && <span className="a-error" style={{ fontSize: '0.82rem' }}>{error}</span>}
        </div>

        <div className="rb-actions-group">
          {/* View mode toggle for mobile / responsive */}
          <div className="rb-view-toggle">
            <button
              type="button"
              className={`rb-view-btn ${viewMode === 'edit' ? 'active' : ''}`}
              onClick={() => setViewMode('edit')}
              title="Editor View"
            >
              <Icon name="pencil" size={15} /> Edit
            </button>
            <button
              type="button"
              className={`rb-view-btn ${viewMode === 'split' ? 'active' : ''}`}
              onClick={() => setViewMode('split')}
              title="Split View"
            >
              <Icon name="sliders" size={15} /> Split
            </button>
            <button
              type="button"
              className={`rb-view-btn ${viewMode === 'preview' ? 'active' : ''}`}
              onClick={() => setViewMode('preview')}
              title="Preview View"
            >
              <Icon name="eye" size={15} /> Preview
            </button>
          </div>

          <button
            type="button"
            className="a-btn a-btn-ghost a-btn-sm"
            onClick={handleResetToCurated}
            title="Re-analyze portfolio and refresh curated resume"
          >
            <Icon name="refresh" size={15} /> Sync from Portfolio
          </button>

          <button
            type="button"
            className="a-btn a-btn-ghost a-btn-sm"
            onClick={() => setShowPrintTip((p) => !p)}
            title="Print tips for best PDF layout"
          >
            PDF Tips
          </button>

          <button
            type="button"
            className="a-btn a-btn-primary a-btn-sm"
            onClick={handlePrint}
            title="Download PDF or Print"
          >
            <Icon name="printer" size={16} /> Download PDF
          </button>

          <button
            type="button"
            className="a-btn a-btn-primary a-btn-sm"
            disabled={saving || saveStatus === 'saved'}
            onClick={handleSave}
            title="Save custom resume"
          >
            <Icon name="check" size={16} /> {saving ? 'Saving…' : 'Save Resume'}
          </button>
        </div>
      </div>

      {showPrintTip && (
        <div className="rb-print-tip">
          <strong>Tip for Perfect PDF Export:</strong>
          <p>
            When the print dialog opens, set <b>Destination</b> to <em>&quot;Save as PDF&quot;</em>, <b>Margins</b> to <em>&quot;None&quot;</em> or <em>&quot;Default&quot;</em>, and check <b>Background graphics</b>. All navigation and editor tools are automatically hidden!
          </p>
          <button type="button" className="a-btn a-btn-ghost a-btn-sm" onClick={() => setShowPrintTip(false)}>
            Got it
          </button>
        </div>
      )}

      {/* Main split grid */}
      <div className={`rb-workspace ${viewMode}`}>
        {/* LEFT: Editor Pane */}
        {(viewMode === 'edit' || viewMode === 'split') && (
          <div className="rb-editor-pane">
            {/* Section tabs */}
            <div className="rb-section-nav" role="tablist">
              {[
                { id: 'contact', label: 'Contact', icon: 'users' },
                { id: 'summary', label: 'Summary', icon: 'fileText' },
                { id: 'experience', label: 'Experience', icon: 'flag' },
                { id: 'projects', label: 'Projects', icon: 'barChart' },
                { id: 'skills', label: 'Skills', icon: 'sliders' },
                { id: 'education', label: 'Education', icon: 'globe' },
                { id: 'achievements', label: 'Honors', icon: 'thumbsUp' },
                { id: 'settings', label: 'Styling', icon: 'sliders' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.id}
                  className={`rb-nav-tab ${activeTab === t.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(t.id as TabSection)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="rb-editor-content">
              {/* CONTACT TAB */}
              {activeTab === 'contact' && (
                <div className="rb-form-section">
                  <div className="rb-section-header">
                    <h3>Contact Information</h3>
                    <p className="a-muted">Standard header details. Only professional channels are included.</p>
                  </div>
                  <div className="a-grid">
                    <div className="a-field half">
                      <label>Full Name</label>
                      <input
                        type="text"
                        value={data.contact.fullName}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            contact: { ...d.contact, fullName: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="a-field half">
                      <label>Professional Headline</label>
                      <input
                        type="text"
                        value={data.contact.headline}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            contact: { ...d.contact, headline: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="a-field half">
                      <label>Email Address</label>
                      <input
                        type="email"
                        value={data.contact.email}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            contact: { ...d.contact, email: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="a-field half">
                      <label>Phone Number (optional)</label>
                      <input
                        type="text"
                        placeholder="+91 XXXXX XXXXX"
                        value={data.contact.phone}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            contact: { ...d.contact, phone: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="a-field half">
                      <label>Location</label>
                      <input
                        type="text"
                        placeholder="City, Country"
                        value={data.contact.location}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            contact: { ...d.contact, location: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="a-field half">
                      <label>Portfolio / Website</label>
                      <input
                        type="url"
                        value={data.contact.website}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            contact: { ...d.contact, website: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="a-field half">
                      <label>LinkedIn URL</label>
                      <input
                        type="url"
                        value={data.contact.linkedin}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            contact: { ...d.contact, linkedin: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="a-field half">
                      <label>GitHub URL</label>
                      <input
                        type="url"
                        value={data.contact.github}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            contact: { ...d.contact, github: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* SUMMARY TAB */}
              {activeTab === 'summary' && (
                <div className="rb-form-section">
                  <div className="rb-section-header">
                    <h3>Executive Summary</h3>
                    <p className="a-muted">
                      A punchy 2-4 sentence narrative highlighting your flight software, telemetry, data engineering, and AI skills.
                    </p>
                  </div>
                  <div className="a-field">
                    <textarea
                      rows={5}
                      value={data.summary}
                      onChange={(e) => updateData((d) => ({ ...d, summary: e.target.value }))}
                      placeholder="Write a concise professional summary..."
                    />
                    <small>{data.summary.length} characters</small>
                  </div>
                </div>
              )}

              {/* EXPERIENCE TAB */}
              {activeTab === 'experience' && (
                <div className="rb-form-section">
                  <div className="rb-section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h3>Work & Leadership Experience</h3>
                      <p className="a-muted">Curated chronologically. Toggle the checkbox to include or exclude items.</p>
                    </div>
                    <button
                      type="button"
                      className="a-btn a-btn-sm"
                      onClick={() =>
                        updateData((d) => ({
                          ...d,
                          experience: [
                            {
                              id: `exp-${Date.now()}`,
                              role: 'New Engineering Role',
                              company: 'Company / Team Name',
                              location: 'Location',
                              start: 'Jan 2026',
                              end: 'Present',
                              current: true,
                              bullets: ['Engineered scalable software modules and optimized performance metrics.'],
                              enabled: true,
                            },
                            ...d.experience,
                          ],
                        }))
                      }
                    >
                      <Icon name="plus" size={14} /> Add Role
                    </button>
                  </div>

                  <div className="rb-item-list">
                    {data.experience.map((exp, idx) => (
                      <div key={exp.id || idx} className={`rb-item-card ${!exp.enabled ? 'disabled' : ''}`}>
                        <div className="rb-item-head">
                          <label className="check">
                            <input
                              type="checkbox"
                              checked={exp.enabled}
                              onChange={(e) =>
                                updateData((d) => {
                                  const list = [...d.experience];
                                  list[idx] = { ...list[idx], enabled: e.target.checked };
                                  return { ...d, experience: list };
                                })
                              }
                            />
                            <strong>{exp.role || 'Untitled Role'}</strong>
                            <span className="a-muted">@ {exp.company || 'Company'}</span>
                          </label>
                          <div className="rb-item-tools">
                            <button
                              type="button"
                              className="pencil danger"
                              style={{ width: 28, height: 28 }}
                              title="Delete Role"
                              onClick={() =>
                                updateData((d) => ({
                                  ...d,
                                  experience: d.experience.filter((_, i) => i !== idx),
                                }))
                              }
                            >
                              <Icon name="trash" size={14} />
                            </button>
                          </div>
                        </div>

                        {exp.enabled && (
                          <div className="rb-item-fields">
                            <div className="a-grid">
                              <div className="a-field half">
                                <label>Role Title</label>
                                <input
                                  type="text"
                                  value={exp.role}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.experience];
                                      list[idx] = { ...list[idx], role: e.target.value };
                                      return { ...d, experience: list };
                                    })
                                  }
                                />
                              </div>
                              <div className="a-field half">
                                <label>Company / Organization</label>
                                <input
                                  type="text"
                                  value={exp.company}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.experience];
                                      list[idx] = { ...list[idx], company: e.target.value };
                                      return { ...d, experience: list };
                                    })
                                  }
                                />
                              </div>
                              <div className="a-field half">
                                <label>Location</label>
                                <input
                                  type="text"
                                  value={exp.location}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.experience];
                                      list[idx] = { ...list[idx], location: e.target.value };
                                      return { ...d, experience: list };
                                    })
                                  }
                                />
                              </div>
                              <div className="a-field half">
                                <label>Dates (Start – End)</label>
                                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                  <input
                                    type="text"
                                    placeholder="Start"
                                    value={exp.start}
                                    onChange={(e) =>
                                      updateData((d) => {
                                        const list = [...d.experience];
                                        list[idx] = { ...list[idx], start: e.target.value };
                                        return { ...d, experience: list };
                                      })
                                    }
                                  />
                                  <span>–</span>
                                  <input
                                    type="text"
                                    placeholder="End / Present"
                                    value={exp.end}
                                    onChange={(e) =>
                                      updateData((d) => {
                                        const list = [...d.experience];
                                        list[idx] = { ...list[idx], end: e.target.value };
                                        return { ...d, experience: list };
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Bullets with visible • and Enter = new bullet */}
                            <BulletListEditor
                              bullets={exp.bullets}
                              placeholder="e.g. Led telemetry and aero strategy, contributing to AIR 8 finish..."
                              onChange={(newBullets) =>
                                updateData((d) => {
                                  const list = [...d.experience];
                                  list[idx] = { ...list[idx], bullets: newBullets };
                                  return { ...d, experience: list };
                                })
                              }
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PROJECTS TAB */}
              {activeTab === 'projects' && (
                <div className="rb-form-section">
                  <div className="rb-section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h3>Featured Engineering Projects</h3>
                      <p className="a-muted">Curated technical projects. Toggle to pick which ones appear on the resume.</p>
                    </div>
                    <button
                      type="button"
                      className="a-btn a-btn-sm"
                      onClick={() =>
                        updateData((d) => ({
                          ...d,
                          projects: [
                            {
                              id: `proj-${Date.now()}`,
                              title: 'New Project Title',
                              category: 'Software & AI',
                              year: '2026',
                              tags: ['Python', 'Data Analytics'],
                              bullets: ['Engineered core algorithm achieving high performance.'],
                              enabled: true,
                            },
                            ...d.projects,
                          ],
                        }))
                      }
                    >
                      <Icon name="plus" size={14} /> Add Project
                    </button>
                  </div>

                  <div className="rb-item-list">
                    {data.projects.map((proj, idx) => (
                      <div key={proj.id || idx} className={`rb-item-card ${!proj.enabled ? 'disabled' : ''}`}>
                        <div className="rb-item-head">
                          <label className="check">
                            <input
                              type="checkbox"
                              checked={proj.enabled}
                              onChange={(e) =>
                                updateData((d) => {
                                  const list = [...d.projects];
                                  list[idx] = { ...list[idx], enabled: e.target.checked };
                                  return { ...d, projects: list };
                                })
                              }
                            />
                            <strong>{proj.title || 'Untitled Project'}</strong>
                            <span className="a-muted">({proj.category} · {proj.year})</span>
                          </label>
                          <div className="rb-item-tools">
                            <button
                              type="button"
                              className="pencil danger"
                              style={{ width: 28, height: 28 }}
                              title="Delete Project"
                              onClick={() =>
                                updateData((d) => ({
                                  ...d,
                                  projects: d.projects.filter((_, i) => i !== idx),
                                }))
                              }
                            >
                              <Icon name="trash" size={14} />
                            </button>
                          </div>
                        </div>

                        {proj.enabled && (
                          <div className="rb-item-fields">
                            <div className="a-grid">
                              <div className="a-field half">
                                <label>Project Title</label>
                                <input
                                  type="text"
                                  value={proj.title}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.projects];
                                      list[idx] = { ...list[idx], title: e.target.value };
                                      return { ...d, projects: list };
                                    })
                                  }
                                />
                              </div>
                              <div className="a-field half">
                                <label>Category / Year</label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                  <input
                                    type="text"
                                    placeholder="Category"
                                    value={proj.category}
                                    onChange={(e) =>
                                      updateData((d) => {
                                        const list = [...d.projects];
                                        list[idx] = { ...list[idx], category: e.target.value };
                                        return { ...d, projects: list };
                                      })
                                    }
                                  />
                                  <input
                                    type="text"
                                    style={{ width: '80px' }}
                                    placeholder="Year"
                                    value={proj.year}
                                    onChange={(e) =>
                                      updateData((d) => {
                                        const list = [...d.projects];
                                        list[idx] = { ...list[idx], year: e.target.value };
                                        return { ...d, projects: list };
                                      })
                                    }
                                  />
                                </div>
                              </div>
                              <div className="a-field">
                                <label>Technologies (comma-separated)</label>
                                <input
                                  type="text"
                                  value={proj.tags.join(', ')}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.projects];
                                      list[idx] = {
                                        ...list[idx],
                                        tags: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                                      };
                                      return { ...d, projects: list };
                                    })
                                  }
                                />
                              </div>
                            </div>

                            {/* Project bullets with visible • and Enter = new bullet */}
                            <BulletListEditor
                              bullets={proj.bullets}
                              placeholder="e.g. Processed 1,000+ sensor records per run with live anomaly detection..."
                              onChange={(newBullets) =>
                                updateData((d) => {
                                  const list = [...d.projects];
                                  list[idx] = { ...list[idx], bullets: newBullets };
                                  return { ...d, projects: list };
                                })
                              }
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SKILLS TAB */}
              {activeTab === 'skills' && (
                <div className="rb-form-section">
                  <div className="rb-section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h3>Technical Competencies</h3>
                      <p className="a-muted">Grouped cleanly into standard categories for ATS scanner readability.</p>
                    </div>
                    <button
                      type="button"
                      className="a-btn a-btn-sm"
                      onClick={() =>
                        updateData((d) => ({
                          ...d,
                          skills: [...d.skills, { category: 'New Skill Cluster', skills: ['Skill 1'] }],
                        }))
                      }
                    >
                      <Icon name="plus" size={14} /> Add Category
                    </button>
                  </div>

                  <div className="rb-item-list">
                    {data.skills.map((cat, catIdx) => (
                      <div key={catIdx} className="rb-item-card">
                        <div className="rb-item-head">
                          <input
                            type="text"
                            style={{ fontWeight: 700, width: '220px' }}
                            value={cat.category}
                            onChange={(e) =>
                              updateData((d) => {
                                const list = [...d.skills];
                                list[catIdx] = { ...list[catIdx], category: e.target.value };
                                return { ...d, skills: list };
                              })
                            }
                          />
                          <button
                            type="button"
                            className="pencil danger"
                            style={{ width: 28, height: 28 }}
                            title="Delete Category"
                            onClick={() =>
                              updateData((d) => ({
                                ...d,
                                skills: d.skills.filter((_, i) => i !== catIdx),
                              }))
                            }
                          >
                            <Icon name="trash" size={14} />
                          </button>
                        </div>

                        <div className="rb-skill-chips">
                          {cat.skills.map((skill, sIdx) => (
                            <span key={sIdx} className="rb-chip">
                              {skill}
                              <button
                                type="button"
                                onClick={() =>
                                  updateData((d) => {
                                    const list = [...d.skills];
                                    list[catIdx] = {
                                      ...list[catIdx],
                                      skills: list[catIdx].skills.filter((_, i) => i !== sIdx),
                                    };
                                    return { ...d, skills: list };
                                  })
                                }
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>

                        {/* Add skill input */}
                        <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.6rem' }}>
                          <input
                            type="text"
                            placeholder="Add skill..."
                            value={newSkillText[catIdx] || ''}
                            onChange={(e) => setNewSkillText((prev) => ({ ...prev, [catIdx]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const val = (newSkillText[catIdx] || '').trim();
                                if (!val) return;
                                updateData((d) => {
                                  const list = [...d.skills];
                                  if (!list[catIdx].skills.includes(val)) {
                                    list[catIdx] = { ...list[catIdx], skills: [...list[catIdx].skills, val] };
                                  }
                                  return { ...d, skills: list };
                                });
                                setNewSkillText((prev) => ({ ...prev, [catIdx]: '' }));
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="a-btn a-btn-sm"
                            onClick={() => {
                              const val = (newSkillText[catIdx] || '').trim();
                              if (!val) return;
                              updateData((d) => {
                                const list = [...d.skills];
                                if (!list[catIdx].skills.includes(val)) {
                                  list[catIdx] = { ...list[catIdx], skills: [...list[catIdx].skills, val] };
                                }
                                return { ...d, skills: list };
                              });
                              setNewSkillText((prev) => ({ ...prev, [catIdx]: '' }));
                            }}
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* EDUCATION TAB */}
              {activeTab === 'education' && (
                <div className="rb-form-section">
                  <div className="rb-section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h3>Education & Formal Training</h3>
                      <p className="a-muted">Degree, University, GPA, and relevant specialization courses.</p>
                    </div>
                    <button
                      type="button"
                      className="a-btn a-btn-sm"
                      onClick={() =>
                        updateData((d) => ({
                          ...d,
                          education: [
                            {
                              id: `edu-${Date.now()}`,
                              school: 'University Name',
                              degree: 'B.Tech in Computer Science',
                              start: '2022',
                              end: '2026',
                              grade: 'CGPA 8.5 / 10',
                              details: 'Relevant coursework in Data Systems and Software Engineering.',
                              enabled: true,
                            },
                            ...d.education,
                          ],
                        }))
                      }
                    >
                      <Icon name="plus" size={14} /> Add Degree
                    </button>
                  </div>

                  <div className="rb-item-list">
                    {data.education.map((edu, idx) => (
                      <div key={edu.id || idx} className={`rb-item-card ${!edu.enabled ? 'disabled' : ''}`}>
                        <div className="rb-item-head">
                          <label className="check">
                            <input
                              type="checkbox"
                              checked={edu.enabled}
                              onChange={(e) =>
                                updateData((d) => {
                                  const list = [...d.education];
                                  list[idx] = { ...list[idx], enabled: e.target.checked };
                                  return { ...d, education: list };
                                })
                              }
                            />
                            <strong>{edu.degree || 'Degree'}</strong>
                            <span className="a-muted">@ {edu.school}</span>
                          </label>
                          <button
                            type="button"
                            className="pencil danger"
                            style={{ width: 28, height: 28 }}
                            title="Delete"
                            onClick={() =>
                              updateData((d) => ({
                                ...d,
                                education: d.education.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Icon name="trash" size={14} />
                          </button>
                        </div>

                        {edu.enabled && (
                          <div className="rb-item-fields">
                            <div className="a-grid">
                              <div className="a-field half">
                                <label>Degree & Major</label>
                                <input
                                  type="text"
                                  value={edu.degree}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.education];
                                      list[idx] = { ...list[idx], degree: e.target.value };
                                      return { ...d, education: list };
                                    })
                                  }
                                />
                              </div>
                              <div className="a-field half">
                                <label>Institution / University</label>
                                <input
                                  type="text"
                                  value={edu.school}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.education];
                                      list[idx] = { ...list[idx], school: e.target.value };
                                      return { ...d, education: list };
                                    })
                                  }
                                />
                              </div>
                              <div className="a-field half">
                                <label>Years (Start – End)</label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                  <input
                                    type="text"
                                    placeholder="Start"
                                    value={edu.start}
                                    onChange={(e) =>
                                      updateData((d) => {
                                        const list = [...d.education];
                                        list[idx] = { ...list[idx], start: e.target.value };
                                        return { ...d, education: list };
                                      })
                                    }
                                  />
                                  <input
                                    type="text"
                                    placeholder="End"
                                    value={edu.end}
                                    onChange={(e) =>
                                      updateData((d) => {
                                        const list = [...d.education];
                                        list[idx] = { ...list[idx], end: e.target.value };
                                        return { ...d, education: list };
                                      })
                                    }
                                  />
                                </div>
                              </div>
                              <div className="a-field half">
                                <label>Grade / CGPA</label>
                                <input
                                  type="text"
                                  value={edu.grade}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.education];
                                      list[idx] = { ...list[idx], grade: e.target.value };
                                      return { ...d, education: list };
                                    })
                                  }
                                />
                              </div>
                              <div className="a-field">
                                <label>Coursework / Key Highlights</label>
                                <input
                                  type="text"
                                  value={edu.details}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.education];
                                      list[idx] = { ...list[idx], details: e.target.value };
                                      return { ...d, education: list };
                                    })
                                  }
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ACHIEVEMENTS TAB */}
              {activeTab === 'achievements' && (
                <div className="rb-form-section">
                  <div className="rb-section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h3>Honors, Publications & Certifications</h3>
                      <p className="a-muted">Major competitive results, research papers, and credential verified certificates.</p>
                    </div>
                    <button
                      type="button"
                      className="a-btn a-btn-sm"
                      onClick={() =>
                        updateData((d) => ({
                          ...d,
                          achievements: [
                            {
                              id: `ach-${Date.now()}`,
                              title: 'New Award or Publication',
                              detail: 'Issuing organization or publication venue',
                              year: '2026',
                              kind: 'Achievement',
                              enabled: true,
                            },
                            ...d.achievements,
                          ],
                        }))
                      }
                    >
                      <Icon name="plus" size={14} /> Add Item
                    </button>
                  </div>

                  <div className="rb-item-list">
                    {data.achievements.map((ach, idx) => (
                      <div key={ach.id || idx} className={`rb-item-card ${!ach.enabled ? 'disabled' : ''}`}>
                        <div className="rb-item-head">
                          <label className="check">
                            <input
                              type="checkbox"
                              checked={ach.enabled}
                              onChange={(e) =>
                                updateData((d) => {
                                  const list = [...d.achievements];
                                  list[idx] = { ...list[idx], enabled: e.target.checked };
                                  return { ...d, achievements: list };
                                })
                              }
                            />
                            <strong>{ach.title}</strong>
                            <span className="a-muted">({ach.year})</span>
                          </label>
                          <button
                            type="button"
                            className="pencil danger"
                            style={{ width: 28, height: 28 }}
                            title="Delete"
                            onClick={() =>
                              updateData((d) => ({
                                ...d,
                                achievements: d.achievements.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Icon name="trash" size={14} />
                          </button>
                        </div>

                        {ach.enabled && (
                          <div className="rb-item-fields">
                            <div className="a-grid">
                              <div className="a-field half">
                                <label>Honor / Title</label>
                                <input
                                  type="text"
                                  value={ach.title}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.achievements];
                                      list[idx] = { ...list[idx], title: e.target.value };
                                      return { ...d, achievements: list };
                                    })
                                  }
                                />
                              </div>
                              <div className="a-field half">
                                <label>Details / Organization</label>
                                <input
                                  type="text"
                                  value={ach.detail}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.achievements];
                                      list[idx] = { ...list[idx], detail: e.target.value };
                                      return { ...d, achievements: list };
                                    })
                                  }
                                />
                              </div>
                              <div className="a-field half">
                                <label>Year</label>
                                <input
                                  type="text"
                                  value={ach.year}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.achievements];
                                      list[idx] = { ...list[idx], year: e.target.value };
                                      return { ...d, achievements: list };
                                    })
                                  }
                                />
                              </div>
                              <div className="a-field half">
                                <label>Type</label>
                                <select
                                  value={ach.kind}
                                  onChange={(e) =>
                                    updateData((d) => {
                                      const list = [...d.achievements];
                                      list[idx] = { ...list[idx], kind: e.target.value };
                                      return { ...d, achievements: list };
                                    })
                                  }
                                >
                                  <option value="Achievement">Achievement / Award</option>
                                  <option value="Publication">Publication</option>
                                  <option value="Certification">Certification</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SETTINGS TAB */}
              {activeTab === 'settings' && (
                <div className="rb-form-section">
                  <div className="rb-section-header">
                    <h3>Layout & Styling Options</h3>
                    <p className="a-muted">Customize the visual presentation, spacing, and templates for ATS readability.</p>
                  </div>
                  <div className="a-grid">
                    <div className="a-field half">
                      <label>Resume Template</label>
                      <select
                        value={settings.template}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            settings: { ...d.settings, template: e.target.value as any },
                          }))
                        }
                      >
                        <option value="modern">Modern Executive (Structured & Clean)</option>
                        <option value="classic">Classic ATS / Ivy (Conservative Monochrome)</option>
                        <option value="minimal">Tech Minimalist (Compact & Dense)</option>
                      </select>
                    </div>

                    <div className="a-field half">
                      <label>Font Density / Sizing</label>
                      <select
                        value={settings.fontSize}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            settings: { ...d.settings, fontSize: e.target.value as any },
                          }))
                        }
                      >
                        <option value="compact">Compact (Fit more content on 1 page)</option>
                        <option value="normal">Standard (Balanced)</option>
                        <option value="spacious">Spacious (Relaxed reading)</option>
                      </select>
                    </div>

                    <div className="a-field half">
                      <label>Page Margins</label>
                      <select
                        value={settings.margins}
                        onChange={(e) =>
                          updateData((d) => ({
                            ...d,
                            settings: { ...d.settings, margins: e.target.value as any },
                          }))
                        }
                      >
                        <option value="compact">Compact (10mm)</option>
                        <option value="normal">Standard (15mm)</option>
                      </select>
                    </div>

                    <div className="a-field half">
                      <label>Header Accent Color</label>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <input
                          type="color"
                          style={{ width: '45px', height: '36px', padding: 0, cursor: 'pointer' }}
                          value={settings.accentColor}
                          onChange={(e) =>
                            updateData((d) => ({
                              ...d,
                              settings: { ...d.settings, accentColor: e.target.value },
                            }))
                          }
                        />
                        <input
                          type="text"
                          style={{ flex: 1 }}
                          value={settings.accentColor}
                          onChange={(e) =>
                            updateData((d) => ({
                              ...d,
                              settings: { ...d.settings, accentColor: e.target.value },
                            }))
                          }
                        />
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: '1.2rem' }}>
                    <label style={{ fontWeight: 700, display: 'block', marginBottom: '0.6rem' }}>
                      Section Visibility Toggles
                    </label>
                    <div style={{ display: 'flex', gap: '1.2rem', flexWrap: 'wrap' }}>
                      {[
                        { key: 'showSummary', label: 'Summary' },
                        { key: 'showSkills', label: 'Skills' },
                        { key: 'showExperience', label: 'Experience' },
                        { key: 'showProjects', label: 'Projects' },
                        { key: 'showEducation', label: 'Education' },
                        { key: 'showAchievements', label: 'Honors & Publications' },
                      ].map((item) => (
                        <label key={item.key} className="check">
                          <input
                            type="checkbox"
                            checked={!!(settings as any)[item.key]}
                            onChange={(e) =>
                              updateData((d) => ({
                                ...d,
                                settings: {
                                  ...d.settings,
                                  [item.key]: e.target.checked,
                                },
                              }))
                            }
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* RIGHT: Live Resume Preview Paper */}
        {(viewMode === 'preview' || viewMode === 'split') && (
          <div className="rb-preview-pane">
            <div className="rb-paper-scroll">
              <div
                ref={previewRef}
                id="resume-print-canvas"
                className={`resume-paper template-${settings.template} size-${settings.fontSize} margins-${settings.margins}`}
                style={{ '--rb-accent': settings.accentColor } as any}
              >
                {/* 1. RESUME HEADER */}
                <div className="rp-header resume-header">
                  <h1 className="rp-name">{data.contact.fullName}</h1>
                  {data.contact.headline && <div className="rp-headline">{data.contact.headline}</div>}
                  <div className="rp-contact-row">
                    {data.contact.location && <span>{data.contact.location}</span>}
                    {data.contact.email && (
                      <span>
                        <a href={`mailto:${data.contact.email}`}>{data.contact.email}</a>
                      </span>
                    )}
                    {data.contact.phone && <span>{data.contact.phone}</span>}
                    {data.contact.linkedin && (
                      <span>
                        <a href={data.contact.linkedin} target="_blank" rel="noopener noreferrer">
                          linkedin
                        </a>
                      </span>
                    )}
                    {data.contact.github && (
                      <span>
                        <a href={data.contact.github} target="_blank" rel="noopener noreferrer">
                          github
                        </a>
                      </span>
                    )}
                    {data.contact.website && (
                      <span>
                        <a href={data.contact.website} target="_blank" rel="noopener noreferrer">
                          portfolio
                        </a>
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. SUMMARY */}
                {settings.showSummary !== false && data.summary && (
                  <section className="rp-section">
                    <h2 className="rp-section-title">Professional Summary</h2>
                    <p className="rp-summary-text">{data.summary}</p>
                  </section>
                )}

                {/* 3. TECHNICAL SKILLS */}
                {settings.showSkills !== false && data.skills.length > 0 && (
                  <section className="rp-section">
                    <h2 className="rp-section-title">Technical Competencies</h2>
                    <div className="rp-skills-table">
                      {data.skills.map((cat, idx) => (
                        <div key={idx} className="rp-skill-row">
                          <strong className="rp-skill-cat">{cat.category}:</strong>
                          <span className="rp-skill-list">{cat.skills.join(' • ')}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* 4. WORK EXPERIENCE */}
                {settings.showExperience !== false && data.experience.filter((e) => e.enabled).length > 0 && (
                  <section className="rp-section">
                    <h2 className="rp-section-title">Work & Leadership Experience</h2>
                    <div className="rp-entries-list">
                      {data.experience
                        .filter((e) => e.enabled)
                        .map((exp, idx) => (
                          <div key={exp.id || idx} className="rp-entry resume-section-item">
                            <div className="rp-entry-head">
                              <div>
                                <strong className="rp-entry-title">{exp.role}</strong>
                                <span className="rp-entry-sub"> — {exp.company}</span>
                              </div>
                              <div className="rp-entry-date">
                                <span>{exp.location}</span> | <span>{exp.start} – {exp.end}</span>
                              </div>
                            </div>
                            {exp.bullets.length > 0 && (
                              <ul className="rp-bullets">
                                {exp.bullets
                                  .filter((b) => b.trim())
                                  .map((b, bIdx) => (
                                    <li key={bIdx}>{b}</li>
                                  ))}
                              </ul>
                            )}
                          </div>
                        ))}
                    </div>
                  </section>
                )}

                {/* 5. PROJECTS */}
                {settings.showProjects !== false && data.projects.filter((p) => p.enabled).length > 0 && (
                  <section className="rp-section">
                    <h2 className="rp-section-title">Key Engineering Projects</h2>
                    <div className="rp-entries-list">
                      {data.projects
                        .filter((p) => p.enabled)
                        .map((proj, idx) => (
                          <div key={proj.id || idx} className="rp-entry resume-section-item">
                            <div className="rp-entry-head">
                              <div>
                                <strong className="rp-entry-title">{proj.title}</strong>
                                {proj.tags.length > 0 && (
                                  <span className="rp-entry-tags"> | {proj.tags.join(', ')}</span>
                                )}
                              </div>
                              <div className="rp-entry-date">
                                <span>{proj.year}</span>
                              </div>
                            </div>
                            {proj.bullets.length > 0 && (
                              <ul className="rp-bullets">
                                {proj.bullets
                                  .filter((b) => b.trim())
                                  .map((b, bIdx) => (
                                    <li key={bIdx}>{b}</li>
                                  ))}
                              </ul>
                            )}
                          </div>
                        ))}
                    </div>
                  </section>
                )}

                {/* 6. EDUCATION */}
                {settings.showEducation !== false && data.education.filter((e) => e.enabled).length > 0 && (
                  <section className="rp-section">
                    <h2 className="rp-section-title">Education</h2>
                    <div className="rp-entries-list">
                      {data.education
                        .filter((e) => e.enabled)
                        .map((edu, idx) => (
                          <div key={edu.id || idx} className="rp-entry resume-section-item">
                            <div className="rp-entry-head">
                              <div>
                                <strong className="rp-entry-title">{edu.degree}</strong>
                                <span className="rp-entry-sub"> — {edu.school}</span>
                              </div>
                              <div className="rp-entry-date">
                                <span>{edu.start ? `${edu.start} – ` : ''}{edu.end}</span>
                              </div>
                            </div>
                            {(edu.grade || edu.details) && (
                              <div className="rp-edu-details">
                                {edu.grade && <span className="rp-grade">Grade: {edu.grade}. </span>}
                                {edu.details && <span>{edu.details}</span>}
                              </div>
                            )}
                          </div>
                        ))}
                    </div>
                  </section>
                )}

                {/* 7. HONORS & ACHIEVEMENTS */}
                {settings.showAchievements !== false && data.achievements.filter((a) => a.enabled).length > 0 && (
                  <section className="rp-section">
                    <h2 className="rp-section-title">Honors & Certifications</h2>
                    <ul className="rp-achievements-list">
                      {data.achievements
                        .filter((a) => a.enabled)
                        .map((ach, idx) => (
                          <li key={ach.id || idx} className="rp-ach-item resume-section-item">
                            <strong>{ach.title}</strong>
                            {ach.detail && <span className="a-muted"> — {ach.detail}</span>}
                            {ach.year && <span className="rp-ach-year"> ({ach.year})</span>}
                          </li>
                        ))}
                    </ul>
                  </section>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

